package service

import (
	"net/http"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
)

// googleOAuthConfigured melaporkan apakah kredensial Google OAuth tersedia.
func googleOAuthConfigured() bool {
	return strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")) != "" &&
		strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_SECRET")) != ""
}

// ssoConfigured melaporkan apakah seluruh konfigurasi DOSCOM SSO tersedia.
func ssoConfigured() bool {
	return len(ssoMissingConfig()) == 0
}

// AuthProvidersHandler melaporkan provider login/bind yang aktif supaya
// frontend bisa menyembunyikan tombol yang tidak dikonfigurasi.
//
// @Summary      Provider autentikasi yang aktif (Public)
// @Description  Mengembalikan status konfigurasi Google OAuth dan DOSCOM SSO. Frontend memakai data ini untuk menyembunyikan tombol login/bind yang kredensialnya kosong.
// @Tags         Auth
// @Produce      json
// @Success      200  {object}  map[string]any  "Status provider autentikasi"
// @Router       /auth/providers [get]
func AuthProvidersHandler(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Provider autentikasi aktif",
		"data": gin.H{
			"google": googleOAuthConfigured(),
			"doscom": ssoConfigured(),
		},
		"error": nil,
	})
}
