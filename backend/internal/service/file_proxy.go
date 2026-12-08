package service

import (
	"encoding/base64"
	"io"
	"mime"
	"net/http"
	"path/filepath"
	"strings"

	"backend/internal/database"
	"backend/internal/handler/middleware"
	"backend/internal/model/entity"
	"backend/internal/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/minio/minio-go/v7"
)

const (
	maxFileBatchObjects = 50
	maxFileBatchBytes   = 24 << 20 // 24 MiB total sebelum base64
)

type fileBatchRequest struct {
	Objects []string `json:"objects"`
}

type fileBatchItem struct {
	Object      string `json:"object"`
	ContentType string `json:"content_type"`
	Data        string `json:"data"`
}

func isPublicFileBucket(bucket string) bool {
	switch bucket {
	case utils.GetBucketCourses(), utils.GetBucketGalleries(), utils.GetBucketAvatars():
		return true
	}
	return false
}

func isKnownFileBucket(bucket string) bool {
	return isPublicFileBucket(bucket) || bucket == utils.GetBucketAssignments()
}

func isValidFileObject(object string) bool {
	object = strings.TrimSpace(object)
	if object == "" || len(object) > 1024 {
		return false
	}
	if strings.HasPrefix(object, "/") || strings.Contains(object, "..") {
		return false
	}
	return !strings.ContainsAny(object, "\x00\r\n")
}

func fileContentType(info minio.ObjectInfo, object string) string {
	contentType := strings.TrimSpace(strings.Split(info.ContentType, ";")[0])
	if contentType == "" {
		contentType = mime.TypeByExtension(filepath.Ext(object))
	}
	contentType = strings.ToLower(strings.TrimSpace(strings.Split(contentType, ";")[0]))
	switch contentType {
	case "image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf":
		return contentType
	default:
		return "application/octet-stream"
	}
}

func writeFileResponse(c *gin.Context, info minio.ObjectInfo, object string, protected bool, objectReader io.Reader) {
	contentType := fileContentType(info, object)
	if !protected && !strings.HasPrefix(contentType, "image/") {
		c.JSON(http.StatusUnsupportedMediaType, gin.H{
			"success": false,
			"message": "File bukan gambar yang didukung",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	c.Header("X-Content-Type-Options", "nosniff")
	if protected {
		c.Header("Cache-Control", "private, max-age=60")
		if !strings.HasPrefix(contentType, "image/") {
			c.Header("Content-Disposition", "attachment; filename=\""+filepath.Base(object)+"\"")
		}
	} else {
		c.Header("Cache-Control", "public, max-age=31536000, immutable")
	}

	c.DataFromReader(http.StatusOK, info.Size, contentType, objectReader, nil)
}

// GetFileFunc menyajikan satu object melalui backend agar browser tidak perlu
// menjangkau host Garage internal. Bucket publik tidak butuh auth; bucket
// lesson-assignments wajib auth + akses ke kursus terkait.
func GetFileFunc(c *gin.Context) {
	bucket := strings.TrimSpace(c.Param("bucket"))
	object := strings.TrimSpace(c.Param("object"))
	if !isKnownFileBucket(bucket) || !isValidFileObject(object) {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Berkas tidak ditemukan", "data": nil, "error": nil})
		return
	}

	protected := bucket == utils.GetBucketAssignments()
	if protected {
		if !middleware.AuthenticateFileRequest(c) {
			return
		}
		user, ok := getAuthenticatedUser(c)
		if !ok {
			return
		}
		allowed, err := canAccessProtectedFile(user, object)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal memeriksa akses berkas", "data": nil, "error": nil})
			return
		}
		if !allowed {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Anda tidak memiliki akses ke berkas ini", "data": nil, "error": nil})
			return
		}
	}

	obj, info, err := utils.OpenObject(bucket, object)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Berkas tidak ditemukan", "data": nil, "error": nil})
		return
	}
	defer obj.Close()
	writeFileResponse(c, info, object, protected, obj)
}

// GetFilesBatchFunc mengembalikan banyak object sekaligus (base64) agar frontend
// bisa meresolve avatar/cover/gambar tanpa puluhan request terpisah.
func GetFilesBatchFunc(c *gin.Context) {
	bucket := strings.TrimSpace(c.Param("bucket"))
	if !isKnownFileBucket(bucket) {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Bucket tidak dikenal", "data": nil, "error": nil})
		return
	}

	var request fileBatchRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Payload berkas tidak valid", "data": nil, "error": nil})
		return
	}

	objects := make([]string, 0, len(request.Objects))
	seen := make(map[string]struct{}, len(request.Objects))
	for _, object := range request.Objects {
		object = strings.TrimSpace(object)
		if !isValidFileObject(object) {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Referensi berkas tidak valid", "data": nil, "error": nil})
			return
		}
		if _, exists := seen[object]; exists {
			continue
		}
		seen[object] = struct{}{}
		objects = append(objects, object)
	}
	if len(objects) == 0 || len(objects) > maxFileBatchObjects {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Jumlah berkas tidak valid", "data": nil, "error": nil})
		return
	}

	protected := bucket == utils.GetBucketAssignments()
	if protected {
		if !middleware.AuthenticateFileRequest(c) {
			return
		}
		user, ok := getAuthenticatedUser(c)
		if !ok {
			return
		}
		for _, object := range objects {
			allowed, err := canAccessProtectedFile(user, object)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal memeriksa akses berkas", "data": nil, "error": nil})
				return
			}
			if !allowed {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Anda tidak memiliki akses ke salah satu berkas", "data": nil, "error": nil})
				return
			}
		}
	}

	files := make([]fileBatchItem, 0, len(objects))
	var totalBytes int64
	for _, object := range objects {
		obj, info, err := utils.OpenObject(bucket, object)
		if err != nil {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Berkas tidak ditemukan", "data": nil, "error": nil})
			return
		}
		totalBytes += info.Size
		if info.Size < 0 || totalBytes > maxFileBatchBytes {
			_ = obj.Close()
			c.JSON(http.StatusRequestEntityTooLarge, gin.H{"success": false, "message": "Total ukuran berkas terlalu besar", "data": nil, "error": nil})
			return
		}
		body, readErr := io.ReadAll(io.LimitReader(obj, maxFileBatchBytes+1))
		_ = obj.Close()
		if readErr != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal membaca berkas", "data": nil, "error": nil})
			return
		}
		contentType := fileContentType(info, object)
		if !protected && !strings.HasPrefix(contentType, "image/") {
			c.JSON(http.StatusUnsupportedMediaType, gin.H{"success": false, "message": "File bukan gambar yang didukung", "data": nil, "error": nil})
			return
		}
		files = append(files, fileBatchItem{
			Object:      object,
			ContentType: contentType,
			Data:        base64.StdEncoding.EncodeToString(body),
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Berkas berhasil diambil",
		"data":    gin.H{"files": files},
		"error":   nil,
	})
}

// canAccessProtectedFile membatasi bucket lesson-assignments ke pemilik konten
// atau staff yang berhak atas kursus terkait. Tidak cukup hanya UUID object.
func canAccessProtectedFile(user entity.User, object string) (bool, error) {
	if hasAdminAccess(user.Role) {
		return true, nil
	}
	// Pengunggah boleh membaca file yang baru ia unggah meski belum tersimpan
	// di konten kursus mana pun (mis. gambar yang baru disisipkan di editor).
	if ownerUID, ok := utils.ParseObjectOwnerUID(object); ok && ownerUID == user.Uid {
		return true, nil
	}

	courseUIDs, err := courseUIDsReferencingObject(object, user.Role == entity.StudentRole)
	if err != nil {
		return false, err
	}
	for _, courseUID := range courseUIDs {
		allowed, err := canReadCourseContent(user, courseUID)
		if err != nil {
			return false, err
		}
		if allowed {
			return true, nil
		}
	}

	var submissions []struct {
		UserUID   uuid.UUID `gorm:"column:user_uid"`
		CourseUID uuid.UUID `gorm:"column:course_uid"`
	}
	err = database.DB.Table("lesson_assignment_submissions s").
		Joins("JOIN lesson_assignments la ON la.uid = s.lesson_assignment_uid").
		Joins("JOIN lessons l ON l.uid = la.lesson_uid").
		Joins("JOIN modules m ON m.uid = l.module_uid").
		Where("strpos(s.file_url, ?) > 0 OR strpos(COALESCE(s.rich_text::text, ''), ?) > 0", object, object).
		Select("s.user_uid, m.course_uid").
		Scan(&submissions).Error
	if err != nil {
		return false, err
	}
	for _, submission := range submissions {
		if submission.UserUID == user.Uid {
			return true, nil
		}
		allowed, err := canReadCourseContent(user, submission.CourseUID)
		if err != nil {
			return false, err
		}
		if allowed {
			return true, nil
		}
	}

	return false, nil
}

func courseUIDsReferencingObject(object string, publishedAssignmentsOnly bool) ([]uuid.UUID, error) {
	seen := make(map[uuid.UUID]struct{})
	var result []uuid.UUID

	appendRows := func(rows []uuid.UUID) {
		for _, uid := range rows {
			if uid == uuid.Nil {
				continue
			}
			if _, exists := seen[uid]; exists {
				continue
			}
			seen[uid] = struct{}{}
			result = append(result, uid)
		}
	}

	var lessonCourseUIDs []uuid.UUID
	lessonQuery := database.DB.Table("lessons l").
		Joins("JOIN modules m ON m.uid = l.module_uid").
		Where("strpos(COALESCE(l.content::text, ''), ?) > 0 OR strpos(COALESCE(l.content_variants::text, ''), ?) > 0", object, object)
	if publishedAssignmentsOnly {
		lessonQuery = lessonQuery.Where("l.status = ?", entity.LessonStatusTerbit)
	}
	if err := lessonQuery.Pluck("m.course_uid", &lessonCourseUIDs).Error; err != nil {
		return nil, err
	}
	appendRows(lessonCourseUIDs)

	var assignmentCourseUIDs []uuid.UUID
	assignmentQuery := database.DB.Table("lesson_assignments la").
		Joins("JOIN lessons l ON l.uid = la.lesson_uid").
		Joins("JOIN modules m ON m.uid = l.module_uid").
		Where("strpos(COALESCE(la.task_description::text, ''), ?) > 0 OR strpos(COALESCE(la.quiz_payload::text, ''), ?) > 0 OR strpos(COALESCE(la.instruction_attachments::text, ''), ?) > 0", object, object, object)
	if publishedAssignmentsOnly {
		assignmentQuery = assignmentQuery.
			Where("la.status = ? AND l.status = ?", entity.LessonAssignmentStatusTerbit, entity.LessonStatusTerbit)
	}
	if err := assignmentQuery.Pluck("m.course_uid", &assignmentCourseUIDs).Error; err != nil {
		return nil, err
	}
	appendRows(assignmentCourseUIDs)

	return result, nil
}
