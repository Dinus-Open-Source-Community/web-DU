package service

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"

	"backend/internal/cache"
	"backend/internal/database"
	"backend/internal/mailer"
	"backend/internal/model/dto"
	"backend/internal/model/entity"
	"backend/internal/utils"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const (
	passwordResetTokenExpiryMinutes = 30
	passwordResetCooldown           = 60 * time.Second
	passwordResetGenericMessage     = "Jika email terdaftar, tautan atur ulang kata sandi telah dikirim. Cek inbox dan folder spam."
)

func generatePasswordResetToken() (rawToken string, tokenHash string, err error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", "", err
	}
	rawToken = base64.RawURLEncoding.EncodeToString(buf)
	return rawToken, hashPasswordResetToken(rawToken), nil
}

func hashPasswordResetToken(rawToken string) string {
	sum := sha256.Sum256([]byte(rawToken))
	return hex.EncodeToString(sum[:])
}

// RequestPasswordResetFunc menangani POST /forgot-password.
// Respons selalu generik agar keberadaan akun tidak bisa ditebak dari endpoint ini.
func RequestPasswordResetFunc(c *gin.Context) {
	var req dto.ForgotPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Alamat email tidak valid",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	var user entity.User
	if err := database.DB.Where("email_hash = ?", utils.GenerateBlindIndex(email)).First(&user).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"message": passwordResetGenericMessage,
				"data":    nil,
				"error":   nil,
			})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memproses permintaan atur ulang kata sandi",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	var lastRequest entity.PasswordResetRequest
	if err := database.DB.Where("user_uid = ?", user.Uid).
		Order("created_at desc").First(&lastRequest).Error; err == nil {
		if elapsed := time.Since(lastRequest.CreatedAt); elapsed < passwordResetCooldown {
			remaining := int((passwordResetCooldown - elapsed).Seconds()) + 1
			c.JSON(http.StatusTooManyRequests, gin.H{
				"success": false,
				"message": fmt.Sprintf("Harap tunggu %d detik sebelum meminta tautan baru.", remaining),
				"data":    gin.H{"retry_after": remaining},
				"error":   "Cooldown active",
			})
			return
		}
	}

	rawToken, tokenHash, err := generatePasswordResetToken()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal membuat tautan atur ulang kata sandi",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	now := time.Now()
	if err := database.DB.Model(&entity.PasswordResetRequest{}).
		Where("user_uid = ? AND used_at IS NULL", user.Uid).
		Update("used_at", &now).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memproses permintaan atur ulang kata sandi",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	record := entity.PasswordResetRequest{
		UserUID:   user.Uid,
		TokenHash: tokenHash,
		ExpiresAt: now.Add(passwordResetTokenExpiryMinutes * time.Minute),
	}
	if err := database.DB.Create(&record).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal menyimpan permintaan atur ulang kata sandi",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	resetURL := fmt.Sprintf(
		"%s/auth/reset-password?token=%s",
		resolveFrontendBaseURL(c),
		url.QueryEscape(rawToken),
	)
	if err := mailer.GetMailer().SendPasswordReset(
		user.Email,
		user.Name,
		resetURL,
		passwordResetTokenExpiryMinutes,
	); err != nil {
		log.Printf("[password-reset] Gagal mengirim email ke %s: %v", user.Email, err)
		if deleteErr := database.DB.Delete(&record).Error; deleteErr != nil {
			log.Printf("[password-reset] Gagal menghapus token gagal kirim: %v", deleteErr)
		}
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal mengirim email atur ulang kata sandi. Coba lagi nanti.",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": passwordResetGenericMessage,
		"data":    gin.H{"expires_in_minutes": passwordResetTokenExpiryMinutes},
		"error":   nil,
	})
}

// ResetPasswordFunc menangani POST /reset-password.
// Memverifikasi token sekali pakai dari email lalu menyimpan kata sandi baru.
func ResetPasswordFunc(c *gin.Context) {
	var req dto.ResetPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Data atur ulang kata sandi tidak valid",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if strings.TrimSpace(req.Token) == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Data atur ulang kata sandi tidak valid",
			"data":    nil,
			"error":   "Token is required",
		})
		return
	}

	if err := utils.ValidatePasswordStrength(req.Password); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": validationErrorMessage(err),
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	var resetRequest entity.PasswordResetRequest
	if err := database.DB.Where("token_hash = ?", hashPasswordResetToken(strings.TrimSpace(req.Token))).
		First(&resetRequest).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Tautan atur ulang kata sandi tidak valid atau sudah kedaluwarsa.",
				"data":    nil,
				"error":   "Token not found",
			})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memeriksa tautan atur ulang kata sandi",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if resetRequest.UsedAt != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Tautan ini sudah pernah digunakan. Silakan minta tautan baru.",
			"data":    nil,
			"error":   "Token already used",
		})
		return
	}

	if time.Now().After(resetRequest.ExpiresAt) {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Tautan atur ulang kata sandi sudah kedaluwarsa. Silakan minta tautan baru.",
			"data":    nil,
			"error":   "Token expired",
		})
		return
	}

	var user entity.User
	if err := database.DB.Where("uid = ?", resetRequest.UserUID).First(&user).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"success": false,
			"message": "Pengguna tidak ditemukan",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if utils.CheckPassword(user.Password, req.Password) {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Kata sandi baru tidak boleh sama dengan kata sandi sebelumnya.",
			"data":    nil,
			"error":   "Password reuse rejected",
		})
		return
	}

	hashedPassword, err := utils.HashPassword(req.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal menyimpan kata sandi baru",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	now := time.Now()
	if err := database.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&user).Update("password", hashedPassword).Error; err != nil {
			return err
		}
		return tx.Model(&entity.PasswordResetRequest{}).
			Where("user_uid = ? AND used_at IS NULL", user.Uid).
			Update("used_at", &now).Error
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal menyimpan kata sandi baru",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	cache.InvalidateAuthSession(user.EmailHash)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Kata sandi berhasil direset. Silakan masuk dengan kata sandi baru.",
		"data":    nil,
		"error":   nil,
	})
}
