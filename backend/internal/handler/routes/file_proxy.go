package routes

import (
	"backend/internal/handler/routes/setup"
	"backend/internal/service"

	"github.com/gin-gonic/gin"
)

func init() {
	setup.RegisterRoute(StartFileRoutes)
}

func StartFileRoutes(r *gin.Engine) {
	fileGroup := r.Group("/files")
	{
		fileGroup.GET("/:bucket/:object", service.GetFileFunc)
		fileGroup.POST("/:bucket/batch", service.GetFilesBatchFunc)
	}
}
