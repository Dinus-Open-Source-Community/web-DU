package routes

import (
	"backend/internal/handler/routes/setup"
	"backend/internal/service"

	"github.com/gin-gonic/gin"
)

func init() {
	setup.RegisterRoute(StartPasswordResetRoutes)
}

func StartPasswordResetRoutes(r *gin.Engine) {
	// Root paths
	r.POST("/forgot-password", service.RequestPasswordResetFunc)
	r.POST("/reset-password", service.ResetPasswordFunc)

	// /auth aliases
	authGroup := r.Group("/auth")
	{
		authGroup.POST("/forgot-password", service.RequestPasswordResetFunc)
		authGroup.POST("/reset-password", service.ResetPasswordFunc)
	}
}
