package routes

import (
	"backend/internal/handler/routes/setup"
	"backend/internal/service"

	"github.com/gin-gonic/gin"
)

func init() {
	setup.RegisterRoute(StartAuthProviderRoutes)
}

// StartAuthProviderRoutes mendaftarkan endpoint publik status provider auth.
func StartAuthProviderRoutes(r *gin.Engine) {
	r.GET("/auth/providers", service.AuthProvidersHandler)
}
