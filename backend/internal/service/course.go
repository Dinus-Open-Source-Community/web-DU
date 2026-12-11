package service

import (
	"backend/internal/cache"
	"backend/internal/database"
	"backend/internal/handler/middleware"
	"backend/internal/model/entity"
	"backend/internal/utils"
	"bytes"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

func parseFormBool(v string) bool {
	v = strings.TrimSpace(strings.ToLower(v))
	return v == "true" || v == "1"
}

func deleteCourseCoverObject(fileURL string) {
	if strings.TrimSpace(fileURL) == "" {
		return
	}
	bucket, objectKey, err := utils.BucketAndObjectFromPublicURL(fileURL)
	if err != nil || objectKey == "" || bucket != utils.GetBucketCourses() {
		return
	}
	_ = utils.DeleteFile(bucket, objectKey)
}

func parseWhatYouLearn(c *gin.Context) (json.RawMessage, error) {
	if list := c.PostFormArray("what_you_learn[]"); len(list) > 0 {
		for i := range list {
			list[i] = strings.TrimSpace(list[i])
		}
		return json.Marshal(list)
	}

	if list := c.PostFormArray("what_you_learn"); len(list) > 1 {
		for i := range list {
			list[i] = strings.TrimSpace(list[i])
		}
		return json.Marshal(list)
	}

	raw := strings.TrimSpace(c.PostForm("what_you_learn"))
	if raw == "" {
		return json.Marshal([]string{})
	}

	var arr []string
	if err := json.Unmarshal([]byte(raw), &arr); err != nil {
		return nil, err
	}

	for i := range arr {
		arr[i] = strings.TrimSpace(arr[i])
	}

	return json.Marshal(arr)
}

// @Summary      Create new course (Super Admin / Admin)
// @Description  Create a new course with cover, title, subtitle/header, dynamic category, dynamic class type, level, and learning points. Requires Super Admin or Admin.
// @Tags         Course
// @Accept       multipart/form-data
// @Produce      json
// @Security     BearerAuth
// @Param        cover            formData  file    false  "Course cover image (JPG, PNG recommended). Fallback key: thumbnail"
// @Param        title            formData  string  true   "Course title"
// @Param        subtitle         formData  string  false  "Course subtitle/header"
// @Param        header           formData  string  false  "Alias for subtitle"
// @Param        category_uid     formData  string  true   "Dynamic category uid"
// @Param        course_type_uid  formData  string  true   "Dynamic course type uid"
// @Param        level            formData  string  true   "Course level: PEMULA | MENENGAH | LANJUTAN"
// @Param        what_you_learn   formData  string  true   "JSON array of strings, e.g. [\"Gtw 1\", \"Gtw 2\"]"
// @Param        description      formData  string  true   "Course description"
// @Param        slot             formData  int     false  "Course slot capacity (0 = unlimited)"
// @Param        is_published     formData  boolean false  "Whether course is published (default: false)"
// @Success      201  {object}  map[string]any  "Course created successfully"
// @Failure      400  {object}  map[string]any  "Invalid request payload"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied: Super Admin or Admin only"
// @Failure      404  {object}  map[string]any  "User not found"
// @Failure      500  {object}  map[string]any  "Failed to create course"
// @Router       /courses [post]
func PostAdminCourseFunc(c *gin.Context) {
	userID, _ := c.Get(middleware.UIDCK)

	var userData entity.User
	if err := database.DB.First(&userData, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "User not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if !hasAdminAccess(userData.Role) {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Create course access denied: Super Admin or Admin only",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	title := strings.TrimSpace(c.PostForm("title"))
	if title == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "title is required",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	description := strings.TrimSpace(c.PostForm("description"))
	if description == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "description is required",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	subtitle := strings.TrimSpace(c.PostForm("subtitle"))
	if subtitle == "" {
		subtitle = strings.TrimSpace(c.PostForm("header"))
	}

	learningPointsRaw, err := parseWhatYouLearn(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "what_you_learn must be a valid JSON array of strings",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	categoryUIDStr := strings.TrimSpace(c.PostForm("category_uid"))
	categoryUID, ok := resolveUIDValue(c, "course_categories", categoryUIDStr, "category")
	if !ok {
		return
	}

	var category entity.CourseCategory
	if err := database.DB.First(&category, categoryUID).Error; err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "category_uid not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	classTypeUIDStr := strings.TrimSpace(c.PostForm("course_type_uid"))
	if classTypeUIDStr == "" {
		classTypeUIDStr = strings.TrimSpace(c.PostForm("class_type_uid"))
	}
	classTypeUID, ok := resolveUIDValue(c, "class_types", classTypeUIDStr, "course type")
	if !ok {
		return
	}

	var classType entity.ClassType
	if err := database.DB.First(&classType, classTypeUID).Error; err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "course_type_uid not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	levelInput := strings.ToUpper(strings.TrimSpace(c.PostForm("level")))
	var level entity.CourseLevel
	switch entity.CourseLevel(levelInput) {
	case entity.CourseLevelPemula, entity.CourseLevelMenengah, entity.CourseLevelLanjutan:
		level = entity.CourseLevel(levelInput)
	default:
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "level must be one of: PEMULA, MENENGAH, LANJUTAN (beginner, intermediate, advanced)",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	slotStr := c.PostForm("slot")
	slotInt := 0
	if slotStr != "" {
		if s, err := strconv.Atoi(slotStr); err == nil && s >= 0 {
			slotInt = s
		} else {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "slot must be a valid non-negative integer",
				"data":    nil,
				"error":   nil,
			})
			return
		}
	}

	var coverURL string
	file, err := c.FormFile("cover")
	if err != nil || file == nil {
		file, err = c.FormFile("thumbnail")
	}
	if err == nil && file != nil {
		// Upload to MinIO setelah validasi + re-encode agar bukan file arbitrer.
		bucket := utils.GetBucketCourses()
		data, ext, contentType, validationErr := utils.ValidateAndReencodeCourseCover(file)
		if validationErr != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Cover kursus tidak valid. Gunakan JPG, PNG, atau WebP maksimal 5MB.",
				"data":    nil,
				"error":   validationErr.Error(),
			})
			return
		}
		url, err := utils.UploadFileFromReader(bytes.NewReader(data), int64(len(data)), bucket, "cover"+ext, contentType)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Failed to upload thumbnail file",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
		coverURL = url
	}

	titleEnc, err := utils.Encrypt(title)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to encrypt title", "data": nil, "error": err.Error()})
		return
	}
	subtitleEnc, err := utils.Encrypt(subtitle)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to encrypt subtitle", "data": nil, "error": err.Error()})
		return
	}
	descriptionEnc, err := utils.Encrypt(description)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to encrypt description", "data": nil, "error": err.Error()})
		return
	}

	creatorUID := userID.(uuid.UUID)
	course := entity.Course{
		CreatedByUid: &creatorUID,
		Title:        titleEnc,
		Subtitle:     subtitleEnc,
		CategoryUid:  &categoryUID,
		ClassTypeUid: &classTypeUID,
		Level:        level,
		Status:       entity.CourseStatusDraft,
		Description:  descriptionEnc,
		CoverURL:     coverURL,
		ThumbnailURL: coverURL,
		WhatYouLearn: learningPointsRaw,
		Slot:         slotInt,
		IsPublished:  parseFormBool(c.PostForm("is_published")),
	}

	if err := database.DB.Create(&course).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to create course",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}
	cache.InvalidateCourse(course.Uid.String())

	if err := database.DB.Preload("Category").Preload("ClassType").Preload("Mentor").Preload("Mentors").Preload("CreatedBy").First(&course, course.Uid).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to retrieve created course",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"success": true,
		"message": "Course created successfully",
		"data":    courseResponse(course),
		"error":   nil,
	})
}

func multipartFormHas(c *gin.Context, key string) bool {
	// GetPostForm memicu parsing multipart; membaca c.Request.MultipartForm
	// langsung sebelum parsing selalu kosong sehingga semua field terlewat.
	_, ok := c.GetPostForm(key)
	return ok
}

// @Summary      Update course (Super Admin / Admin)
// @Description  Update an existing course metadata (cover, title, subtitle, category, class type, level, learning points). Only sent fields are updated. Requires Super Admin or Admin.
// @Tags         Course
// @Accept       multipart/form-data
// @Produce      json
// @Security     BearerAuth
// @Param        id               path      string  true   "Course UID"
// @Param        cover            formData  file    false  "Course cover image (JPG, PNG recommended). Fallback key: thumbnail"
// @Param        title            formData  string  false  "Course title"
// @Param        subtitle         formData  string  false  "Course subtitle/header"
// @Param        header           formData  string  false  "Alias for subtitle"
// @Param        category_uid     formData  string  false  "Dynamic category uid"
// @Param        course_type_uid  formData  string  false  "Dynamic course type uid"
// @Param        level            formData  string  false  "Course level: PEMULA | MENENGAH | LANJUTAN"
// @Param        what_you_learn   formData  string  false  "JSON array of strings, e.g. [\"Gtw 1\", \"Gtw 2\"]"
// @Param        description      formData  string  false  "Course description"
// @Param        slot             formData  int     false  "Course slot capacity (0 = unlimited)"
// @Success      200  {object}  map[string]any  "Course updated successfully"
// @Failure      400  {object}  map[string]any  "Invalid request payload"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied: Super Admin or Admin only"
// @Failure      404  {object}  map[string]any  "Course or user not found"
// @Failure      500  {object}  map[string]any  "Failed to update course"
// @Router       /courses/{id} [put]
func UpdateAdminCourseFunc(c *gin.Context) {
	userID, _ := c.Get(middleware.UIDCK)

	var userData entity.User
	if err := database.DB.First(&userData, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "User not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if !hasAdminAccess(userData.Role) {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Update course access denied: Super Admin or Admin only",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	courseID, ok := resolveUIDParam(c, "courses", "id", "course")
	if !ok {
		return
	}

	var course entity.Course
	if err := database.DB.First(&course, courseID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Course not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if multipartFormHas(c, "title") {
		title := strings.TrimSpace(c.PostForm("title"))
		if title == "" {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "title cannot be empty",
				"data":    nil,
				"error":   nil,
			})
			return
		}
		course.Title = title
	}

	if multipartFormHas(c, "subtitle") || multipartFormHas(c, "header") {
		subtitle := strings.TrimSpace(c.PostForm("subtitle"))
		if subtitle == "" {
			subtitle = strings.TrimSpace(c.PostForm("header"))
		}
		course.Subtitle = subtitle
	}

	if multipartFormHas(c, "description") {
		description := strings.TrimSpace(c.PostForm("description"))
		if description == "" {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "description cannot be empty",
				"data":    nil,
				"error":   nil,
			})
			return
		}
		course.Description = description
	}

	if multipartFormHas(c, "what_you_learn") || len(c.PostFormArray("what_you_learn[]")) > 0 || len(c.PostFormArray("what_you_learn")) > 0 {
		learningPointsRaw, err := parseWhatYouLearn(c)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "what_you_learn must be a valid JSON array of strings",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
		course.WhatYouLearn = learningPointsRaw
	}

	if multipartFormHas(c, "category_uid") {
		categoryUIDStr := strings.TrimSpace(c.PostForm("category_uid"))
		categoryUID, ok := resolveUIDValue(c, "course_categories", categoryUIDStr, "category")
		if !ok {
			return
		}

		var category entity.CourseCategory
		if err := database.DB.First(&category, categoryUID).Error; err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "category_uid not found",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
		course.CategoryUid = &categoryUID
	}

	if multipartFormHas(c, "course_type_uid") || multipartFormHas(c, "class_type_uid") {
		classTypeUIDStr := strings.TrimSpace(c.PostForm("course_type_uid"))
		if classTypeUIDStr == "" {
			classTypeUIDStr = strings.TrimSpace(c.PostForm("class_type_uid"))
		}
		classTypeUID, ok := resolveUIDValue(c, "class_types", classTypeUIDStr, "course type")
		if !ok {
			return
		}

		var classType entity.ClassType
		if err := database.DB.First(&classType, classTypeUID).Error; err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "course_type_uid not found",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
		course.ClassTypeUid = &classTypeUID
	}

	if multipartFormHas(c, "level") {
		levelInput := strings.ToUpper(strings.TrimSpace(c.PostForm("level")))
		switch entity.CourseLevel(levelInput) {
		case entity.CourseLevelPemula, entity.CourseLevelMenengah, entity.CourseLevelLanjutan:
			course.Level = entity.CourseLevel(levelInput)
		default:
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "level must be one of: PEMULA, MENENGAH, LANJUTAN (beginner, intermediate, advanced)",
				"data":    nil,
				"error":   nil,
			})
			return
		}
	}

	if multipartFormHas(c, "slot") {
		slotStr := c.PostForm("slot")
		if slotStr == "" {
			course.Slot = 0
		} else {
			slotInt, err := strconv.Atoi(slotStr)
			if err != nil || slotInt < 0 {
				c.JSON(http.StatusBadRequest, gin.H{
					"success": false,
					"message": "slot must be a valid non-negative integer",
					"data":    nil,
					"error":   nil,
				})
				return
			}
			course.Slot = slotInt
		}
	}

	oldCoverURL := course.CoverURL
	file, err := c.FormFile("cover")
	if err != nil || file == nil {
		file, err = c.FormFile("thumbnail")
	}
	if err == nil && file != nil {
		bucket := utils.GetBucketCourses()
		data, ext, contentType, validationErr := utils.ValidateAndReencodeCourseCover(file)
		if validationErr != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Cover kursus tidak valid. Gunakan JPG, PNG, atau WebP maksimal 5MB.",
				"data":    nil,
				"error":   validationErr.Error(),
			})
			return
		}
		url, err := utils.UploadFileFromReader(bytes.NewReader(data), int64(len(data)), bucket, "cover"+ext, contentType)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Failed to upload thumbnail file",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
		course.CoverURL = url
		course.ThumbnailURL = url
	}

	if err := database.DB.Save(&course).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to update course",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}
	if oldCoverURL != "" && oldCoverURL != course.CoverURL {
		deleteCourseCoverObject(oldCoverURL)
	}
	cache.InvalidateCourse(course.Uid.String())

	if err := database.DB.Preload("Category").Preload("ClassType").Preload("Mentor").Preload("Mentors").Preload("CreatedBy").First(&course, course.Uid).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to retrieve updated course",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Course updated successfully",
		"data":    courseResponse(course),
		"error":   nil,
	})
}

// @Summary      Delete course (Super Admin / Admin)
// @Description  Soft-delete a course by setting status to TIDAK ACTIVE and unpublishing it. Requires Super Admin or Admin.
// @Tags         Course
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      string  true  "Course UID"
// @Success      200  {object}  map[string]any  "Course deleted successfully"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied: Super Admin or Admin only"
// @Failure      404  {object}  map[string]any  "Course or user not found"
// @Failure      500  {object}  map[string]any  "Failed to delete course"
// @Router       /courses/{id} [delete]
func DeleteAdminCourseFunc(c *gin.Context) {
	userID, _ := c.Get(middleware.UIDCK)

	var userData entity.User
	if err := database.DB.First(&userData, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "User not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if !hasAdminAccess(userData.Role) {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Delete course access denied: Super Admin or Admin only",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	courseID, ok := resolveUIDParam(c, "courses", "id", "course")
	if !ok {
		return
	}

	var course entity.Course
	if err := database.DB.First(&course, courseID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Course not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	course.Status = entity.CourseStatusTidakActive
	course.IsPublished = false

	if err := database.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&course).Error; err != nil {
			return err
		}
		return database.ResetCourseProgress(tx, course.Uid)
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to delete course",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}
	cache.InvalidateCourse(course.Uid.String())

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Course deleted successfully",
		"data": gin.H{
			"uid":    course.Uid,
			"status": course.Status,
		},
		"error": nil,
	})
}

// GetAllCoursesFunc returns a paginated list of courses with optional filters.
//
// Query parameters (all optional):
// - page (int, default 1)
// - per_page (int, default 10, max 100)
// - mentor_id (int)       -> filter by mentor_id
// - title (string)        -> search by title (case-insensitive)
//
// @Summary      Get all courses with pagination and filters (Public)
// @Description  Retrieve paginated list of ACTIVE courses with optional filters (mentor_id, title)
// @Tags         Course
// @Accept       json
// @Produce      json
// @Param        page        query  int     false  "Page number (default: 1)"
// @Param        per_page    query  int     false  "Items per page (default: 10, max: 100)"
// @Param        mentor_id   query  string  false  "Filter by mentor UID"
// @Param        title       query  string  false  "Search by title (case-insensitive)"
// @Success      200  {object}  map[string]any  "Courses retrieved successfully"
// @Failure      500  {object}  map[string]any  "Failed to retrieve courses"
// @Router       /courses [get]
func applyCourseListFilters(db *gorm.DB, c *gin.Context) *gorm.DB {
	categoryIDStr := c.Query("course_category_id")
	if categoryIDStr == "" {
		categoryIDStr = c.Query("category_uid")
	}
	if categoryIDStr != "" {
		if categoryUID, err := database.ResolveUID("course_categories", categoryIDStr); err == nil {
			db = db.Where("category_uid = ?", categoryUID)
		}
	}

	classTypeIDStr := c.Query("course_type_id")
	if classTypeIDStr == "" {
		classTypeIDStr = c.Query("class_type_id")
	}
	if classTypeIDStr != "" {
		if classTypeUID, err := database.ResolveUID("class_types", classTypeIDStr); err == nil {
			db = db.Where("class_type_uid = ?", classTypeUID)
		}
	}

	if statusFilter := strings.TrimSpace(c.Query("status")); statusFilter != "" {
		db = db.Where("status = ?", statusFilter)
	}

	if levelFilter := strings.ToUpper(strings.TrimSpace(c.Query("level"))); levelFilter != "" {
		db = db.Where("level = ?", levelFilter)
	}

	return db
}

func courseListOrderClause(c *gin.Context) string {
	sortBy := strings.ToLower(strings.TrimSpace(c.Query("sort_by")))
	order := strings.ToLower(strings.TrimSpace(c.DefaultQuery("sort_order", "desc")))
	if order != "asc" && order != "desc" {
		order = "desc"
	}

	switch sortBy {
	case "created_at", "":
		return "created_at " + order
	default:
		return "created_at desc"
	}
}

func GetAllCoursesFunc(c *gin.Context) {
	// Parse query params
	pageStr := c.DefaultQuery("page", "1")
	perPageStr := c.DefaultQuery("per_page", "10")
	mentorIDStr := c.Query("mentor_id")
	titleFilter := c.Query("title")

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

	// Build query with filters
	db := database.DB.Model(&entity.Course{}).Where("status = ?", entity.CourseStatusActive)
	db = applyCourseListFilters(db, c)

	// Filter by mentor_uid (UUID atau 8-char prefix) across legacy primary mentor and new course_mentors assignments.
	if mentorIDStr != "" {
		if mentorUid, err := database.ResolveUID("users", mentorIDStr); err == nil {
			db = db.Where(
				"mentor_uid = ? OR EXISTS (SELECT 1 FROM course_mentors cm WHERE cm.course_uid = courses.uid AND cm.mentor_uid = ?)",
				mentorUid,
				mentorUid,
			)
		}
	}

	// Karena title disimpan dalam bentuk terenkripsi, filter berbasis title harus
	// dilakukan secara in-memory setelah dekripsi (sama seperti pola search user
	// pada GetAllUsersService) agar fungsionalitas pencarian tetap berjalan.
	if strings.TrimSpace(titleFilter) != "" {
		var allCourses []entity.Course
		if err := db.Preload("Mentor").Preload("Mentors").Preload("CreatedBy").Order(courseListOrderClause(c)).Find(&allCourses).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Failed to retrieve courses for search",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}

		needle := strings.ToLower(strings.TrimSpace(titleFilter))
		filtered := make([]entity.Course, 0, len(allCourses))
		for _, course := range allCourses {
			if strings.Contains(strings.ToLower(course.Title), needle) {
				filtered = append(filtered, course)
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
		reviewSummaries := fetchCourseReviewSummaries(courseUIDsFromCourses(paginated))

		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "Courses retrieved successfully",
			"data": gin.H{
				"courses": courseListResponse(paginated, reviewSummaries),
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
			"message": "Failed to count courses",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// Apply pagination
	offset := (page - 1) * perPage
	var courses []entity.Course
	if err := db.Preload("Mentor").Preload("Mentors").Preload("CreatedBy").Order(courseListOrderClause(c)).Limit(perPage).Offset(offset).Find(&courses).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to retrieve courses",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	totalPages := int((total + int64(perPage) - 1) / int64(perPage))
	reviewSummaries := fetchCourseReviewSummaries(courseUIDsFromCourses(courses))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Courses retrieved successfully",
		"data": gin.H{
			"courses": courseListResponse(courses, reviewSummaries),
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

// @Summary      Get course by ID (Public)
// @Description  Retrieve complete information of a specific course including all modules
// @Tags         Course
// @Accept       json
// @Produce      json
// @Param        id   path      string  true  "Course UID"
// @Success      200  {object}  map[string]any  "Course retrieved successfully"
// @Failure      404  {object}  map[string]any  "Course not found"
// @Failure      500  {object}  map[string]any  "Internal server error"
// @Router       /courses/{id} [get]
func GetCourseByIDFunc(c *gin.Context) {
	courseID, ok := resolveUIDParam(c, "courses", "id", "course")
	if !ok {
		return
	}

	var course entity.Course
	if err := database.DB.Where("status = ?", entity.CourseStatusActive).Preload("Modules", func(db *gorm.DB) *gorm.DB {
		return db.Order("order_index ASC")
	}).Preload("Category").Preload("ClassType").Preload("Mentor").Preload("Mentors").Preload("CreatedBy").Preload("CourseMentors").First(&course, courseID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Course not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	reviews, err := fetchCourseReviewsByCourseUID(course.Uid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to retrieve course reviews",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	var enrolledCount int64
	if err := database.DB.Table("enrollments e").
		Joins("JOIN users u ON u.uid = e.user_uid").
		Where("e.course_uid = ? AND u.role = ?", course.Uid, entity.StudentRole).
		Count(&enrolledCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to count course enrollments",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Course retrieved successfully",
		"data":    courseDetailResponse(course, reviews, int(enrolledCount)),
		"error":   nil,
	})
}

// @Summary      Activate course status (Super Admin / Admin)
// @Description  Set course status to ACTIVE. Requires Super Admin or Admin.
// @Tags         Course
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id   path      string  true  "Course UID"
// @Success      200  {object}  map[string]any  "Course status updated successfully"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied: Super Admin or Admin only"
// @Failure      404  {object}  map[string]any  "Course or user not found"
// @Failure      500  {object}  map[string]any  "Failed to update course status"
// @Router       /courses/{id}/status [patch]
func ActivateCourseStatusFunc(c *gin.Context) {
	userID, _ := c.Get(middleware.UIDCK)

	var userData entity.User
	if err := database.DB.First(&userData, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "User not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if !hasAdminAccess(userData.Role) {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Update course status access denied: Super Admin or Admin only",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	courseID, ok := resolveUIDParam(c, "courses", "id", "course")
	if !ok {
		return
	}

	var course entity.Course
	if err := database.DB.First(&course, courseID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Course not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	wasActive := course.Status == entity.CourseStatusActive
	course.Status = entity.CourseStatusActive
	course.IsPublished = true
	if err := database.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&course).Error; err != nil {
			return err
		}
		if wasActive {
			return nil
		}
		return database.ResetCourseProgress(tx, course.Uid)
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to update course status",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}
	cache.InvalidateCourse(course.Uid.String())

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Course status updated successfully",
		"data":    course,
		"error":   nil,
	})
}

func ArchiveAdminCourseFunc(c *gin.Context) {
	if _, ok := requireAdmin(c); !ok {
		return
	}
	id, ok := resolveUIDParam(c, "courses", "id", "course")
	if !ok {
		return
	}
	var course entity.Course
	if err := database.DB.First(&course, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Course not found", "data": nil, "error": err.Error()})
		return
	}
	course.Status = entity.CourseStatusTidakActive
	course.IsPublished = false
	if err := database.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(&course).Error; err != nil {
			return err
		}
		return database.ResetCourseProgress(tx, course.Uid)
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to archive course", "data": nil, "error": err.Error()})
		return
	}
	cache.InvalidateCourse(course.Uid.String())
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Course archived successfully", "data": course, "error": nil})
}

// @Summary      Join a course (Student Only)
// @Description  Allow authenticated students to enroll in a course. Creates an enrollment record. Course must be in ACTIVE status.
// @Tags         Course
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id   path  string  true  "Course UID to enroll in"
// @Success      201  {object}  map[string]any  "Successfully enrolled in course"
// @Failure      400  {object}  map[string]any  "Already enrolled in this course"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied: Students only or course not available"
// @Failure      404  {object}  map[string]any  "Course or user not found"
// @Failure      500  {object}  map[string]any  "Failed to join course"
// @Router       /courses/{id}/join [post]
func JoinCourseFunc(c *gin.Context) {
	c.JSON(http.StatusForbidden, gin.H{
		"success": false,
		"message": "Gunakan kode redeem untuk masuk ke kursus.",
		"data":    nil,
		"error":   "Redeem code required",
	})
}

type CourseStudentSafeItem struct {
	EnrollmentUid    uuid.UUID               `json:"enrollment_uid"`
	StudentUid       uuid.UUID               `json:"student_uid"`
	StudentName      string                  `json:"student_name"`
	StudentEmail     string                  `json:"-"`
	StudentAvatarURL string                  `json:"student_avatar_url,omitempty"`
	EnrolledAt       time.Time               `json:"enrolled_at"`
	Progress         float64                 `json:"progress"` // fraksi 0.0–1.0
	Status           entity.EnrollmentStatus `json:"status"`
	LastActiveAt     *time.Time              `json:"last_active_at,omitempty"`
}

// buildEnrollmentProgressMap menghitung progress (0.0–1.0) per enrollment dari
// lesson_readings dan tugas yang sudah dibuka atau dikumpulkan. Tugas yang
// belum dibuka tetap masuk penyebut, tetapi tidak menambah pembilang.
func buildEnrollmentProgressMap(enrollments []entity.Enrollment) map[uuid.UUID]float64 {
	result := make(map[uuid.UUID]float64, len(enrollments))
	if len(enrollments) == 0 {
		return result
	}

	enrollmentUIDs := make([]uuid.UUID, 0, len(enrollments))
	courseUIDs := make([]uuid.UUID, 0, len(enrollments))
	seenCourse := make(map[uuid.UUID]struct{}, len(enrollments))

	for _, en := range enrollments {
		enrollmentUIDs = append(enrollmentUIDs, en.Uid)
		if _, ok := seenCourse[en.CourseUid]; !ok {
			seenCourse[en.CourseUid] = struct{}{}
			courseUIDs = append(courseUIDs, en.CourseUid)
		}
	}

	type lessonCountRow struct {
		CourseUID    uuid.UUID `gorm:"column:course_uid"`
		TotalLessons int64     `gorm:"column:total_lessons"`
	}
	var lessonCountRows []lessonCountRow
	if len(courseUIDs) > 0 {
		database.DB.Table("lessons l").
			Select("m.course_uid AS course_uid, COUNT(l.uid) AS total_lessons").
			Joins("JOIN modules m ON m.uid = l.module_uid").
			Where("m.course_uid IN ? AND l.status = ?", courseUIDs, entity.LessonStatusTerbit).
			Group("m.course_uid").
			Scan(&lessonCountRows)
	}
	totalLessonByCourse := make(map[uuid.UUID]int64, len(lessonCountRows))
	for _, row := range lessonCountRows {
		totalLessonByCourse[row.CourseUID] = row.TotalLessons
	}

	type assignmentCountRow struct {
		CourseUID        uuid.UUID `gorm:"column:course_uid"`
		TotalAssignments int64     `gorm:"column:total_assignments"`
	}
	var assignmentCountRows []assignmentCountRow
	if len(courseUIDs) > 0 {
		database.DB.Table("lesson_assignments la").
			Select("m.course_uid AS course_uid, COUNT(la.uid) AS total_assignments").
			Joins("JOIN lessons l ON l.uid = la.lesson_uid").
			Joins("JOIN modules m ON m.uid = l.module_uid").
			Where("m.course_uid IN ? AND la.status = ? AND l.status = ?", courseUIDs, entity.LessonAssignmentStatusTerbit, entity.LessonStatusTerbit).
			Group("m.course_uid").
			Scan(&assignmentCountRows)
	}
	totalAssignmentByCourse := make(map[uuid.UUID]int64, len(assignmentCountRows))
	for _, row := range assignmentCountRows {
		totalAssignmentByCourse[row.CourseUID] = row.TotalAssignments
	}

	readCountMap := fetchEnrollmentLessonReadCount(enrollmentUIDs)
	completedAssignmentMap := fetchEnrollmentCompletedAssignmentCount(enrollments)
	for _, en := range enrollments {
		totalLessons := totalLessonByCourse[en.CourseUid]
		totalAssignments := totalAssignmentByCourse[en.CourseUid]
		readLessons := readCountMap[en.Uid]
		completedAssignments := completedAssignmentMap[en.Uid]

		// Progress bertambah dari materi yang dibaca dan tugas yang menu-nya
		// sudah dibuka atau sudah dikumpulkan.
		totalItems := totalLessons + totalAssignments
		completedItems := readLessons + completedAssignments

		if totalItems > 0 {
			prog := float64(completedItems) / float64(totalItems)
			if prog > 1.0 {
				prog = 1.0
			}
			result[en.Uid] = prog
		} else {
			result[en.Uid] = 0.0
		}
	}
	return result
}

func applyCalculatedEnrollmentProgress(enrollments []entity.Enrollment) {
	progressMap := buildEnrollmentProgressMap(enrollments)
	for i := range enrollments {
		enrollments[i].Progress = progressMap[enrollments[i].Uid]
	}
}

func applyCalculatedEnrollmentProgressToReadings(readings []entity.LessonReading, enrollments []entity.Enrollment) {
	progressMap := buildEnrollmentProgressMap(enrollments)
	for i := range readings {
		if readings[i].Enrollment != nil {
			readings[i].Enrollment.Progress = progressMap[readings[i].EnrollmentUid]
		}
	}
}

func fetchEnrollmentLessonReadCount(enrollmentUIDs []uuid.UUID) map[uuid.UUID]int64 {
	result := make(map[uuid.UUID]int64, len(enrollmentUIDs))
	if len(enrollmentUIDs) == 0 {
		return result
	}

	type row struct {
		EnrollmentUID uuid.UUID `gorm:"column:enrollment_uid"`
		ReadCount     int64     `gorm:"column:read_count"`
	}
	var rows []row
	database.DB.Table("lesson_readings lr").
		Select("lr.enrollment_uid, COUNT(lr.uid) AS read_count").
		Joins("JOIN lessons l ON l.uid = lr.lesson_uid AND l.status = ?", entity.LessonStatusTerbit).
		Where("lr.enrollment_uid IN ?", enrollmentUIDs).
		Group("lr.enrollment_uid").
		Scan(&rows)

	for _, r := range rows {
		result[r.EnrollmentUID] = r.ReadCount
	}
	return result
}

func fetchEnrollmentCompletedAssignmentCount(enrollments []entity.Enrollment) map[uuid.UUID]int64 {
	result := make(map[uuid.UUID]int64, len(enrollments))
	if len(enrollments) == 0 {
		return result
	}

	userUIDs := make([]uuid.UUID, 0, len(enrollments))
	courseUIDs := make([]uuid.UUID, 0, len(enrollments))
	seenUser := make(map[uuid.UUID]struct{}, len(enrollments))
	seenCourse := make(map[uuid.UUID]struct{}, len(enrollments))
	for _, en := range enrollments {
		if _, ok := seenUser[en.UserUid]; !ok {
			seenUser[en.UserUid] = struct{}{}
			userUIDs = append(userUIDs, en.UserUid)
		}
		if _, ok := seenCourse[en.CourseUid]; !ok {
			seenCourse[en.CourseUid] = struct{}{}
			courseUIDs = append(courseUIDs, en.CourseUid)
		}
	}

	type key struct {
		UserUID   uuid.UUID
		CourseUID uuid.UUID
	}
	type assignmentRow struct {
		UserUID       uuid.UUID `gorm:"column:user_uid"`
		CourseUID     uuid.UUID `gorm:"column:course_uid"`
		AssignmentUID uuid.UUID `gorm:"column:assignment_uid"`
	}

	completed := make(map[key]map[uuid.UUID]struct{}, len(enrollments))
	addRows := func(rows []assignmentRow) {
		for _, r := range rows {
			k := key{UserUID: r.UserUID, CourseUID: r.CourseUID}
			if completed[k] == nil {
				completed[k] = make(map[uuid.UUID]struct{})
			}
			completed[k][r.AssignmentUID] = struct{}{}
		}
	}

	var submittedRows []assignmentRow
	database.DB.Table("lesson_assignment_submissions sub").
		Select("sub.user_uid AS user_uid, m.course_uid AS course_uid, la.uid AS assignment_uid").
		Joins("JOIN lesson_assignments la ON la.uid = sub.lesson_assignment_uid").
		Joins("JOIN lessons l ON l.uid = la.lesson_uid").
		Joins("JOIN modules m ON m.uid = l.module_uid").
		Where("sub.user_uid IN ? AND m.course_uid IN ? AND la.status = ? AND l.status = ?", userUIDs, courseUIDs, entity.LessonAssignmentStatusTerbit, entity.LessonStatusTerbit).
		Scan(&submittedRows)
	addRows(submittedRows)

	var viewedRows []assignmentRow
	database.DB.Table("lesson_assignment_views v").
		Select("v.user_uid AS user_uid, m.course_uid AS course_uid, v.lesson_assignment_uid AS assignment_uid").
		Joins("JOIN lesson_assignments la ON la.uid = v.lesson_assignment_uid").
		Joins("JOIN lessons l ON l.uid = la.lesson_uid").
		Joins("JOIN modules m ON m.uid = l.module_uid").
		Where("v.user_uid IN ? AND m.course_uid IN ? AND la.status = ? AND l.status = ?", userUIDs, courseUIDs, entity.LessonAssignmentStatusTerbit, entity.LessonStatusTerbit).
		Scan(&viewedRows)
	addRows(viewedRows)

	for _, en := range enrollments {
		result[en.Uid] = int64(len(completed[key{UserUID: en.UserUid, CourseUID: en.CourseUid}]))
	}
	return result
}

func fetchEnrollmentLastActive(courseUID uuid.UUID, enrollmentUIDs []uuid.UUID) map[uuid.UUID]*time.Time {
	result := make(map[uuid.UUID]*time.Time, len(enrollmentUIDs))
	if len(enrollmentUIDs) == 0 {
		return result
	}

	type row struct {
		EnrollmentUID uuid.UUID `gorm:"column:enrollment_uid"`
		LastActiveAt  time.Time `gorm:"column:last_active_at"`
	}
	var rows []row
	database.DB.Table("lesson_readings lr").
		Select("lr.enrollment_uid, MAX(lr.read_at) AS last_active_at").
		Joins("JOIN lessons l ON l.uid = lr.lesson_uid").
		Joins("JOIN modules m ON m.uid = l.module_uid").
		Where("m.course_uid = ?", courseUID).
		Where("lr.enrollment_uid IN ?", enrollmentUIDs).
		Group("lr.enrollment_uid").
		Scan(&rows)

	for _, r := range rows {
		t := r.LastActiveAt
		result[r.EnrollmentUID] = &t
	}
	return result
}

// @Summary      Get enrolled students in a course (Admin / assigned mentor)
// @Description  Retrieve enrolled students for admin and mentors assigned to the course.
// @Tags         Course
// @Accept       json
// @Produce      json
// @Param        id       path  string  true   "Course UID"
// @Param        page     query int  false  "Page number (default: 1)"
// @Param        per_page query int  false  "Items per page (default: 10, max: 100)"
// @Param        name     query string false "Search student by name"
// @Success      200  {object}  map[string]any  "Students retrieved successfully"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied"
// @Failure      404  {object}  map[string]any  "Course not found"
// @Failure      500  {object}  map[string]any  "Failed to retrieve students"
// @Router       /courses/{id}/students [get]
func GetCourseStudentsFunc(c *gin.Context) {
	user, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	courseID, ok := resolveUIDParam(c, "courses", "id", "course")
	if !ok {
		return
	}
	allowed, err := canViewCourseParticipants(user, courseID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to validate access", "data": nil, "error": err.Error()})
		return
	}
	if !allowed {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Access denied: Admin or assigned mentor only", "data": nil, "error": nil})
		return
	}

	// Verify course exists
	var course entity.Course
	if err := database.DB.Where("status = ?", entity.CourseStatusActive).First(&course, courseID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Course not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// Parse pagination params
	pageStr := c.DefaultQuery("page", "1")
	perPageStr := c.DefaultQuery("per_page", "10")
	searchFilter := strings.ToLower(strings.TrimSpace(c.Query("search")))
	if searchFilter == "" {
		// Kompatibilitas parameter lama: name hanya mencari nama.
		searchFilter = strings.ToLower(strings.TrimSpace(c.Query("name")))
	}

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

	// Nama dan email user tersimpan terenkripsi, jadi pencarian dilakukan
	// setelah dekripsi di memori; LIKE pada ciphertext tidak akan cocok.
	var allStudents []CourseStudentSafeItem
	if err := database.DB.Table("enrollments e").
		Select(`
			e.uid as enrollment_uid,
			e.user_uid as student_uid,
			u.name as student_name,
			u.email as student_email,
			u.avatar_url as student_avatar_url,
			e.enrolled_at,
			e.status
		`).
		Joins("JOIN users u ON u.uid = e.user_uid").
		Where("e.course_uid = ?", course.Uid).
		Where("u.role = ?", entity.StudentRole).
		Order("e.enrolled_at DESC").
		Scan(&allStudents).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to retrieve students",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	for i := range allStudents {
		if decryptedName, decErr := utils.Decrypt(allStudents[i].StudentName); decErr == nil {
			allStudents[i].StudentName = decryptedName
		}
		decryptedEmail, _ := utils.Decrypt(allStudents[i].StudentEmail)
		allStudents[i].StudentEmail = decryptedEmail
	}

	if searchFilter != "" {
		filtered := make([]CourseStudentSafeItem, 0, len(allStudents))
		for _, student := range allStudents {
			haystack := strings.ToLower(student.StudentName + " " + student.StudentEmail)
			if strings.Contains(haystack, searchFilter) {
				filtered = append(filtered, student)
			}
		}
		allStudents = filtered
	}

	total := int64(len(allStudents))
	offset := (page - 1) * perPage
	if offset > len(allStudents) {
		offset = len(allStudents)
	}
	end := offset + perPage
	if end > len(allStudents) {
		end = len(allStudents)
	}
	students := make([]CourseStudentSafeItem, end-offset)
	copy(students, allStudents[offset:end])

	enrollmentUIDs := make([]uuid.UUID, 0, len(students))
	for i := range students {
		enrollmentUIDs = append(enrollmentUIDs, students[i].EnrollmentUid)
	}

	lastActiveMap := fetchEnrollmentLastActive(course.Uid, enrollmentUIDs)
	enrollmentsForProgress := make([]entity.Enrollment, 0, len(students))
	for _, s := range students {
		enrollmentsForProgress = append(enrollmentsForProgress, entity.Enrollment{
			Uid:       s.EnrollmentUid,
			UserUid:   s.StudentUid,
			CourseUid: course.Uid,
		})
	}
	progressMap := buildEnrollmentProgressMap(enrollmentsForProgress)
	for i := range students {
		students[i].LastActiveAt = lastActiveMap[students[i].EnrollmentUid]
		students[i].Progress = progressMap[students[i].EnrollmentUid]
	}

	totalPages := int((total + int64(perPage) - 1) / int64(perPage))

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Students retrieved successfully",
		"data": gin.H{
			"enrollments": students,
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

// @Summary      Get course reading progress for authenticated user (Enrolled Student/Admin/Mentor)
// @Description  Returns how many lessons the authenticated user has read out of the total lessons
//
//	in the given course, expressed as a decimal between 0.0 and 1.0.
//	Formula: lessons_read / total_lessons.
//	Requires the user to be enrolled (active or completed) in the course, or to be an
//	admin / assigned mentor (they receive progress = 0.0 since they have no enrollment).
//
// @Tags         Course
// @Accept       json
// @Produce      json
// @Security     BearerAuth
// @Param        id  path  string  true  "Course UID"
// @Success      200  {object}  map[string]any  "Progress retrieved successfully"
// @Failure      400  {object}  map[string]any  "Invalid course uid"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      403  {object}  map[string]any  "Access denied: must be enrolled in this course"
// @Failure      404  {object}  map[string]any  "Course not found"
// @Failure      500  {object}  map[string]any  "Failed to retrieve progress"
// @Router       /courses/{id}/progress [get]
func GetCourseProgressFunc(c *gin.Context) {
	userData, ok := getAuthenticatedUser(c)
	if !ok {
		return
	}

	courseUID, ok := resolveUIDParam(c, "courses", "id", "course")
	if !ok {
		return
	}

	// Pastikan course ada
	var course entity.Course
	if err := database.DB.First(&course, courseUID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Course not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if userData.Role == entity.StudentRole && course.Status != entity.CourseStatusActive {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Course is not active yet",
			"data":    nil,
			"error":   "course must be ACTIVE before students can access it",
		})
		return
	}

	// --- Hitung total lesson di course ini ---
	isAdminOrMentor := hasAdminAccess(userData.Role) || userData.Role == entity.MentorRole
	lessonCountQuery := database.DB.Table("lessons l").
		Joins("JOIN modules m ON m.uid = l.module_uid").
		Where("m.course_uid = ?", courseUID)
	if !isAdminOrMentor {
		lessonCountQuery = lessonCountQuery.Where("l.status = ?", entity.LessonStatusTerbit)
	}
	var totalLessons int64
	if err := lessonCountQuery.Count(&totalLessons).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to count total lessons",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// --- Hitung total tugas terbit di course ini ---
	var totalAssignments int64
	if err := database.DB.Table("lesson_assignments la").
		Joins("JOIN lessons l ON l.uid = la.lesson_uid").
		Joins("JOIN modules m ON m.uid = l.module_uid").
		Where("m.course_uid = ? AND la.status = ? AND l.status = ?", courseUID, entity.LessonAssignmentStatusTerbit, entity.LessonStatusTerbit).
		Count(&totalAssignments).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to count total assignments",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// Admin & Mentor: boleh lihat, progress selalu 0 (tidak punya enrollment)
	if isAdminOrMentor {
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "Course progress retrieved successfully",
			"data": gin.H{
				"course_uid":            courseUID,
				"total_lessons":         totalLessons,
				"lessons_read":          0,
				"total_assignments":     totalAssignments,
				"assignments_submitted": 0,
				"progress":              0.0,
				"enrollment_uid":        nil,
				"enrollment_status":     nil,
			},
			"error": nil,
		})
		return
	}

	// Student: cari enrollment aktif/completed
	var enrollment entity.Enrollment
	err := database.DB.
		Where("user_uid = ? AND course_uid = ? AND status IN ?",
			userData.Uid,
			courseUID,
			[]entity.EnrollmentStatus{entity.EnrollmentActive, entity.EnrollmentCompleted},
		).
		First(&enrollment).Error
	if err != nil {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Access denied: you must be enrolled in this course",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	// --- Hitung lesson yang sudah dibaca user (via enrollment) ---
	var lessonsRead int64
	if err := database.DB.Model(&entity.LessonReading{}).
		Joins("JOIN lessons l ON l.uid = lesson_readings.lesson_uid AND l.status = ?", entity.LessonStatusTerbit).
		Where("lesson_readings.enrollment_uid = ?", enrollment.Uid).
		Count(&lessonsRead).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to count read lessons",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// --- Hitung tugas yang sudah disubmit user ---
	var assignmentsSubmitted int64
	if err := database.DB.Table("lesson_assignment_submissions sub").
		Joins("JOIN lesson_assignments la ON la.uid = sub.lesson_assignment_uid").
		Joins("JOIN lessons l ON l.uid = la.lesson_uid").
		Joins("JOIN modules m ON m.uid = l.module_uid").
		Where("m.course_uid = ? AND sub.user_uid = ? AND la.status = ? AND l.status = ?", courseUID, userData.Uid, entity.LessonAssignmentStatusTerbit, entity.LessonStatusTerbit).
		Count(&assignmentsSubmitted).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to count submitted assignments",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// Tugas dihitung selesai saat menu tugas dibuka atau saat dikumpulkan.
	completedAssignments := fetchEnrollmentCompletedAssignmentCount([]entity.Enrollment{enrollment})[enrollment.Uid]

	// Kalkulasi progress (0.0 – 1.0).
	totalItems := totalLessons + totalAssignments
	completedItems := lessonsRead + completedAssignments
	progress := 0.0
	if totalItems > 0 {
		progress = float64(completedItems) / float64(totalItems)
		if progress > 1.0 {
			progress = 1.0
		}
	}

	effectiveStatus := enrollment.Status
	if effectiveStatus == entity.EnrollmentCompleted && progress < 0.9999 {
		effectiveStatus = entity.EnrollmentActive
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Course progress retrieved successfully",
		"data": gin.H{
			"course_uid":            courseUID,
			"total_lessons":         totalLessons,
			"lessons_read":          lessonsRead,
			"total_assignments":     totalAssignments,
			"assignments_submitted": assignmentsSubmitted,
			"assignments_completed": completedAssignments,
			"progress":              progress,
			"enrollment_uid":        enrollment.Uid,
			"enrollment_status":     effectiveStatus,
		},
		"error": nil,
	})
}
