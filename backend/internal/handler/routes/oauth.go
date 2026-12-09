package routes

import (
	"backend/internal/handler/middleware"
	"backend/internal/handler/routes/setup"
	"backend/internal/service"

	"github.com/gin-gonic/gin"
)

func init() {
	setup.RegisterRoute(StartOauth2Routes)
}

func StartOauth2Routes(r *gin.Engine) {
	oAuthGroup := r.Group("/oauth")
	{
		oAuthGroup.GET("/google", service.LoginOAuth)               // initiate Google OAuth2 login (dipakai frontend)
		oAuthGroup.GET("/google/login", service.LoginOAuth)         // alias lama
		oAuthGroup.GET("/google/callback", service.CallbackHandler) // handle Google OAuth2 callback

		oAuthGroup.POST("/google/bind", middleware.AuthMiddleware(), service.GoogleBindStartHandler)
		oAuthGroup.GET("/google/bind/status", middleware.AuthMiddleware(), service.GoogleBindStatusHandler)
	}
}
