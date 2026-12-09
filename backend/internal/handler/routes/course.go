package routes

import (
	"backend/internal/cache"
	"backend/internal/handler/middleware"
	"backend/internal/handler/routes/setup"
	"backend/internal/service"

	"github.com/gin-gonic/gin"
)

func init() {
	setup.RegisterRoute(StartCourseRoutes)
}

func StartCourseRoutes(r *gin.Engine) {
	publicCourseGroup := r.Group("/courses")
	{
		publicCourseGroup.GET("/", cache.ResponseCache(cache.NamespaceCourseList, cache.PublicCoursesTTL), service.GetAllCoursesFunc)                                   // Public
		publicCourseGroup.GET("/:id", cache.ResponseCacheUID(cache.NamespaceCourseDetail, cache.CourseDetailTTL, "courses", "id"), service.GetCourseByIDFunc)           // Public
		publicCourseGroup.GET("/:id/mentor", cache.ResponseCacheUID("course:mentors", cache.CourseMentorsTTL, "courses", "id"), service.GetCourseMentorsByCourseIDFunc) // Public
	}

	authCourseGroup := r.Group("/courses")
	authCourseGroup.Use(middleware.AuthMiddleware())
	{
		authCourseGroup.GET("/:id/progress", service.GetCourseProgressFunc)                       // Enrolled students / Admin / Mentor
		authCourseGroup.GET("/:id/students", service.GetCourseStudentsFunc)                       // Admin / assigned mentor
		authCourseGroup.POST("/:id/join", service.JoinCourseFunc)                                 // Students only
		authCourseGroup.POST("/:id/review", service.CreateCourseReviewFunc)                       // Enrolled students only
		authCourseGroup.POST("/:id/review/:review_id/reply", service.CreateCourseReviewReplyFunc) // Mentor+ only
		authCourseGroup.POST("/:id/qna", service.CreateCourseQaThreadFunc)                        // Enrolled students only
		authCourseGroup.POST("/:id/qna/:thread_id/replies", service.CreateCourseQaReplyFunc)      // Student / Mentor / Admin
		authCourseGroup.PATCH("/:id/status", service.ActivateCourseStatusFunc)                    // Super Admin / Admin
		authCourseGroup.PATCH("/:id/archive", service.ArchiveAdminCourseFunc)
		authCourseGroup.POST("/:id/mentors/assign", service.AssignMentorsToCourseFunc)                // Super Admin / Admin
		authCourseGroup.POST("/:id/mentors/unassign", service.UnassignMentorsFromCourseFunc)          // Super Admin / Admin
		authCourseGroup.GET("/:id/candidate-students", service.GetCourseCandidateStudentsFunc)        // Super Admin / Admin / Mentor
		authCourseGroup.POST("/:id/participants", service.AddCourseParticipantsFunc)                  // Super Admin / Admin / Mentor
		authCourseGroup.POST("/:id/students", service.AddCourseParticipantsFunc)                      // Alias
		authCourseGroup.DELETE("/:id/participants/:student_uid", service.RemoveCourseParticipantFunc) // Super Admin / Admin / Mentor
		authCourseGroup.DELETE("/:id/students/:student_uid", service.RemoveCourseParticipantFunc)     // Alias
		authCourseGroup.GET("/:id/assignments", service.GetCourseAssignmentsFunc)                     // Admin / assigned mentor / enrolled student

		authCourseGroup.POST("/", service.PostAdminCourseFunc)        // Super Admin / Admin
		authCourseGroup.PUT("/:id", service.UpdateAdminCourseFunc)    // Super Admin / Admin
		authCourseGroup.DELETE("/:id", service.DeleteAdminCourseFunc) // Super Admin / Admin
	}

	// Staff course list — admin sees all statuses (incl. DRAFT); mentor scoped to own courses.
	// Additive: public GET /courses (ACTIVE only) is intentionally left unchanged.
	adminCourseGroup := r.Group("/admin/courses")
	adminCourseGroup.Use(middleware.AuthMiddleware())
	{
		adminCourseGroup.GET("/", service.GetAdminCoursesFunc) // Super Admin / Admin / Mentor
		adminCourseGroup.GET("/:id", service.GetAdminCourseByIDFunc)
	}
}
