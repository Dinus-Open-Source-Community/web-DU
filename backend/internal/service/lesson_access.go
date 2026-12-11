package service

import (
	"backend/internal/database"
	"backend/internal/handler/middleware"
	"backend/internal/model/entity"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func getAuthenticatedUser(c *gin.Context) (entity.User, bool) {
	userIDRaw, exists := c.Get(middleware.UIDCK)
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{
			"success": false,
			"message": "Unauthorized",
			"data":    nil,
			"error":   "user id not found in token context",
		})
		return entity.User{}, false
	}

	userID, ok := userIDRaw.(uuid.UUID)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{
			"success": false,
			"message": "Unauthorized",
			"data":    nil,
			"error":   "invalid user id in token context",
		})
		return entity.User{}, false
	}

	var user entity.User
	if err := database.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "User not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return entity.User{}, false
	}

	return user, true
}

func canManageCourseByRole(user entity.User, courseUID uuid.UUID) (bool, error) {
	if hasAdminAccess(user.Role) {
		return true, nil
	}
	if user.Role != entity.MentorRole || user.Uid == uuid.Nil {
		return false, nil
	}
	return isMentorAssignedToCourse(user.Uid, courseUID)
}

func canReadCourseByRole(user entity.User, courseUID uuid.UUID) (bool, error) {
	if hasAdminAccess(user.Role) {
		return canManageCourseByRole(user, courseUID)
	}
	if user.Role == entity.MentorRole {
		allowed, err := canManageCourseByRole(user, courseUID)
		if err != nil || allowed {
			return allowed, err
		}
		// Mentor boleh membaca isi kursus ACTIVE lain untuk pratinjau,
		// tanpa hak kelola (aksi tulis tetap dicek terpisah).
		return courseIsActive(courseUID)
	}
	if user.Role != entity.StudentRole || user.Uid == uuid.Nil {
		return false, nil
	}
	var enrollmentCount int64
	err := database.DB.Model(&entity.Enrollment{}).
		Where("user_uid = ? AND course_uid = ? AND status IN ?", user.Uid, courseUID,
			[]entity.EnrollmentStatus{entity.EnrollmentActive, entity.EnrollmentCompleted}).
		Count(&enrollmentCount).Error
	if err != nil {
		return false, err
	}
	return enrollmentCount > 0, nil
}

func canReadCourseContent(user entity.User, courseUID uuid.UUID) (bool, error) {
	allowed, err := canReadCourseByRole(user, courseUID)
	if err != nil || !allowed || user.Role != entity.StudentRole {
		return allowed, err
	}
	return courseIsActive(courseUID)
}

func courseIsActive(courseUID uuid.UUID) (bool, error) {
	var course entity.Course
	if err := database.DB.Select("uid", "status").First(&course, courseUID).Error; err != nil {
		return false, err
	}
	return course.Status == entity.CourseStatusActive, nil
}

// visibleLessonStatuses lists the lesson statuses a role may enumerate. Students
// only get published lessons; staff keep every status for editing.
func visibleLessonStatuses(role entity.UserRole) []entity.LessonStatus {
	if isStaffRole(role) {
		return []entity.LessonStatus{
			entity.LessonStatusDraft,
			entity.LessonStatusTerbit,
			entity.LessonStatusDitutup,
		}
	}
	return []entity.LessonStatus{entity.LessonStatusTerbit}
}

// canReadLessonStatus reports whether the role may read a lesson with this status.
func canReadLessonStatus(role entity.UserRole, status entity.LessonStatus) bool {
	for _, allowed := range visibleLessonStatuses(role) {
		if allowed == status {
			return true
		}
	}
	return false
}

// ensureLessonPublishedForStudent hides non-published lessons from students.
// Staff pass through untouched.
func ensureLessonPublishedForStudent(c *gin.Context, user entity.User, lesson entity.Lesson) bool {
	if canReadLessonStatus(user.Role, lesson.Status) {
		return true
	}
	c.JSON(http.StatusNotFound, gin.H{
		"success": false,
		"message": "Lesson not found",
		"data":    gin.H{"status": lesson.Status},
		"error":   "lesson is not published yet",
	})
	return false
}

// ensureCourseActiveForStudent rejects student access to a course that is not
// published yet. Staff access is checked separately by canManageCourseByRole.
func ensureCourseActiveForStudent(c *gin.Context, courseUID uuid.UUID) bool {
	active, err := courseIsActive(courseUID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Course not found",
			"data":    nil,
			"error":   err.Error(),
		})
		return false
	}
	if !active {
		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": "Course is not active yet",
			"data":    nil,
			"error":   "course must be ACTIVE before students can access it",
		})
		return false
	}
	return true
}

// canSubmitLessonAssignmentAsEnrolledParticipant is true only when the course is
// ACTIVE and the user has an enrollment on it (active or completed). Mentors and
// admins are not allowed to submit via this check unless they are also enrolled
// as course participants.
func canSubmitLessonAssignmentAsEnrolledParticipant(userUID, courseUID uuid.UUID) (bool, error) {
	active, err := courseIsActive(courseUID)
	if err != nil {
		return false, err
	}
	if !active {
		return false, nil
	}

	var enrollmentCount int64
	err = database.DB.Model(&entity.Enrollment{}).
		Where("user_uid = ? AND course_uid = ? AND status IN ?",
			userUID,
			courseUID,
			[]entity.EnrollmentStatus{entity.EnrollmentActive, entity.EnrollmentCompleted},
		).
		Count(&enrollmentCount).Error
	if err != nil {
		return false, err
	}
	return enrollmentCount > 0, nil
}

// canViewCourseParticipants limits the participant roster to staff who manage the course.
func canViewCourseParticipants(user entity.User, courseUID uuid.UUID) (bool, error) {
	return canManageCourseByRole(user, courseUID)
}
