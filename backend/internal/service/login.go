package service

import (
	"backend/internal/database"
	"backend/internal/handler/middleware"
	"backend/internal/model/dto"
	"backend/internal/model/entity"
	"backend/internal/utils"
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// @Summary      User login (Public)
// @Description  Authenticate user with email and password, returns JWT token valid for 24 hours
// @Tags         Auth
// @Accept       json
// @Produce      json
// @Param        request  body      dto.LoginRequest  true  "Login credentials (email and password)"
// @Success      200  {object}  map[string]any  "User logged in successfully"
// @Failure      400  {object}  map[string]any  "Invalid request data"
// @Failure      401  {object}  map[string]any  "Invalid credentials"
// @Failure      500  {object}  map[string]any  "Failed to generate token"
// @Router       /login [post]
func PostLoginFunc(c *gin.Context) {
	var req dto.LoginRequest

	// Parsing JSON body ke struct LoginRequest
	// Jika format JSON tidak valid, kembalikan error 400 (Bad Request)
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Invalid request data",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// Ambil data user dari database berdasarkan email
	var userData entity.User
	emailHash := utils.GenerateBlindIndex(req.Email)
	database.DB.Where("email_hash = ?", emailHash).First(&userData)

	if userData.Uid == uuid.Nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"success": false,
			"message": "Invalid credentials",
			"data":    nil,
			"error":   "Authentication failed",
		})
		return
	}

	// Verifikasi password yang dimasukkan user
	// utils.CheckPassword akan membandingkan antara password asli dan hash yang tersimpan
	validPassword := utils.CheckPassword(userData.Password, req.Password)
	if !validPassword {
		c.JSON(http.StatusUnauthorized, gin.H{
			"success": false,
			"message": "Invalid credentials",
			"data":    nil,
			"error":   "Authentication failed",
		})
		return
	}

	// Cek apakah email user sudah diverifikasi melalui OTP
	if !userData.IsVerified {
		// Otomatis kirim OTP verifikasi ke email user jika akun belum terverifikasi
		userForMail := userData
		userForMail.Email = req.Email
		otpSent := true
		retryAfter := 0
		if err := GenerateAndSendOTP(&userForMail, entity.PurposeVerifyAccount); err != nil {
			log.Printf("[login] Info/Warning saat kirim OTP ke %s: %v", req.Email, err)
			otpSent = false
			retryAfter, _ = OTPRetryAfter(err)
		}

		message := "Email kamu belum diverifikasi. Kode verifikasi OTP telah dikirimkan ke email kamu. Silakan coba lagi setelah menerima kode."
		if !otpSent {
			if retryAfter > 0 {
				message = fmt.Sprintf("Email kamu belum diverifikasi. Kode OTP sebelumnya masih berlaku. Tunggu %d detik untuk meminta kode baru. Coba lagi setelah itu.", retryAfter)
			} else {
				message = "Email kamu belum diverifikasi, tetapi kode OTP gagal dikirim. Gunakan tombol kirim ulang kode OTP."
			}
		}

		c.JSON(http.StatusForbidden, gin.H{
			"success": false,
			"message": message,
			"data": gin.H{
				"email":                 req.Email,
				"is_verified":           false,
				"requires_verification": true,
				"otp_sent":              otpSent,
				"retry_after":           retryAfter,
			},
			"error": "Email not verified",
		})
		return
	}

	// Generate token JWT untuk user yang berhasil login
	// Token akan berlaku selama 24 jam sejak waktu login
	expiration := time.Now().Add(24 * time.Hour)
	token, err := middleware.GenerateJWT(userData.EmailHash, expiration)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to generate token",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	// Kirimkan response sukses berisi token dan waktu kedaluwarsa
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "User logged in successfully!",
		"data": gin.H{
			"token":      token,
			"expires_at": expiration.Format(time.RFC3339),
		},
		"error": nil,
	})
}
