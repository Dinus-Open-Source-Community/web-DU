package service

import (
	"crypto/rand"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"backend/internal/database"
	"backend/internal/model/dto"
	"backend/internal/model/entity"
	"backend/internal/utils"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	validCodeRegex  = regexp.MustCompile(`^[A-Za-z0-9_\-]+$`)
	validEmailRegex = regexp.MustCompile(`^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$`)
)

func redeemCodeCanDelete(usedCount int, usageCount int64) bool {
	return usedCount == 0 && usageCount == 0
}

func mentorCanManageRedeemCourse(courseUID uuid.UUID, assignedCourseUIDs []uuid.UUID) bool {
	for _, assignedUID := range assignedCourseUIDs {
		if assignedUID == courseUID {
			return true
		}
	}
	return false
}

func generateRandomRedeemCode(prefix string) (string, error) {
	cleanPrefix := strings.ToUpper(strings.TrimSpace(prefix))
	if cleanPrefix == "" {
		cleanPrefix = "DK"
	}
	cleanPrefix = strings.Trim(cleanPrefix, "-_")

	const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // excludes I, O, 0, 1 for legibility
	for attempts := 0; attempts < 10; attempts++ {
		bytes := make([]byte, 8)
		if _, err := rand.Read(bytes); err != nil {
			return "", err
		}
		var part1, part2 strings.Builder
		for i := 0; i < 4; i++ {
			part1.WriteByte(charset[int(bytes[i])%len(charset)])
			part2.WriteByte(charset[int(bytes[i+4])%len(charset)])
		}
		candidate := fmt.Sprintf("%s-%s-%s", cleanPrefix, part1.String(), part2.String())

		var count int64
		database.DB.Model(&entity.RedeemCode{}).Where("UPPER(code) = UPPER(?)", candidate).Count(&count)
		if count == 0 {
			return candidate, nil
		}
	}
	return "", fmt.Errorf("gagal menghasilkan kode redeem unik setelah beberapa percobaan")
}

// @Summary      Redeem course code (Student)
// @Description  Redeem a voucher/token code to enroll into a course. Enforces strict validations (active status, expiration, max usage, target user restrictions, and duplicate enrollment checks).
// @Tags         Student
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body      dto.RedeemCodeRequest  true  "Redeem code request body"
// @Success      200      {object}  map[string]any         "Course code successfully redeemed"
// @Failure      400      {object}  map[string]any         "Invalid request, expired code, max usage exceeded, or already enrolled"
// @Failure      401      {object}  map[string]any         "Unauthorized"
// @Failure      403      {object}  map[string]any         "Access denied: Not targeted for this user or students only"
// @Failure      404      {object}  map[string]any         "Redeem code or course not found"
// @Failure      500      {object}  map[string]any         "Internal server error"
// @Router       /students/redeem [post]
func RedeemCourseCodeFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	if user.Role != entity.StudentRole {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Akses ditolak: Hanya siswa yang dapat menggunakan kode redeem",
			"data":    nil,
			"error":   "Forbidden access",
		})
		return
	}

	if !user.IsVerified {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Akun Anda belum diverifikasi. Silakan verifikasi email Anda terlebih dahulu.",
			"data":    nil,
			"error":   "Account not verified",
		})
		return
	}

	var req dto.RedeemCodeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Format kode tidak valid. Pastikan kode diisi dengan benar (4-64 karakter).",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	cleanedCode := strings.TrimSpace(req.Code)
	if len(cleanedCode) < 4 || len(cleanedCode) > 64 {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Panjang kode redeem harus antara 4 hingga 64 karakter.",
			"data":    nil,
			"error":   "Invalid code length",
		})
		return
	}

	if !validCodeRegex.MatchString(cleanedCode) {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Kode redeem hanya boleh berisi huruf, angka, tanda strip (-), atau garis bawah (_).",
			"data":    nil,
			"error":   "Invalid characters in code",
		})
		return
	}

	var redeemCode entity.RedeemCode
	// Pencarian case-insensitive (UPPER)
	err := database.DB.Where("UPPER(code) = UPPER(?)", cleanedCode).First(&redeemCode).Error
	if err != nil || redeemCode.Uid == uuid.Nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Kode redeem tidak ditemukan atau salah. Periksa kembali kode Anda.",
			"data":    nil,
			"error":   "Code not found",
		})
		return
	}

	// 1. Validasi Status Aktif
	if !redeemCode.IsActive {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Kode redeem ini sudah tidak aktif atau dinonaktifkan.",
			"data":    nil,
			"error":   "Code inactive",
		})
		return
	}

	// 2. Validasi Kedaluwarsa (Expiration)
	if redeemCode.ExpiresAt != nil && time.Now().After(*redeemCode.ExpiresAt) {
		formattedExpiry := redeemCode.ExpiresAt.Format("02 Jan 2006 15:04 WIB")
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": fmt.Sprintf("Kode redeem telah kedaluwarsa pada %s.", formattedExpiry),
			"data":    nil,
			"error":   "Code expired",
		})
		return
	}

	// 3. Validasi Kuota Maksimal Penggunaan
	if redeemCode.MaxUses > 0 && redeemCode.UsedCount >= redeemCode.MaxUses {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Kode redeem telah mencapai kuota penggunaan maksimal.",
			"data":    nil,
			"error":   "Max usage exceeded",
		})
		return
	}

	// 4. Validasi Target Email (Jika kode voucher ditujukan untuk email tertentu, user belum tentu terdaftar saat kode dibuat)
	if redeemCode.TargetEmail != "" {
		trimmedTargetEmail := strings.TrimSpace(redeemCode.TargetEmail)
		trimmedUserEmail := strings.TrimSpace(user.Email)
		if !strings.EqualFold(trimmedUserEmail, trimmedTargetEmail) {
			c.JSON(http.StatusForbidden, gin.H{
				"success": false,
				"message": fmt.Sprintf("Akses ditolak: Kode redeem ini khusus ditujukan untuk alamat email %s. Silakan masuk menggunakan akun yang sesuai.", trimmedTargetEmail),
				"data":    nil,
				"error":   "Target email mismatch",
			})
			return
		}
	}

	// 5. Validasi Kursus Terkait
	var course entity.Course
	if err := database.DB.First(&course, redeemCode.CourseUid).Error; err != nil || course.Uid == uuid.Nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Kursus yang terhubung dengan kode redeem ini tidak ditemukan.",
			"data":    nil,
			"error":   "Course not found",
		})
		return
	}

	if !course.IsPublished || course.Status != entity.CourseStatusActive {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Kursus untuk kode redeem ini belum aktif.",
			"data":    nil,
			"error":   "Course not active",
		})
		return
	}

	// 6. Validasi Penggunaan Berulang oleh User yang Sama
	var existingUsage entity.RedeemCodeUsage
	if err := database.DB.Where("redeem_code_uid = ? AND user_uid = ?", redeemCode.Uid, user.Uid).First(&existingUsage).Error; err == nil && existingUsage.Uid != uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Anda sudah pernah menggunakan kode redeem ini sebelumnya.",
			"data":    nil,
			"error":   "Already used by user",
		})
		return
	}

	// 7. Validasi Apakah User Sudah Terdaftar di Kursus Ini
	var existingEnrollment entity.Enrollment
	errEnrollment := database.DB.Where(
		"user_uid = ? AND course_uid = ? AND status IN ?",
		user.Uid,
		course.Uid,
		[]entity.EnrollmentStatus{entity.EnrollmentActive, entity.EnrollmentCompleted},
	).First(&existingEnrollment).Error

	if errEnrollment == nil && existingEnrollment.Uid != uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": fmt.Sprintf("Anda sudah terdaftar aktif dalam kursus \"%s\".", course.Title),
			"data":    nil,
			"error":   "Already enrolled",
		})
		return
	}

	// 8. Eksekusi Transaksi Database (Atomic)
	tx := database.DB.Begin()
	if tx.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memulai transaksi data.",
			"data":    nil,
			"error":   tx.Error.Error(),
		})
		return
	}
	defer func() {
		if r := recover(); r != nil {
			tx.Rollback()
		}
	}()

	// Serialize course redemptions before checking capacity to prevent overbooking.
	var lockedCourse entity.Course
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&lockedCourse, course.Uid).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memeriksa kuota kursus.",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if lockedCourse.Slot > 0 {
		var enrolledCount int64
		if err := tx.Table("enrollments e").
			Joins("JOIN users u ON u.uid = e.user_uid").
			Where("e.course_uid = ? AND u.role = ?", lockedCourse.Uid, entity.StudentRole).
			Count(&enrolledCount).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal memeriksa kuota kursus.",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}

		if enrolledCount >= int64(lockedCourse.Slot) {
			tx.Rollback()
			c.JSON(http.StatusConflict, gin.H{
				"success": false,
				"message": fmt.Sprintf("Kuota kursus \"%s\" sudah penuh.", course.Title),
				"data":    nil,
				"error":   "Course capacity reached",
			})
			return
		}
	}

	// Increment UsedCount only if code still exists and has capacity.
	usageUpdate := tx.Model(&entity.RedeemCode{}).
		Where("uid = ? AND (max_uses <= 0 OR used_count < max_uses)", redeemCode.Uid).
		Update("used_count", gorm.Expr("used_count + 1"))
	if usageUpdate.Error != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memperbarui kuota penggunaan kode redeem.",
			"data":    nil,
			"error":   usageUpdate.Error.Error(),
		})
		return
	}
	if usageUpdate.RowsAffected == 0 {
		tx.Rollback()
		c.JSON(http.StatusConflict, gin.H{
			"success": false,
			"message": "Kode redeem sudah tidak tersedia atau telah mencapai kuota penggunaan maksimal.",
			"data":    nil,
			"error":   "Redeem code unavailable",
		})
		return
	}

	// Catat riwayat penggunaan kode redeem
	usageRecord := entity.RedeemCodeUsage{
		RedeemCodeUid: redeemCode.Uid,
		UserUid:       user.Uid,
		CourseUid:     course.Uid,
		RedeemedAt:    time.Now(),
	}
	if err := tx.Create(&usageRecord).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal mencatat riwayat penggunaan kode redeem.",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// Buat atau aktifkan pendaftaran kursus (Enrollment)
	var activeEnrollment entity.Enrollment
	if err := tx.Where("user_uid = ? AND course_uid = ?", user.Uid, course.Uid).First(&activeEnrollment).Error; err == nil && activeEnrollment.Uid != uuid.Nil {
		activeEnrollment.Status = entity.EnrollmentActive
		activeEnrollment.EnrolledAt = time.Now()
		if err := tx.Save(&activeEnrollment).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal memperbarui status pendaftaran kursus.",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
	} else {
		newEnrollment := entity.Enrollment{
			UserUid:    user.Uid,
			CourseUid:  course.Uid,
			EnrolledAt: time.Now(),
			Progress:   0,
			Status:     entity.EnrollmentActive,
		}
		if err := tx.Create(&newEnrollment).Error; err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal mendaftarkan Anda ke dalam kursus.",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
		activeEnrollment = newEnrollment
	}

	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal menyelesaikan proses penukaran kode.",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	responseData := dto.RedeemCodeResponse{
		EnrollmentUID: activeEnrollment.Uid.String(),
		RedeemedAt:    usageRecord.RedeemedAt.Format(time.RFC3339),
		Course: dto.RedeemCodeCourseResponse{
			UID:         course.Uid.String(),
			Title:       course.Title,
			Description: course.Description,
			CoverURL:    course.CoverURL,
			Level:       string(course.Level),
		},
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": fmt.Sprintf("Selamat! Anda berhasil bergabung ke dalam kursus \"%s\".", course.Title),
		"data":    responseData,
	})
}

// @Summary      Generate redeem code (Admin / Mentor)
// @Description  Create or auto-generate a new course redeem code with custom usage limits, expiration date, and optional target user or email restrictions.
// @Tags         Admin
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body      dto.GenerateRedeemCodeRequest  true  "Generate redeem code request payload"
// @Success      201      {object}  map[string]any                 "Redeem code successfully created"
// @Failure      400      {object}  map[string]any                 "Invalid input or parameters"
// @Failure      401      {object}  map[string]any                 "Unauthorized"
// @Failure      403      {object}  map[string]any                 "Access denied: Mentors/Admins only"
// @Failure      404      {object}  map[string]any                 "Course or target user not found"
// @Failure      409      {object}  map[string]any                 "Redeem code already exists"
// @Failure      500      {object}  map[string]any                 "Internal server error"
// @Router       /admin/redeem-codes [post]
func GenerateRedeemCodeFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}
	generateRedeemCode(c, user, false)
}

// @Summary      Generate redeem code for external applications
// @Description  Create a course redeem code using the external API key configured by REDEEM_CODE_API_KEY.
// @Tags         External
// @Accept       json
// @Produce      json
// @Security     ExternalAPIKey
// @Param        request  body      dto.GenerateRedeemCodeRequest  true  "Generate redeem code request payload"
// @Success      201      {object}  map[string]any                 "Redeem code successfully created"
// @Failure      400      {object}  map[string]any                 "Invalid input or parameters"
// @Failure      401      {object}  map[string]any                 "Unauthorized"
// @Failure      404      {object}  map[string]any                 "Course or target user not found"
// @Failure      409      {object}  map[string]any                 "Redeem code already exists"
// @Failure      500      {object}  map[string]any                 "Internal server error"
// @Router       /external/redeem-codes [post]
func GenerateExternalRedeemCodeFunc(c *gin.Context) {
	generateRedeemCode(c, entity.User{}, true)
}

func generateRedeemCode(c *gin.Context, user entity.User, external bool) {
	if !external && !hasMentorAccess(user.Role) {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Akses ditolak: Hanya administrator atau mentor yang dapat membuat kode redeem",
			"data":    nil,
			"error":   "Forbidden access",
		})
		return
	}

	var req dto.GenerateRedeemCodeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Permintaan tidak valid. Pastikan data terisi dengan benar.",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	courseUUID, err := database.ResolveUID("courses", req.CourseUID)
	if err != nil || courseUUID == uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Kursus yang dipilih tidak valid. Pilih kursus dari daftar.",
			"data":    nil,
			"error":   "Invalid course UID",
		})
		return
	}

	var course entity.Course
	if err := database.DB.First(&course, courseUUID).Error; err != nil || course.Uid == uuid.Nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Kursus tidak ditemukan.",
			"data":    nil,
			"error":   "Course not found",
		})
		return
	}

	// Jika pembuat adalah mentor, pastikan mentor berhak mengelola kursus ini
	if user.Role == entity.MentorRole {
		allowed, err := canManageCourseByRole(user, courseUUID)
		if err != nil || !allowed {
			c.JSON(http.StatusForbidden, gin.H{
				"success": false,
				"message": "Anda tidak memiliki hak akses untuk mengelola kode redeem kursus ini.",
				"data":    nil,
				"error":   "Mentor cannot manage this course",
			})
			return
		}
	}

	// Penentuan Kode: Custom Code atau Auto-Generate
	var finalCode string
	customCode := strings.TrimSpace(req.Code)
	if customCode != "" {
		if len(customCode) < 4 || len(customCode) > 64 {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Panjang kode redeem kustom harus antara 4 hingga 64 karakter.",
				"data":    nil,
				"error":   "Invalid code length",
			})
			return
		}

		if !validCodeRegex.MatchString(customCode) {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Kode kustom hanya boleh berisi huruf, angka, tanda strip (-), atau garis bawah (_).",
				"data":    nil,
				"error":   "Invalid characters in code",
			})
			return
		}

		finalCode = strings.ToUpper(customCode)
		var existing entity.RedeemCode
		if err := database.DB.Where("UPPER(code) = UPPER(?)", finalCode).First(&existing).Error; err == nil && existing.Uid != uuid.Nil {
			c.JSON(http.StatusConflict, gin.H{
				"success": false,
				"message": fmt.Sprintf("Kode redeem \"%s\" sudah digunakan. Silakan gunakan kode lain.", finalCode),
				"data":    nil,
				"error":   "Code already exists",
			})
			return
		}
	} else {
		generated, err := generateRandomRedeemCode(req.Prefix)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal menghasilkan kode unik otomatis.",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
		finalCode = generated
	}

	// Penanganan Target Siswa / Email
	var targetUserSummary *dto.TargetUserSummary
	targetEmail := strings.ToLower(strings.TrimSpace(req.TargetEmail))
	targetUserUIDStr := strings.TrimSpace(req.TargetUserUID)

	if targetUserUIDStr != "" {
		targetUUID, err := database.ResolveUID("users", targetUserUIDStr)
		if err != nil || targetUUID == uuid.Nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Pengguna tujuan yang dipilih tidak valid. Pilih pengguna dari daftar.",
				"data":    nil,
				"error":   "Invalid target user UID",
			})
			return
		}

		var targetUser entity.User
		if err := database.DB.First(&targetUser, targetUUID).Error; err != nil || targetUser.Uid == uuid.Nil {
			c.JSON(http.StatusNotFound, gin.H{
				"success": false,
				"message": "User target tidak ditemukan.",
				"data":    nil,
				"error":   "Target user not found",
			})
			return
		}

		if targetUser.Role != entity.StudentRole {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Kode redeem kursus hanya dapat ditujukan untuk pengguna dengan peran siswa (student).",
				"data":    nil,
				"error":   "Target user must have student role",
			})
			return
		}

		// Validasi apakah siswa target sudah masuk / terdaftar di kursus ini
		var existingEnrollment entity.Enrollment
		errEnrollment := database.DB.Where(
			"user_uid = ? AND course_uid = ? AND status IN ?",
			targetUser.Uid,
			courseUUID,
			[]entity.EnrollmentStatus{entity.EnrollmentActive, entity.EnrollmentCompleted},
		).First(&existingEnrollment).Error
		if errEnrollment == nil && existingEnrollment.Uid != uuid.Nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": fmt.Sprintf("Siswa \"%s\" sudah terdaftar dalam kursus ini.", targetUser.Name),
				"data":    nil,
				"error":   "Student already enrolled in this course",
			})
			return
		}

		targetEmail = strings.ToLower(strings.TrimSpace(targetUser.Email))
		targetUserSummary = &dto.TargetUserSummary{
			UID:       targetUser.Uid.String(),
			Name:      targetUser.Name,
			Email:     targetEmail,
			AvatarURL: targetUser.AvatarURL,
		}
	} else if targetEmail != "" {
		if !validEmailRegex.MatchString(targetEmail) {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Format target_email tidak valid. Pastikan format email sudah benar.",
				"data":    nil,
				"error":   "Invalid target email format",
			})
			return
		}

		// Jika user sudah ada di database, verifikasi bahwa dia belum terdaftar di kursus ini
		var existingUser entity.User
		blindIndex := utils.GenerateBlindIndex(targetEmail)
		if err := database.DB.Where("email_hash = ?", blindIndex).First(&existingUser).Error; err == nil && existingUser.Uid != uuid.Nil {
			var existingEnrollment entity.Enrollment
			errEnrollment := database.DB.Where(
				"user_uid = ? AND course_uid = ? AND status IN ?",
				existingUser.Uid,
				courseUUID,
				[]entity.EnrollmentStatus{entity.EnrollmentActive, entity.EnrollmentCompleted},
			).First(&existingEnrollment).Error
			if errEnrollment == nil && existingEnrollment.Uid != uuid.Nil {
				c.JSON(http.StatusBadRequest, gin.H{
					"success": false,
					"message": fmt.Sprintf("Siswa dengan email \"%s\" sudah terdaftar dalam kursus ini.", targetEmail),
					"data":    nil,
					"error":   "Student already enrolled in this course",
				})
				return
			}
			targetUserSummary = &dto.TargetUserSummary{
				UID:       existingUser.Uid.String(),
				Name:      existingUser.Name,
				Email:     existingUser.Email,
				AvatarURL: existingUser.AvatarURL,
			}
		}
	}

	maxUses := req.MaxUses
	if maxUses <= 0 {
		maxUses = 1
	}

	if req.ExpiresAt != nil && req.ExpiresAt.Before(time.Now()) {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Tanggal kedaluwarsa harus berada di masa depan.",
			"data":    nil,
			"error":   "ExpiresAt must be in the future",
		})
		return
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	newRedeemCode := entity.RedeemCode{
		Code:        finalCode,
		CourseUid:   courseUUID,
		TargetEmail: targetEmail,
		MaxUses:     maxUses,
		UsedCount:   0,
		IsActive:    isActive,
		ExpiresAt:   req.ExpiresAt,
	}
	if user.Uid != uuid.Nil {
		newRedeemCode.CreatedByUid = &user.Uid
	}

	if err := database.DB.Create(&newRedeemCode).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal menyimpan kode redeem ke database.",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	var formattedExpiry *string
	if newRedeemCode.ExpiresAt != nil {
		str := newRedeemCode.ExpiresAt.Format(time.RFC3339)
		formattedExpiry = &str
	}

	createdByUID := ""
	if user.Uid != uuid.Nil {
		createdByUID = user.Uid.String()
	}
	response := dto.GenerateRedeemCodeResponse{
		UID:          newRedeemCode.Uid.String(),
		Code:         newRedeemCode.Code,
		CourseUID:    course.Uid.String(),
		CourseTitle:  course.Title,
		TargetEmail:  newRedeemCode.TargetEmail,
		TargetUser:   targetUserSummary,
		MaxUses:      newRedeemCode.MaxUses,
		UsedCount:    newRedeemCode.UsedCount,
		IsActive:     newRedeemCode.IsActive,
		ExpiresAt:    formattedExpiry,
		CreatedByUID: createdByUID,
		CreatedAt:    newRedeemCode.CreatedAt.Format(time.RFC3339),
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"message": "Kode redeem berhasil dibuat.",
		"data":    response,
	})
}

// redeemTargetUserNames maps lowercased target emails to decrypted student names.
// Student names are encrypted at rest, so only the target users are loaded and
// decrypted instead of scanning every user row.
func redeemTargetUserNames(redeemCodes []entity.RedeemCode) (map[string]string, error) {
	hashes := make([]string, 0, len(redeemCodes))
	seen := make(map[string]struct{}, len(redeemCodes))
	for _, rc := range redeemCodes {
		email := strings.ToLower(strings.TrimSpace(rc.TargetEmail))
		if email == "" {
			continue
		}
		hash := utils.GenerateBlindIndex(email)
		if _, ok := seen[hash]; ok {
			continue
		}
		seen[hash] = struct{}{}
		hashes = append(hashes, hash)
	}

	names := make(map[string]string, len(hashes))
	if len(hashes) == 0 {
		return names, nil
	}

	var users []entity.User
	if err := database.DB.Where("email_hash IN ?", hashes).Find(&users).Error; err != nil {
		return nil, err
	}
	for _, user := range users {
		names[strings.ToLower(strings.TrimSpace(user.Email))] = user.Name
	}
	return names, nil
}

// @Summary      List redeem codes (Admin / Mentor)
// @Description  Retrieve a paginated list of generated redeem codes with optional filters for course and active status.
// @Tags         Admin
// @Produce      json
// @Security     BearerAuth
// @Param        course_uid query  string  false  "Filter by course UID"
// @Param        is_active  query  bool    false  "Filter by active status"
// @Param        search     query  string  false  "Search by code, course title, target email, or student name (case-insensitive)"
// @Param        page       query  int     false  "Page number (default: 1)"
// @Param        per_page   query  int     false  "Items per page (default: 10, max: 100)"
// @Success      200        {object}  map[string]any  "List of redeem codes retrieved successfully"
// @Failure      401        {object}  map[string]any  "Unauthorized"
// @Failure      403        {object}  map[string]any  "Access denied: Mentors/Admins only"
// @Failure      500        {object}  map[string]any  "Internal server error"
// @Router       /admin/redeem-codes [get]
func ListRedeemCodesFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	if !hasMentorAccess(user.Role) {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Akses ditolak: Hanya administrator atau mentor yang dapat melihat daftar kode redeem",
			"data":    nil,
			"error":   "Forbidden access",
		})
		return
	}

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	perPage, _ := strconv.Atoi(c.DefaultQuery("per_page", "10"))
	if page < 1 {
		page = 1
	}
	if perPage < 1 {
		perPage = 10
	}
	if perPage > 100 {
		perPage = 100
	}
	offset := (page - 1) * perPage

	query := database.DB.Model(&entity.RedeemCode{}).Preload("Course")

	// Filter per course jika diminta (UUID penuh atau prefix 8 karakter)
	courseUIDParam := strings.TrimSpace(c.Query("course_uid"))
	if courseUIDParam != "" {
		if courseUID, err := database.ResolveUID("courses", courseUIDParam); err == nil {
			query = query.Where("course_uid = ?", courseUID)
		}
	}

	// Filter is_active
	if isActiveParam := c.Query("is_active"); isActiveParam != "" {
		if isActive, err := strconv.ParseBool(isActiveParam); err == nil {
			query = query.Where("is_active = ?", isActive)
		}
	}

	// Jika mentor, batasi hanya kursus yang diajar jika bukan admin
	if user.Role == entity.MentorRole {
		courseUIDs, err := mentorAssignedCourseUIDs(user.Uid)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal memverifikasi akses mentor kursus.",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
		query = query.Where("course_uid IN ?", courseUIDs)
	}

	var total int64
	var redeemCodes []entity.RedeemCode
	search := strings.TrimSpace(c.Query("search"))
	if search == "" {
		query.Count(&total)
		if err := query.Order("created_at DESC").Limit(perPage).Offset(offset).Find(&redeemCodes).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal mengambil daftar kode redeem.",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
	} else {
		// Code dan target_email tersimpan plaintext, tetapi judul kursus dan nama
		// siswa terenkripsi, jadi pencarian dilakukan in-memory setelah dekripsi.
		if err := query.Order("created_at DESC").Find(&redeemCodes).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal mengambil daftar kode redeem.",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}

		namesByEmail, err := redeemTargetUserNames(redeemCodes)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal mengambil data siswa untuk pencarian.",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}

		needle := strings.ToLower(search)
		filtered := make([]entity.RedeemCode, 0, len(redeemCodes))
		for _, rc := range redeemCodes {
			courseTitle := ""
			if rc.Course != nil {
				courseTitle = rc.Course.Title
			}
			targetName := namesByEmail[strings.ToLower(strings.TrimSpace(rc.TargetEmail))]
			if strings.Contains(strings.ToLower(rc.Code), needle) ||
				strings.Contains(strings.ToLower(courseTitle), needle) ||
				strings.Contains(strings.ToLower(rc.TargetEmail), needle) ||
				strings.Contains(strings.ToLower(targetName), needle) {
				filtered = append(filtered, rc)
			}
		}

		total = int64(len(filtered))
		start := offset
		if start > len(filtered) {
			start = len(filtered)
		}
		end := start + perPage
		if end > len(filtered) {
			end = len(filtered)
		}
		redeemCodes = filtered[start:end]
	}

	items := make([]dto.GenerateRedeemCodeResponse, 0, len(redeemCodes))
	for _, rc := range redeemCodes {
		var courseTitle string
		if rc.Course != nil {
			courseTitle = rc.Course.Title
		}

		var formattedExpiry *string
		if rc.ExpiresAt != nil {
			str := rc.ExpiresAt.Format(time.RFC3339)
			formattedExpiry = &str
		}

		var createdByUIDStr string
		if rc.CreatedByUid != nil {
			createdByUIDStr = rc.CreatedByUid.String()
		}

		var targetUserSummary *dto.TargetUserSummary
		if rc.TargetEmail != "" {
			var targetUser entity.User
			blindIndex := utils.GenerateBlindIndex(rc.TargetEmail)
			if err := database.DB.Where("email_hash = ?", blindIndex).First(&targetUser).Error; err == nil && targetUser.Uid != uuid.Nil {
				targetUserSummary = &dto.TargetUserSummary{
					UID:       targetUser.Uid.String(),
					Name:      targetUser.Name,
					Email:     targetUser.Email,
					AvatarURL: targetUser.AvatarURL,
				}
			}
		}

		items = append(items, dto.GenerateRedeemCodeResponse{
			UID:          rc.Uid.String(),
			Code:         rc.Code,
			CourseUID:    rc.CourseUid.String(),
			CourseTitle:  courseTitle,
			TargetEmail:  rc.TargetEmail,
			TargetUser:   targetUserSummary,
			MaxUses:      rc.MaxUses,
			UsedCount:    rc.UsedCount,
			IsActive:     rc.IsActive,
			ExpiresAt:    formattedExpiry,
			CreatedByUID: createdByUIDStr,
			CreatedAt:    rc.CreatedAt.Format(time.RFC3339),
		})
	}

	totalPages := int((total + int64(perPage) - 1) / int64(perPage))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Daftar kode redeem berhasil dimuat.",
		"data": gin.H{
			"items": items,
			"meta": gin.H{
				"current_page": page,
				"per_page":     perPage,
				"total":        total,
				"total_pages":  totalPages,
			},
		},
	})
}

// @Summary      Delete unused redeem code (Super Admin / Admin)
// @Description  Permanently delete a redeem code that has never been used.
// @Tags         Admin
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      string  true  "Redeem code UID"
// @Success      200  {object}  map[string]any  "Redeem code deleted successfully"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied: Super Admin or Admin only"
// @Failure      404  {object}  map[string]any  "Redeem code not found"
// @Failure      409  {object}  map[string]any  "Redeem code has already been used"
// @Failure      500  {object}  map[string]any  "Failed to delete redeem code"
// @Router       /admin/redeem-codes/{id} [delete]
func DeleteRedeemCodeFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}
	if !hasAdminAccess(user.Role) && user.Role != entity.MentorRole {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Akses ditolak: Admin atau mentor kursus yang ditugaskan saja.", "data": nil, "error": "Forbidden access"})
		return
	}

	redeemCodeUID, ok := resolveUIDParam(c, "redeem_codes", "id", "redeem code")
	if !ok {
		return
	}

	tx := database.DB.Begin()
	if tx.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memulai transaksi penghapusan kode redeem.",
			"data":    nil,
			"error":   tx.Error.Error(),
		})
		return
	}

	var redeemCode entity.RedeemCode
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&redeemCode, redeemCodeUID).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Kode redeem tidak ditemukan.",
			"data":    nil,
			"error":   "Redeem code not found",
		})
		return
	}
	if user.Role == entity.MentorRole {
		courseUIDs, err := mentorAssignedCourseUIDs(user.Uid)
		if err != nil {
			tx.Rollback()
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal memverifikasi akses mentor kursus.", "data": nil, "error": err.Error()})
			return
		}
		if !mentorCanManageRedeemCourse(redeemCode.CourseUid, courseUIDs) {
			tx.Rollback()
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Anda tidak memiliki hak akses untuk menghapus kode redeem kursus ini.", "data": nil, "error": "Mentor cannot manage this course"})
			return
		}
	}

	var usageCount int64
	if err := tx.Model(&entity.RedeemCodeUsage{}).Where("redeem_code_uid = ?", redeemCode.Uid).Count(&usageCount).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memeriksa riwayat penggunaan kode redeem.",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}
	if !redeemCodeCanDelete(redeemCode.UsedCount, usageCount) {
		tx.Rollback()
		c.JSON(http.StatusConflict, gin.H{
			"success": false,
			"message": "Kode redeem yang pernah digunakan tidak dapat dihapus.",
			"data":    nil,
			"error":   "Redeem code already used",
		})
		return
	}

	if err := tx.Delete(&redeemCode).Error; err != nil {
		tx.Rollback()
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal menghapus kode redeem.",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}
	if err := tx.Commit().Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal menyimpan penghapusan kode redeem.",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Kode redeem berhasil dihapus.",
		"data":    nil,
		"error":   nil,
	})
}

// @Summary      Get candidate students for redeem code (Admin / Mentor)
// @Description  Mengambil daftar user role student yang belum terdaftar di kursus yang dipilih untuk keperluan generate kode redeem.
// @Tags         Admin
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        course_uid  query     string  false  "Course UID or prefix"
// @Param        page        query     int     false  "Page number"
// @Param        per_page    query     int     false  "Items per page"
// @Param        search      query     string  false  "Search in student name or email"
// @Success      200         {object}  map[string]any
// @Router       /admin/redeem-codes/candidate-students [get]
func GetRedeemCandidateStudentsFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	if !hasMentorAccess(user.Role) {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Akses ditolak: Hanya administrator atau mentor yang dapat melihat calon peserta",
			"data":    nil,
			"error":   "Forbidden access",
		})
		return
	}

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	perPage, _ := strconv.Atoi(c.DefaultQuery("per_page", "20"))
	if page < 1 {
		page = 1
	}
	if perPage < 1 {
		perPage = 20
	}
	if perPage > 100 {
		perPage = 100
	}
	search := strings.TrimSpace(c.Query("search"))
	courseUIDStr := strings.TrimSpace(c.Query("course_uid"))
	if courseUIDStr == "" {
		courseUIDStr = strings.TrimSpace(c.Query("course_id"))
	}

	baseQuery := database.DB.Model(&entity.User{}).Where("role = ?", entity.StudentRole)

	if courseUIDStr != "" {
		courseUID, err := uuid.Parse(courseUIDStr)
		if err != nil || courseUID == uuid.Nil {
			var foundCourse entity.Course
			if err := database.DB.Where("uid::text LIKE ?", courseUIDStr+"%").First(&foundCourse).Error; err == nil && foundCourse.Uid != uuid.Nil {
				courseUID = foundCourse.Uid
			} else {
				c.JSON(http.StatusNotFound, gin.H{
					"success": false,
					"message": "Kursus tidak ditemukan.",
					"data":    nil,
					"error":   "Course not found",
				})
				return
			}
		}

		if user.Role == entity.MentorRole {
			allowed, err := canManageCourseByRole(user, courseUID)
			if err != nil || !allowed {
				c.JSON(http.StatusForbidden, gin.H{
					"success": false,
					"message": "Anda tidak memiliki hak akses untuk mengelola kursus ini.",
					"data":    nil,
					"error":   "Mentor cannot manage this course",
				})
				return
			}
		}

		subQuery := database.DB.Table("enrollments").Select("user_uid").Where("course_uid = ? AND user_uid IS NOT NULL", courseUID)
		baseQuery = baseQuery.Where("uid NOT IN (?)", subQuery)
	}

	var total int64
	var students []entity.User

	if search != "" {
		var allCandidates []entity.User
		if err := baseQuery.Order("created_at DESC").Find(&allCandidates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal mengambil daftar siswa",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}

		searchLower := strings.ToLower(search)
		filtered := make([]entity.User, 0, len(allCandidates))
		for _, u := range allCandidates {
			nameDecrypted, _ := utils.Decrypt(u.Name)
			emailDecrypted, _ := utils.Decrypt(u.Email)
			if strings.Contains(strings.ToLower(nameDecrypted), searchLower) || strings.Contains(strings.ToLower(emailDecrypted), searchLower) {
				filtered = append(filtered, u)
			}
		}

		total = int64(len(filtered))
		startIndex := (page - 1) * perPage
		if startIndex > len(filtered) {
			startIndex = len(filtered)
		}
		endIndex := startIndex + perPage
		if endIndex > len(filtered) {
			endIndex = len(filtered)
		}
		students = filtered[startIndex:endIndex]
	} else {
		if err := baseQuery.Count(&total).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal menghitung jumlah siswa",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}

		if err := baseQuery.Order("created_at DESC").Offset((page - 1) * perPage).Limit(perPage).Find(&students).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal mengambil daftar siswa",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
	}

	result := make([]gin.H, 0, len(students))
	for _, u := range students {
		nameDecrypted, _ := utils.Decrypt(u.Name)
		emailDecrypted, _ := utils.Decrypt(u.Email)
		result = append(result, gin.H{
			"uid":         u.Uid,
			"name":        nameDecrypted,
			"email":       emailDecrypted,
			"avatar_url":  u.AvatarURL,
			"role":        u.Role,
			"is_verified": u.IsVerified,
			"created_at":  u.CreatedAt,
		})
	}

	totalPages := int((total + int64(perPage) - 1) / int64(perPage))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Daftar calon siswa berhasil diambil",
		"data": gin.H{
			"users":        result,
			"total":        total,
			"current_page": page,
			"per_page":     perPage,
			"total_pages":  totalPages,
		},
		"error": nil,
	})
}
