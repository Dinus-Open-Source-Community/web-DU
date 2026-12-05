package service

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"backend/internal/database"
	"backend/internal/model/entity"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func logGoogleBind(message string) {
	log.Printf("[Google Bind] %s", message)
}

// GoogleBindStatusHandler melaporkan apakah akun lokal sudah terhubung ke Google.
func GoogleBindStatusHandler(c *gin.Context) {
	user, ok := currentSSOBindUser(c)
	if !ok {
		return
	}

	bound := user.GoogleSub != nil && strings.TrimSpace(*user.GoogleSub) != ""
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Status bind Google",
		"data":    gin.H{"bound": bound},
		"error":   nil,
	})
}

// GoogleBindStartHandler memulai alur bind Google untuk user yang sedang login.
// Response: {bound:true} bila sudah terhubung, atau {bound:false,url} untuk
// melanjutkan ke consent screen Google.
func GoogleBindStartHandler(c *gin.Context) {
	user, ok := currentSSOBindUser(c)
	if !ok {
		return
	}

	if user.GoogleSub != nil && strings.TrimSpace(*user.GoogleSub) != "" {
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "Akun sudah terhubung ke Google",
			"data":    gin.H{"bound": true},
			"error":   nil,
		})
		return
	}

	config := newGoogleOAuthConfig()
	if config.ClientID == "" || config.ClientSecret == "" {
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"success": false,
			"message": "Google OAuth belum dikonfigurasi di server",
			"data":    nil,
			"error":   "GOOGLE_CLIENT_ID atau GOOGLE_CLIENT_SECRET kosong",
		})
		return
	}

	state, err := signGoogleState("bind", user.Uid.String())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memulai bind Google",
			"data":    nil,
			"error":   "failed_generate_state",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Halaman verifikasi Google siap",
		"data": gin.H{
			"bound": false,
			"url":   config.AuthCodeURL(state),
		},
		"error": nil,
	})
}

const googleOAuthStateTTL = 10 * time.Minute

func googleStateSecret() []byte {
	for _, key := range []string{"HMAC_KEY", "JWT_SECRET_KEY"} {
		if value := strings.TrimSpace(os.Getenv(key)); value != "" {
			return []byte(value)
		}
	}
	return nil
}

// signGoogleState membuat state OAuth bertanda tangan HMAC. Kind "login" atau
// "bind"; subject berisi UID user untuk bind. Stateless supaya tidak bergantung
// cookie lintas-origin (frontend dan backend bisa beda host).
func signGoogleState(kind, subject string) (string, error) {
	secret := googleStateSecret()
	if len(secret) == 0 {
		return "", fmt.Errorf("HMAC_KEY atau JWT_SECRET_KEY kosong")
	}

	nonce, err := generateRandomString(16)
	if err != nil {
		return "", err
	}

	payload := fmt.Sprintf("%s:%s:%d:%s", kind, subject, time.Now().Unix(), nonce)
	encoded := base64.RawURLEncoding.EncodeToString([]byte(payload))
	mac := hmac.New(sha256.New, secret)
	mac.Write([]byte(encoded))

	return encoded + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil)), nil
}

func verifyGoogleState(state string) (kind string, subject string, ok bool) {
	secret := googleStateSecret()
	if len(secret) == 0 {
		return "", "", false
	}

	parts := strings.Split(strings.TrimSpace(state), ".")
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		return "", "", false
	}

	signature, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return "", "", false
	}

	mac := hmac.New(sha256.New, secret)
	mac.Write([]byte(parts[0]))
	if !hmac.Equal(signature, mac.Sum(nil)) {
		return "", "", false
	}

	raw, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return "", "", false
	}

	fields := strings.Split(string(raw), ":")
	if len(fields) != 4 {
		return "", "", false
	}

	issuedAt, err := strconv.ParseInt(fields[2], 10, 64)
	if err != nil || time.Since(time.Unix(issuedAt, 0)) > googleOAuthStateTTL {
		return "", "", false
	}

	return fields[0], fields[1], true
}

func redirectGoogleBindResult(c *gin.Context, success bool) {
	target := googleFrontendBaseURL() + "/settings"
	result := "error"
	if success {
		result = "success"
	}
	target += "?" + url.Values{"bind_google": {result}}.Encode()
	c.Redirect(http.StatusSeeOther, target)
}

// completeGoogleBind menyimpan subject Google ke akun lokal setelah consent
// selesai. Satu akun Google hanya boleh terhubung ke satu user lokal.
func completeGoogleBind(c *gin.Context, rawUID string, googleUser googleUserInfo) {
	uid, err := uuid.Parse(strings.TrimSpace(rawUID))
	if err != nil {
		redirectGoogleBindResult(c, false)
		return
	}

	googleSub := strings.TrimSpace(googleUser.ID)
	if googleSub == "" {
		logGoogleBind("subject Google kosong")
		redirectGoogleBindResult(c, false)
		return
	}

	var linkedCount int64
	if err := database.DB.Model(&entity.User{}).
		Where("google_sub = ? AND uid <> ?", googleSub, uid).
		Count(&linkedCount).Error; err != nil {
		logGoogleBind("cek akun Google terhubung gagal: " + err.Error())
		redirectGoogleBindResult(c, false)
		return
	}
	if linkedCount > 0 {
		redirectGoogleBindResult(c, false)
		return
	}

	var user entity.User
	if err := database.DB.Select("uid", "google_sub").First(&user, uid).Error; err != nil {
		logGoogleBind("user lokal tidak ditemukan: " + err.Error())
		redirectGoogleBindResult(c, false)
		return
	}

	now := time.Now()
	user.GoogleSub = &googleSub
	user.GoogleLinkedAt = &now
	if err := database.DB.Model(&user).
		Select("google_sub", "google_linked_at").
		Updates(&user).Error; err != nil {
		logGoogleBind("simpan bind Google gagal: " + err.Error())
		redirectGoogleBindResult(c, false)
		return
	}

	redirectGoogleBindResult(c, true)
}
