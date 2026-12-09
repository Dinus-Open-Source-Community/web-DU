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
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

// resolveLessonStatus memvalidasi status materi. Nilai kosong memakai DRAFT
// agar payload lama tetap kompatibel.
func resolveLessonStatus(value string) (entity.LessonStatus, error) {
	status := entity.LessonStatus(strings.ToUpper(strings.TrimSpace(value)))
	switch status {
	case "":
		return entity.LessonStatusDraft, nil
	case entity.LessonStatusDraft, entity.LessonStatusTerbit, entity.LessonStatusDitutup:
		return status, nil
	default:
		return "", errors.New("status materi harus DRAFT, TERBIT, atau DITUTUP")
	}
}

// @Summary      Create new lesson (Admin/Mentor)
// @Description  Create a new lesson for a module. Accessible by admin or assigned mentor.
// @Tags         Lesson
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        request  body  dto.LessonCreateRequest  true  "Lesson data with module_uid, title, content"
// @Success      201  {object}  map[string]any  "Lesson created successfully"
// @Failure      400  {object}  map[string]any  "Invalid request data"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "User or module not found"
// @Failure      500  {object}  map[string]any  "Failed to create lesson"
// @Router       /lessons [post]
// Example:
//
//	{
//	  "module_uid": "e5f07027-2284-4094-ad5e-ad77f25970ab",
//	  "title": "Introduction to Go Programming",
//	  "content": "Learn the basics of Go programming language including syntax, variables, and control flow.",
//	  "video_url": "https://example.com/videos/go-intro.mp4",
//	  "order_index": 1
//	}
func CreateLessonFunc(c *gin.Context) {
	userData, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}
	if !hasMentorAccess(userData.Role) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: Admin or assigned mentor only", "data": nil, "error": nil})
		return
	}

	var req dto.LessonCreateRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Invalid request data",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	moduleUid, ok := resolveUIDValue(c, "modules", req.ModuleUid, "module")
	if !ok {
		return
	}

	var module entity.Module
	if err := database.DB.First(&module, moduleUid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Module not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	allowed, err := canManageCourseByRole(userData, module.CourseUid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
		return
	}
	if !allowed {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: Admin or assigned mentor only", "data": nil, "error": nil})
		return
	}

	contentType, err := resolveCreateLessonContentType(req.ContentType, req.VideoURL)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid lesson content_type", "data": nil, "error": err.Error()})
		return
	}

	var content json.RawMessage
	if req.Content != nil {
		normalized, err := normalizeRichTextPayload(req.Content)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid lesson content", "data": nil, "error": err.Error()})
			return
		}
		content = normalized
	}

	contentVariants, err := normalizeLessonContentVariants(req.ContentVariants)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid content variants", "data": nil, "error": err.Error()})
		return
	}

	status, err := resolveLessonStatus(req.Status)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid lesson status", "data": nil, "error": err.Error()})
		return
	}

	if err := validateLessonPayload(contentType, content, req.VideoURL); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": lessonPayloadErrorMessage(err), "data": nil, "error": err.Error()})
		return
	}

	// Parse StartTime and EndTime
	var startTime, endTime time.Time
	if req.StartTime != "" {
		if parsed, err := time.Parse(time.RFC3339, req.StartTime); err == nil {
			startTime = parsed
		}
	}
	if req.EndTime != "" {
		if parsed, err := time.Parse(time.RFC3339, req.EndTime); err == nil {
			endTime = parsed
		}
	}

	titleEnc, err := utils.Encrypt(req.Title)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to encrypt lesson title", "data": nil, "error": err.Error()})
		return
	}

	lesson := entity.Lesson{
		ModuleUid:       moduleUid,
		Title:           titleEnc,
		ContentType:     contentType,
		Content:         content,
		ContentVariants: contentVariants,
		VideoURL:        req.VideoURL,
		Status:          status,
		StartTime:       startTime,
		EndTime:         endTime,
		OrderIndex:      req.OrderIndex,
	}

	if err := database.DB.Create(&lesson).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to create lesson",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}
	cache.InvalidateNamespaces(cache.NamespaceLessonDetail, cache.NamespaceModuleList, cache.NamespaceCourseDetail, cache.NamespaceAssignmentConfig)

	lesson.Title = utils.DecryptOrSelf(lesson.Title)

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"message": "Lesson created successfully",
		"data":    lesson,
		"error":   nil,
	})
}

// GetAllLessonsFunc retrieves all lessons with pagination and optional module filter.
//
// Query parameters (all optional):
// - page (int, default 1)
// - per_page (int, default 10, max 100)
// - module_uid (string UUID) -> filter by module UID
//
// @Summary      Get all lessons with pagination (Super Admin/Admin/Mentor/Enrollment User)
// @Description  Retrieve paginated list of lessons with optional module_id filter for authorized users.
// @Tags         Lesson
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        page       query  int  false  "Page number (default: 1, minimum: 1)"
// @Param        per_page   query  int  false  "Items per page (default: 10, max: 100)"
// @Param        module_uid  query  string  false  "Filter by module UID"
// @Param        name       query  string  false  "Search lesson by title"
// @Success      200  {object}  map[string]any  "Lessons retrieved successfully with pagination metadata"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "User not found"
// @Failure      500  {object}  map[string]any  "Failed to retrieve lessons"
// @Router       /lessons [get]
func GetAllLessonsFunc(c *gin.Context) {
	userData, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	// Parse query params
	pageStr := c.DefaultQuery("page", "1")
	perPageStr := c.DefaultQuery("per_page", "10")
	moduleIDStr := strings.TrimSpace(c.Query("module_uid"))
	if moduleIDStr == "" {
		moduleIDStr = strings.TrimSpace(c.Query("module_id"))
	}
	nameFilter := strings.TrimSpace(c.Query("name"))

	page, err := strconv.Atoi(pageStr)
	if err != nil || page < 1 {
		page = 1
	}
	perPage, err := strconv.Atoi(perPageStr)
	if err != nil || perPage < 1 {
		perPage = 10
	}
	const maxPerPage = 100
	if perPage > maxPerPage {
		perPage = maxPerPage
	}

	db := database.DB.Model(&entity.Lesson{}).
		Where("status IN ?", visibleLessonStatuses(userData.Role))

	if moduleIDStr != "" {
		moduleUid, ok := resolveUIDValue(c, "modules", moduleIDStr, "module")
		if !ok {
			return
		}

		var module entity.Module
		if err := database.DB.First(&module, moduleUid).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Module not found", "data": nil, "error": err.Error()})
			return
		}
		allowed, err := canReadCourseContent(userData, module.CourseUid)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
			return
		}
		if !allowed {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: super admin, admin, mentor, or enrolled user only", "data": nil, "error": nil})
			return
		}

		db = db.Where("module_uid = ?", moduleUid)
	}

	if !hasAdminAccess(userData.Role) && userData.Role != entity.MentorRole && moduleIDStr == "" {
		db = db.Where("module_uid IN (?)",
			database.DB.Table("modules m").
				Select("m.uid").
				Joins("JOIN enrollments e ON e.course_uid = m.course_uid").
				Joins("JOIN courses c ON c.uid = m.course_uid AND c.status = ?", entity.CourseStatusActive).
				Where("e.user_uid = ? AND e.status IN ?",
					userData.Uid,
					[]entity.EnrollmentStatus{entity.EnrollmentActive, entity.EnrollmentCompleted},
				),
		)
	}

	// Filter judul lesson dilakukan in-memory karena title disimpan terenkripsi
	if nameFilter != "" {
		var allLessons []entity.Lesson
		if err := db.Select("uid, module_uid, title, content_type, video_url, status, start_time, end_time, order_index, created_at, updated_at").Order("order_index ASC").Find(&allLessons).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Failed to retrieve lessons for search",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}

		needle := strings.ToLower(nameFilter)
		filtered := make([]entity.Lesson, 0, len(allLessons))
		for _, l := range allLessons {
			if strings.Contains(strings.ToLower(l.Title), needle) {
				l.Assignment = nil
				filtered = append(filtered, l)
			}
		}

		total := int64(len(filtered))
		start := (page - 1) * perPage
		if start > len(filtered) {
			start = len(filtered)
		}
		end := start + perPage
		if end > len(filtered) {
			end = len(filtered)
		}
		paginated := filtered[start:end]
		totalPages := int((total + int64(perPage) - 1) / int64(perPage))

		// Inject is_reading per lesson
		lessonUIDs := make([]uuid.UUID, len(paginated))
		for i, l := range paginated {
			lessonUIDs[i] = l.Uid
		}
		readSet := buildReadingSet(userData.Uid, lessonUIDs)

		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "Lessons retrieved successfully",
			"data": gin.H{
				"lessons": toLessonResponseList(paginated, readSet),
				"meta": gin.H{
					"total":        total,
					"per_page":     perPage,
					"current_page": page,
					"total_pages":  totalPages,
				},
			},
			"error": nil,
		})
		return
	}

	// Count total records
	var total int64
	if err := db.Count(&total).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to count lessons",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// Apply pagination
	offset := (page - 1) * perPage
	var lessons []entity.Lesson
	if err := db.Select("uid, module_uid, title, content_type, video_url, status, start_time, end_time, order_index, created_at, updated_at").Order("order_index ASC").Limit(perPage).Offset(offset).Find(&lessons).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to retrieve lessons",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	for i := range lessons {
		lessons[i].Assignment = nil
	}

	totalPages := int((total + int64(perPage) - 1) / int64(perPage))

	// Inject is_reading per lesson (satu query batch)
	lessonUIDs := make([]uuid.UUID, len(lessons))
	for i, l := range lessons {
		lessonUIDs[i] = l.Uid
	}
	readSet := buildReadingSet(userData.Uid, lessonUIDs)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Lessons retrieved successfully",
		"data": gin.H{
			"lessons": toLessonResponseList(lessons, readSet),
			"meta": gin.H{
				"total":        total,
				"per_page":     perPage,
				"current_page": page,
				"total_pages":  totalPages,
			},
		},
		"error": nil,
	})
}

// GetLessonByIDFunc retrieves a single lesson by ID.
//
// @Summary      Get lesson by ID (Super Admin/Admin/Mentor/Enrollment User)
// @Description  Retrieve detailed information of a specific lesson.
// @Tags         Lesson
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id  path  string  true  "Lesson UID"
// @Success      200  {object}  map[string]any  "Lesson retrieved successfully"
// @Failure      400  {object}  map[string]any  "Invalid lesson uid"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "Lesson or user not found"
// @Failure      500  {object}  map[string]any  "Failed to retrieve lesson"
// @Router       /lessons/{id} [get]
func GetLessonByIDFunc(c *gin.Context) {
	userData, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	lessonUID, ok := resolveUIDParam(c, "lessons", "id", "lesson")
	if !ok {
		return
	}

	var lesson entity.Lesson
	if err := database.DB.Preload("Assignment").First(&lesson, lessonUID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Lesson not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if !ensureLessonPublishedForStudent(c, userData, lesson) {
		return
	}

	var module entity.Module
	if err := database.DB.First(&module, lesson.ModuleUid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Module not found", "data": nil, "error": err.Error()})
		return
	}
	allowed, err := canReadCourseContent(userData, module.CourseUid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
		return
	}
	if !allowed {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: super admin, admin, mentor, or enrolled user only", "data": nil, "error": nil})
		return
	}

	// Inject is_reading untuk lesson tunggal
	readSet := buildReadingSet(userData.Uid, []uuid.UUID{lesson.Uid})

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Lesson retrieved successfully",
		"data":    dto.NewLessonResponse(lesson, readSet[lesson.Uid]),
		"error":   nil,
	})
}

// UpdateLessonFunc updates an existing lesson (Admin/Mentor).
//
// @Summary      Update lesson (Admin/Mentor)
// @Description  Update an existing lesson by ID. All fields are optional - only provided fields will be updated.
// @Tags         Lesson
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id       path  string     true  "Lesson UID to update"
// @Param        request  body  dto.LessonUpdateRequest  true  "Updated lesson data (all fields optional)"
// @Success      200  {object}  map[string]any  "Lesson updated successfully"
// @Failure      400  {object}  map[string]any  "Invalid request data or lesson uid"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "Lesson or user not found"
// @Failure      500  {object}  map[string]any  "Failed to update lesson"
// @Router       /lessons/{id} [put]
// Example:
//
//	{
//	  "title": "Advanced Go Programming",
//	  "content": "Master advanced Go concepts including goroutines, channels, and interfaces.",
//	  "video_url": "https://example.com/videos/go-advanced.mp4",
//	  "order_index": 2
//	}
func UpdateLessonFunc(c *gin.Context) {
	userData, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	lessonUID, ok := resolveUIDParam(c, "lessons", "id", "lesson")
	if !ok {
		return
	}

	var lesson entity.Lesson
	if err := database.DB.First(&lesson, lessonUID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Lesson not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	var currentModule entity.Module
	if err := database.DB.First(&currentModule, lesson.ModuleUid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Module not found", "data": nil, "error": err.Error()})
		return
	}

	allowed, err := canManageCourseByRole(userData, currentModule.CourseUid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
		return
	}
	if !allowed {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: Admin or assigned mentor only", "data": nil, "error": nil})
		return
	}

	var req dto.LessonUpdateRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Invalid request data",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if strings.TrimSpace(req.Status) != "" {
		status, err := resolveLessonStatus(req.Status)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid lesson status", "data": nil, "error": err.Error()})
			return
		}
		lesson.Status = status
	}

	if strings.TrimSpace(req.ModuleUid) != "" {
		targetModuleUid, okTarget := resolveUIDValue(c, "modules", req.ModuleUid, "module")
		if !okTarget {
			return
		}

		var targetModule entity.Module
		if err := database.DB.First(&targetModule, targetModuleUid).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Target module not found", "data": nil, "error": err.Error()})
			return
		}

		allowedTarget, err := canManageCourseByRole(userData, targetModule.CourseUid)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate target module access", "data": nil, "error": err.Error()})
			return
		}
		if !allowedTarget {
			c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied to target module", "data": nil, "error": nil})
			return
		}
		lesson.ModuleUid = targetModuleUid
	}
	if req.Title != "" {
		titleEnc, err := utils.Encrypt(req.Title)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to encrypt lesson title", "data": nil, "error": err.Error()})
			return
		}
		lesson.Title = titleEnc
	}
	if req.Content != nil {
		normalized, err := normalizeRichTextPayload(req.Content)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid lesson content", "data": nil, "error": err.Error()})
			return
		}
		lesson.Content = normalized
	}
	if req.ContentVariants != nil {
		normalizedVariants, err := normalizeLessonContentVariants(req.ContentVariants)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid content variants", "data": nil, "error": err.Error()})
			return
		}
		lesson.ContentVariants = normalizedVariants
	}
	// Switching to a text lesson must clear the stale video URL; otherwise the
	// frontend would classify the lesson as video again on the next load.
	if req.ContentType == string(entity.LessonContentTypeText) {
		lesson.VideoURL = ""
	} else if req.VideoURL != "" {
		lesson.VideoURL = req.VideoURL
	}

	contentType, err := resolveUpdateLessonContentType(lesson.ContentType, req.ContentType, lesson.VideoURL)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid lesson content_type", "data": nil, "error": err.Error()})
		return
	}

	// Only an explicit video update with no description clears the active
	// content. Partial updates (e.g. title-only) must keep the description.
	if contentType == entity.LessonContentTypeVideo &&
		req.ContentType == string(entity.LessonContentTypeVideo) &&
		req.Content == nil {
		lesson.Content = nil
	}

	if err := validateLessonPayload(contentType, json.RawMessage(lesson.Content), lesson.VideoURL); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": lessonPayloadErrorMessage(err), "data": nil, "error": err.Error()})
		return
	}

	lesson.ContentType = contentType
	if req.StartTime != "" {
		if parsed, err := time.Parse(time.RFC3339, req.StartTime); err == nil {
			lesson.StartTime = parsed
		}
	}
	if req.EndTime != "" {
		if parsed, err := time.Parse(time.RFC3339, req.EndTime); err == nil {
			lesson.EndTime = parsed
		}
	}
	if req.OrderIndex != 0 {
		lesson.OrderIndex = req.OrderIndex
	}

	if err := database.DB.Save(&lesson).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to update lesson",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}
	cache.InvalidateNamespaces(cache.NamespaceLessonDetail, cache.NamespaceModuleList, cache.NamespaceCourseDetail, cache.NamespaceAssignmentConfig)

	lesson.Title = utils.DecryptOrSelf(lesson.Title)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Lesson updated successfully",
		"data":    lesson,
		"error":   nil,
	})
}

func deleteLessonsWithCascadeTx(tx *gorm.DB, lessonIDs []uuid.UUID) error {
	if len(lessonIDs) == 0 {
		return nil
	}

	if tx.Migrator().HasTable("lesson_attendances") {
		if err := tx.Exec("DELETE FROM lesson_attendances WHERE lesson_uid IN ?", lessonIDs).Error; err != nil {
			return err
		}
	}

	if err := tx.Where("lesson_uid IN ?", lessonIDs).Delete(&entity.LessonReading{}).Error; err != nil {
		return err
	}

	var assignmentIDs []uuid.UUID
	if err := tx.Model(&entity.LessonAssignment{}).Where("lesson_uid IN ?", lessonIDs).Pluck("uid", &assignmentIDs).Error; err != nil {
		return err
	}

	if len(assignmentIDs) > 0 {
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

		if err := tx.Where("uid IN ?", assignmentIDs).Delete(&entity.LessonAssignment{}).Error; err != nil {
			return err
		}
	}

	return tx.Where("uid IN ?", lessonIDs).Delete(&entity.Lesson{}).Error
}

// DeleteLessonFunc deletes a lesson by ID (Admin/Mentor).
//
// @Summary      Delete lesson (Admin/Mentor)
// @Description  Delete a lesson by ID
// @Tags         Lesson
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id  path  string  true  "Lesson UID"
// @Success      200  {object}  map[string]any  "Lesson deleted successfully"
// @Failure      400  {object}  map[string]any  "Invalid lesson uid"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "Lesson not found"
// @Failure      500  {object}  map[string]any  "Failed to delete lesson"
// @Router       /lessons/{id} [delete]
func DeleteLessonFunc(c *gin.Context) {
	userData, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	lessonUID, ok := resolveUIDParam(c, "lessons", "id", "lesson")
	if !ok {
		return
	}

	var lesson entity.Lesson
	if err := database.DB.First(&lesson, lessonUID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Lesson not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	var module entity.Module
	if err := database.DB.First(&module, lesson.ModuleUid).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Module not found", "data": nil, "error": err.Error()})
		return
	}

	allowed, err := canManageCourseByRole(userData, module.CourseUid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
		return
	}
	if !allowed {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: Admin or assigned mentor only", "data": nil, "error": nil})
		return
	}

	if err := database.DB.Transaction(func(tx *gorm.DB) error {
		return deleteLessonsWithCascadeTx(tx, []uuid.UUID{lesson.Uid})
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to delete lesson",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}
	cache.InvalidateNamespaces(cache.NamespaceLessonDetail, cache.NamespaceModuleList, cache.NamespaceCourseDetail, cache.NamespaceAssignmentConfig)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Lesson deleted successfully",
		"data":    nil,
		"error":   nil,
	})
}

var errYouTubeLiveVideo = errors.New("youtube live video is not allowed")

func resolveCreateLessonContentType(rawType string, videoURL string) (entity.LessonContentType, error) {
	normalized := strings.ToLower(strings.TrimSpace(rawType))
	if normalized == "" {
		if strings.TrimSpace(videoURL) != "" {
			return entity.LessonContentTypeVideo, nil
		}
		return entity.LessonContentTypeText, nil
	}

	contentType := entity.LessonContentType(normalized)
	if contentType != entity.LessonContentTypeText && contentType != entity.LessonContentTypeVideo {
		return "", errors.New("content_type must be one of: text, video")
	}
	return contentType, nil
}

func resolveUpdateLessonContentType(current entity.LessonContentType, rawType string, videoURL string) (entity.LessonContentType, error) {
	if strings.TrimSpace(rawType) == "" {
		if current == "" {
			return resolveCreateLessonContentType("", videoURL)
		}
		return current, nil
	}

	return resolveCreateLessonContentType(rawType, videoURL)
}

// ValidateYouTubeVideoFunc memvalidasi URL YouTube untuk dialog sisip video
// dan tipe konten lesson video. Menolak URL live/upcoming.
func ValidateYouTubeVideoFunc(c *gin.Context) {
	var req struct {
		URL string `json:"url" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "URL video wajib diisi",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	videoID := utils.YouTubeVideoID(req.URL)
	if videoID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Tautan video harus URL YouTube yang valid",
			"data":    nil,
			"error":   "invalid_youtube_url",
		})
		return
	}

	if utils.IsYouTubeLiveURL(req.URL) {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Video live YouTube tidak didukung. Gunakan rekaman video biasa.",
			"data":    nil,
			"error":   "youtube_live_not_allowed",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "URL YouTube valid",
		"data":    gin.H{"video_id": videoID, "live": false},
		"error":   nil,
	})
}

func lessonPayloadErrorMessage(err error) string {
	if errors.Is(err, errYouTubeLiveVideo) {
		return "Video live YouTube tidak didukung. Gunakan rekaman video biasa."
	}
	return "Invalid lesson payload"
}

func validateLessonPayload(contentType entity.LessonContentType, content json.RawMessage, videoURL string) error {
	trimmedVideoURL := strings.TrimSpace(videoURL)
	switch contentType {
	case entity.LessonContentTypeText:
		if len(content) == 0 {
			return errors.New("content is required for text lessons")
		}
		if trimmedVideoURL != "" {
			return errors.New("video_url must be empty for text lessons")
		}
		for _, embeddedURL := range utils.ExtractYouTubeURLs(string(content)) {
			if utils.IsYouTubeLiveURL(embeddedURL) {
				return errYouTubeLiveVideo
			}
		}
	case entity.LessonContentTypeVideo:
		if trimmedVideoURL == "" {
			return errors.New("video_url is required for video lessons")
		}
		if utils.YouTubeVideoID(trimmedVideoURL) == "" {
			return errors.New("video_url must be a valid YouTube URL")
		}
		if utils.IsYouTubeLiveURL(trimmedVideoURL) {
			return errYouTubeLiveVideo
		}
		for _, embeddedURL := range utils.ExtractYouTubeURLs(string(content)) {
			if utils.IsYouTubeLiveURL(embeddedURL) {
				return errYouTubeLiveVideo
			}
		}
	default:
		return errors.New("invalid content_type")
	}
	return nil
}
