package service

import (
	"backend/internal/cache"
	"backend/internal/database"
	"backend/internal/model/dto"
	"backend/internal/model/entity"
	"backend/internal/utils"
	"encoding/json"
	"errors"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
)

func isPostgresUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

// @Summary      Create lesson assignment (Admin/Mentor)
// @Description  Create assignment for a lesson. Each lesson allows at most one assignment (text or quiz); use PUT to update.
// @Tags         Lesson Assignment
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      string                            true  "Lesson UID"
// @Param        request  body      dto.LessonAssignmentUpsertRequest true  "Lesson assignment payload"
// @Success      201  {object}  map[string]any  "Lesson assignment created successfully"
// @Failure      400  {object}  map[string]any  "Invalid request data"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "Lesson or module not found"
// @Failure      409  {object}  map[string]any  "Lesson already has an assignment"
// @Failure      500  {object}  map[string]any  "Failed to create lesson assignment"
// @Router       /lessons/{id}/assignment [post]
func CreateLessonAssignmentFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	lesson, module, ok := loadLessonAndModuleForAssignment(c)
	if !ok {
		return
	}

	allowed, err := canManageCourseByRole(user, module.CourseUid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
		return
	}
	if !allowed {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: Admin or assigned mentor only", "data": nil, "error": nil})
		return
	}

	var req dto.LessonAssignmentUpsertRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid request data", "data": nil, "error": err.Error()})
		return
	}

	assignment, err := buildLessonAssignmentModel(lesson.Uid, req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid lesson assignment payload", "data": nil, "error": err.Error()})
		return
	}

	var existing entity.LessonAssignment
	err = database.DB.Where("lesson_uid = ?", lesson.Uid).First(&existing).Error
	if err == nil {
		c.JSON(http.StatusConflict, gin.H{
			"success": false,
			"message": "This lesson already has an assignment; use PUT /lessons/{id}/assignment to update it",
			"data":    nil,
			"error":   nil,
		})
		return
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to check lesson assignment", "data": nil, "error": err.Error()})
		return
	}

	if err := database.DB.Create(&assignment).Error; err != nil {
		if isPostgresUniqueViolation(err) {
			c.JSON(http.StatusConflict, gin.H{
				"success": false,
				"message": "This lesson already has an assignment; use PUT /lessons/{id}/assignment to update it",
				"data":    nil,
				"error":   nil,
			})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to create lesson assignment", "data": nil, "error": err.Error()})
		return
	}
	cache.InvalidateNamespaces(cache.NamespaceAssignmentConfig, cache.NamespaceCourseDetail)

	assignment.Title = utils.DecryptOrSelf(assignment.Title)
	c.JSON(http.StatusCreated, gin.H{"success": true, "message": "Lesson assignment created successfully", "data": assignment, "error": nil})
}

// @Summary      Get lesson assignment (Admin/Mentor)
// @Description  Retrieve assignment configuration by lesson UID.
// @Tags         Lesson Assignment
// @Produce      json
// @Security     BearerAuth
// @Param        id  path      string  true  "Lesson UID"
// @Success      200  {object}  map[string]any  "Lesson assignment retrieved successfully"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "Lesson assignment not found"
// @Failure      500  {object}  map[string]any  "Failed to retrieve lesson assignment"
// @Router       /lessons/{id}/assignment [get]
func GetLessonAssignmentFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	lesson, module, ok := loadLessonAndModuleForAssignment(c)
	if !ok {
		return
	}

	allowed, err := canManageCourseByRole(user, module.CourseUid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
		return
	}
	if !allowed {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: Admin or assigned mentor only", "data": nil, "error": nil})
		return
	}

	var assignment entity.LessonAssignment
	if err := database.DB.Where("lesson_uid = ?", lesson.Uid).First(&assignment).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Lesson assignment not found", "data": nil, "error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to retrieve lesson assignment", "data": nil, "error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Lesson assignment retrieved successfully", "data": assignment, "error": nil})
}

// @Summary      Mark assignment menu as opened (Student)
// @Description  Record that the authenticated student opened the assignment menu. Opened assignments count toward course progress even before submission.
// @Tags         Lesson Assignment
// @Produce      json
// @Security     BearerAuth
// @Param        id  path  string  true  "Lesson UID"
// @Success      200  {object}  map[string]any  "Assignment already marked as opened"
// @Success      201  {object}  map[string]any  "Assignment marked as opened"
// @Failure      403  {object}  map[string]any  "Access denied: must be enrolled in the course"
// @Failure      404  {object}  map[string]any  "Lesson, module, or published assignment not found"
// @Router       /lessons/{id}/assignment/view [post]
func MarkLessonAssignmentViewedFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	lesson, module, ok := loadLessonAndModuleForAssignment(c)
	if !ok {
		return
	}

	var assignment entity.LessonAssignment
	if err := database.DB.
		Where("lesson_uid = ? AND status = ?", lesson.Uid, entity.LessonAssignmentStatusTerbit).
		First(&assignment).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Published assignment not found", "data": nil, "error": err.Error()})
		return
	}

	if hasAdminAccess(user.Role) || user.Role == entity.MentorRole {
		c.JSON(http.StatusOK, gin.H{"success": true, "message": "Assignment view not tracked for admin/mentor role", "data": nil, "error": nil})
		return
	}

	if !ensureCourseActiveForStudent(c, module.CourseUid) {
		return
	}

	var enrollment entity.Enrollment
	if err := database.DB.
		Where("user_uid = ? AND course_uid = ? AND status IN ?", user.Uid, module.CourseUid, []entity.EnrollmentStatus{entity.EnrollmentActive, entity.EnrollmentCompleted}).
		First(&enrollment).Error; err != nil {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: you must be enrolled in this course", "data": nil, "error": nil})
		return
	}

	var existing entity.LessonAssignmentView
	err := database.DB.
		Where("lesson_assignment_uid = ? AND user_uid = ?", assignment.Uid, user.Uid).
		First(&existing).Error
	if err == nil {
		c.JSON(http.StatusOK, gin.H{"success": true, "message": "Assignment already marked as opened", "data": existing, "error": nil})
		return
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to check assignment view", "data": nil, "error": err.Error()})
		return
	}

	view := entity.LessonAssignmentView{
		LessonAssignmentUid: assignment.Uid,
		UserUid:             user.Uid,
	}
	if err := database.DB.Create(&view).Error; err != nil {
		if isPostgresUniqueViolation(err) {
			_ = database.DB.Where("lesson_assignment_uid = ? AND user_uid = ?", assignment.Uid, user.Uid).First(&existing).Error
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "Assignment already marked as opened", "data": existing, "error": nil})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to mark assignment as opened", "data": nil, "error": err.Error()})
		return
	}

	cache.InvalidateNamespaces(cache.NamespaceAssignmentConfig, cache.NamespaceCourseDetail)
	c.JSON(http.StatusCreated, gin.H{"success": true, "message": "Assignment marked as opened", "data": view, "error": nil})
}

// @Summary      Update lesson assignment (Admin/Mentor)
// @Description  Update assignment configuration for a lesson.
// @Tags         Lesson Assignment
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path      string                            true  "Lesson UID"
// @Param        request  body      dto.LessonAssignmentUpsertRequest true  "Lesson assignment payload"
// @Success      200  {object}  map[string]any  "Lesson assignment updated successfully"
// @Failure      400  {object}  map[string]any  "Invalid request data"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "Lesson assignment not found"
// @Failure      500  {object}  map[string]any  "Failed to update lesson assignment"
// @Router       /lessons/{id}/assignment [put]
func UpdateLessonAssignmentFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	lesson, module, ok := loadLessonAndModuleForAssignment(c)
	if !ok {
		return
	}

	allowed, err := canManageCourseByRole(user, module.CourseUid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
		return
	}
	if !allowed {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: Admin or assigned mentor only", "data": nil, "error": nil})
		return
	}

	var req dto.LessonAssignmentUpsertRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid request data", "data": nil, "error": err.Error()})
		return
	}

	assignmentModel, err := buildLessonAssignmentModel(lesson.Uid, req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid lesson assignment payload", "data": nil, "error": err.Error()})
		return
	}

	var existing entity.LessonAssignment
	if err := database.DB.Where("lesson_uid = ?", lesson.Uid).First(&existing).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Lesson assignment not found", "data": nil, "error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to find lesson assignment", "data": nil, "error": err.Error()})
		return
	}

	existing.Title = assignmentModel.Title
	existing.TaskType = assignmentModel.TaskType
	existing.TaskDescription = assignmentModel.TaskDescription
	existing.QuizPayload = assignmentModel.QuizPayload
	existing.AllowFileSubmission = assignmentModel.AllowFileSubmission
	existing.AllowPlainTextSubmission = assignmentModel.AllowPlainTextSubmission
	existing.AllowRichTextSubmission = assignmentModel.AllowRichTextSubmission
	existing.RequireFileDescription = assignmentModel.RequireFileDescription
	existing.InstructionAttachments = assignmentModel.InstructionAttachments
	existing.DeadlineAt = assignmentModel.DeadlineAt
	existing.Status = assignmentModel.Status
	existing.AutoCloseAfterDeadline = assignmentModel.AutoCloseAfterDeadline
	existing.AllowResubmit = assignmentModel.AllowResubmit
	existing.MaxResubmitCount = assignmentModel.MaxResubmitCount

	if err := database.DB.Save(&existing).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to update lesson assignment", "data": nil, "error": err.Error()})
		return
	}
	cache.InvalidateNamespaces(cache.NamespaceAssignmentConfig, cache.NamespaceCourseDetail)

	existing.Title = utils.DecryptOrSelf(existing.Title)
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Lesson assignment updated successfully", "data": existing, "error": nil})
}

func deleteLessonAssignmentWithCascadeTx(tx *gorm.DB, lessonUID uuid.UUID) error {
	var assignmentIDs []uuid.UUID
	if err := tx.Model(&entity.LessonAssignment{}).Where("lesson_uid = ?", lessonUID).Pluck("uid", &assignmentIDs).Error; err != nil {
		return err
	}

	if len(assignmentIDs) == 0 {
		return nil
	}

	var submissionIDs []uuid.UUID
	if err := tx.Model(&entity.LessonAssignmentSubmission{}).Where("lesson_assignment_uid IN ?", assignmentIDs).Pluck("uid", &submissionIDs).Error; err != nil {
		return err
	}

	if len(submissionIDs) > 0 {
		if err := tx.Where("lesson_assignment_submission_uid IN ?", submissionIDs).Delete(&entity.LessonAssignmentSubmissionAttempt{}).Error; err != nil {
			return err
		}
		if err := tx.Where("uid IN ?", submissionIDs).Delete(&entity.LessonAssignmentSubmission{}).Error; err != nil {
			return err
		}
	}

	if err := tx.Where("lesson_assignment_uid IN ?", assignmentIDs).Delete(&entity.LessonAssignmentView{}).Error; err != nil {
		return err
	}

	return tx.Where("uid IN ?", assignmentIDs).Delete(&entity.LessonAssignment{}).Error
}

// @Summary      Delete lesson assignment (Admin/Mentor)
// @Description  Delete assignment configuration for a lesson.
// @Tags         Lesson Assignment
// @Produce      json
// @Security     BearerAuth
// @Param        id  path      string  true  "Lesson UID"
// @Success      200  {object}  map[string]any  "Lesson assignment deleted successfully"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "Lesson assignment not found"
// @Failure      500  {object}  map[string]any  "Failed to delete lesson assignment"
// @Router       /lessons/{id}/assignment [delete]
func DeleteLessonAssignmentFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	lesson, module, ok := loadLessonAndModuleForAssignment(c)
	if !ok {
		return
	}

	allowed, err := canManageCourseByRole(user, module.CourseUid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
		return
	}
	if !allowed {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: Admin or assigned mentor only", "data": nil, "error": nil})
		return
	}

	if err := database.DB.Transaction(func(tx *gorm.DB) error {
		return deleteLessonAssignmentWithCascadeTx(tx, lesson.Uid)
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to delete lesson assignment", "data": nil, "error": err.Error()})
		return
	}
	cache.InvalidateNamespaces(cache.NamespaceAssignmentConfig, cache.NamespaceCourseDetail)

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Lesson assignment deleted successfully", "data": nil, "error": nil})
}

func loadLessonAndModuleForAssignment(c *gin.Context) (entity.Lesson, entity.Module, bool) {
	lessonID, ok := resolveUIDParam(c, "lessons", "id", "lesson")
	if !ok {
		return entity.Lesson{}, entity.Module{}, false
	}

	var lesson entity.Lesson
	if err := database.DB.First(&lesson, lessonID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Lesson not found", "data": nil, "error": err.Error()})
		return entity.Lesson{}, entity.Module{}, false
	}

	var module entity.Module
	if err := database.DB.First(&module, lesson.ModuleUid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Module not found", "data": nil, "error": err.Error()})
		return entity.Lesson{}, entity.Module{}, false
	}

	user, ok := getAuthenticatedUser(c)
	if !ok {
		return entity.Lesson{}, entity.Module{}, false
	}
	if !ensureLessonPublishedForStudent(c, user, lesson) {
		return entity.Lesson{}, entity.Module{}, false
	}

	return lesson, module, true
}

func buildLessonAssignmentModel(lessonUID uuid.UUID, req dto.LessonAssignmentUpsertRequest) (entity.LessonAssignment, error) {
	title := strings.TrimSpace(req.Title)
	if title == "" {
		return entity.LessonAssignment{}, errors.New("title is required")
	}

	taskType := entity.LessonAssignmentTaskType(strings.ToLower(strings.TrimSpace(req.TaskType)))
	if taskType != entity.LessonAssignmentTaskTypeText && taskType != entity.LessonAssignmentTaskTypeQuiz {
		return entity.LessonAssignment{}, errors.New("task_type must be one of: text, quiz")
	}

	status := entity.LessonAssignmentStatus(strings.ToUpper(strings.TrimSpace(req.Status)))
	if status != entity.LessonAssignmentStatusDraft && status != entity.LessonAssignmentStatusTerbit && status != entity.LessonAssignmentStatusDitutup {
		return entity.LessonAssignment{}, errors.New("status must be one of: DRAFT, TERBIT (published), DITUTUP (closed)")
	}

	if taskType == entity.LessonAssignmentTaskTypeText {
		if !req.AllowFileSubmission && !req.AllowPlainTextSubmission && !req.AllowRichTextSubmission {
			return entity.LessonAssignment{}, errors.New("at least one submit option must be enabled")
		}

		if req.RequireFileDescription && !req.AllowFileSubmission {
			return entity.LessonAssignment{}, errors.New("require_file_description can only be true when allow_file_submission is true")
		}
	} else {
		req.AllowFileSubmission = false
		req.AllowPlainTextSubmission = false
		req.AllowRichTextSubmission = false
		req.RequireFileDescription = false
	}

	if req.AllowResubmit {
		if req.MaxResubmitCount == nil || *req.MaxResubmitCount < 1 {
			return entity.LessonAssignment{}, errors.New("max_resubmit_count is required and must be >= 1 when allow_resubmit is true")
		}
	} else {
		req.MaxResubmitCount = nil
	}

	deadlineAt, err := time.Parse(time.RFC3339, req.DeadlineAt)
	if err != nil {
		return entity.LessonAssignment{}, errors.New("deadline_at must use RFC3339 format")
	}

	taskDescription, err := normalizeRichTextPayload(req.TaskDescription)
	if err != nil {
		return entity.LessonAssignment{}, errors.New("invalid task_description rich text")
	}

	quizPayload, err := toRawMessage(req.Quiz)
	if err != nil {
		return entity.LessonAssignment{}, errors.New("invalid quiz JSON")
	}

	if taskType == entity.LessonAssignmentTaskTypeText && len(taskDescription) == 0 {
		return entity.LessonAssignment{}, errors.New("task_description is required when task_type is text")
	}
	if taskType == entity.LessonAssignmentTaskTypeQuiz && len(quizPayload) == 0 {
		return entity.LessonAssignment{}, errors.New("quiz is required when task_type is quiz")
	}

	instructionAttachments, err := toRawMessage(req.InstructionAttachments)
	if err != nil {
		return entity.LessonAssignment{}, errors.New("invalid instruction_attachments JSON")
	}

	titleEnc, err := utils.Encrypt(title)
	if err != nil {
		return entity.LessonAssignment{}, errors.New("failed to encrypt assignment title")
	}

	return entity.LessonAssignment{
		LessonUid:                lessonUID,
		Title:                    titleEnc,
		TaskType:                 taskType,
		TaskDescription:          taskDescription,
		QuizPayload:              quizPayload,
		AllowFileSubmission:      req.AllowFileSubmission,
		AllowPlainTextSubmission: req.AllowPlainTextSubmission,
		AllowRichTextSubmission:  req.AllowRichTextSubmission,
		RequireFileDescription:   req.RequireFileDescription,
		InstructionAttachments:   instructionAttachments,
		DeadlineAt:               deadlineAt,
		Status:                   status,
		AutoCloseAfterDeadline:   req.AutoCloseAfterDeadline,
		AllowResubmit:            req.AllowResubmit,
		MaxResubmitCount:         req.MaxResubmitCount,
	}, nil
}

func toRawMessage(v interface{}) (json.RawMessage, error) {
	if v == nil {
		return nil, nil
	}
	b, err := json.Marshal(v)
	if err != nil {
		return nil, err
	}
	if string(b) == "null" {
		return nil, nil
	}
	return json.RawMessage(b), nil
}

// isAllowedLessonImageExtension menerima varian JPEG yang lazim dikirim
// browser/OS (.jpe, .jfif) selain ekstensi utama.
func isAllowedLessonImageExtension(ext string) bool {
	switch strings.ToLower(strings.TrimSpace(ext)) {
	case ".jpg", ".jpeg", ".jpe", ".jfif", ".png", ".webp", ".gif":
		return true
	default:
		return false
	}
}

const maxLessonAssignmentInstructionAttachmentBytes int64 = 10 * 1024 * 1024

// isAllowedLessonAttachmentExtension membatasi lampiran instruksi ke dokumen,
// arsip, dan gambar yang aman ditampilkan sebagai tautan unduhan.
func isAllowedLessonAttachmentExtension(ext string) bool {
	switch strings.ToLower(strings.TrimSpace(ext)) {
	case ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
		".txt", ".csv", ".md",
		".zip", ".rar", ".7z",
		".jpg", ".jpeg", ".png", ".webp", ".gif":
		return true
	default:
		return false
	}
}

// @Summary      Upload image for lesson assignment/quiz (Admin/Mentor)
// @Description  Upload an image file to S3/MinIO for embedding in quiz questions or assignment rich text. Supported formats: JPG, PNG, WebP, GIF. Max 5MB.
// @Tags         Lesson Assignment
// @Accept       multipart/form-data
// @Produce      json
// @Security     BearerAuth
// @Param        image  formData  file  true  "Image file (max 5MB)"
// @Success      200  {object}  map[string]any  "Image uploaded successfully"
// @Failure      400  {object}  map[string]any  "Invalid image file"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      500  {object}  map[string]any  "Failed to upload image"
// @Router       /lessons/assignment/upload-image [post]
func UploadLessonAssignmentImageFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	role := strings.ToLower(string(user.Role))
	if role != "admin" && role != "super_admin" && role != "mentor" && role != "student" {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Access denied",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	file, err := c.FormFile("image")
	if err != nil {
		file, err = c.FormFile("file")
	}
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "File gambar wajib diunggah (field: image atau file)",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if file.Size > 5*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Ukuran berkas melebihi batas maksimal 5MB",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	ext := strings.ToLower(filepath.Ext(file.Filename))
	if !isAllowedLessonImageExtension(ext) {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Format berkas tidak didukung (gunakan JPG/JPEG, PNG, WebP, atau GIF)",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	bucket := utils.GetBucketAssignments()
	url, err := utils.UploadFileForUser(file, bucket, user.Uid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal mengunggah berkas ke penyimpanan",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Gambar berhasil diunggah",
		"data": gin.H{
			"url": url,
		},
		"error": nil,
	})
}

// @Summary      Upload instruction attachment for lesson assignment (Admin/Mentor)
// @Description  Upload a document, archive, or image as an assignment instruction attachment. Max 10MB.
// @Tags         Lesson Assignment
// @Accept       multipart/form-data
// @Produce      json
// @Security     BearerAuth
// @Param        file  formData  file  true  "Attachment file (max 10MB)"
// @Success      200  {object}  map[string]any  "Attachment uploaded successfully"
// @Failure      400  {object}  map[string]any  "Invalid attachment file"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      413  {object}  map[string]any  "File too large"
// @Failure      500  {object}  map[string]any  "Failed to upload attachment"
// @Router       /lessons/assignment/upload-attachment [post]
func UploadLessonAssignmentAttachmentFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	if !hasMentorAccess(user.Role) {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Akses ditolak: fitur ini hanya untuk admin atau mentor",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	file, err := c.FormFile("file")
	if err != nil {
		file, err = c.FormFile("attachment")
	}
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Berkas lampiran wajib diunggah (field: file atau attachment)",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if file.Size > maxLessonAssignmentInstructionAttachmentBytes {
		c.JSON(http.StatusRequestEntityTooLarge, gin.H{
			"success": false,
			"message": "Ukuran lampiran melebihi batas maksimal 10MB",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	filename := filepath.Base(file.Filename)
	ext := strings.ToLower(filepath.Ext(filename))
	if !isAllowedLessonAttachmentExtension(ext) {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Format lampiran tidak didukung (gunakan PDF, dokumen Office, teks, arsip, atau gambar)",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	bucket := utils.GetBucketAssignments()
	url, err := utils.UploadFileForUser(file, bucket, user.Uid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal mengunggah lampiran ke penyimpanan",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	contentType := strings.TrimSpace(file.Header.Get("Content-Type"))
	if contentType == "" {
		contentType = "application/octet-stream"
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Lampiran berhasil diunggah",
		"data": gin.H{
			"url":  url,
			"name": filename,
			"mime": contentType,
			"size": file.Size,
		},
		"error": nil,
	})
}
