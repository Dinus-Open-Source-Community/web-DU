package service

import (
	"backend/internal/cache"
	"backend/internal/database"
	"backend/internal/handler/middleware"
	"backend/internal/model/entity"
	"backend/internal/utils"
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"
)

func generateRandomString(length int) (string, error) {
	bytes := make([]byte, length)
	_, err := rand.Read(bytes)
	if err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(bytes)[:length], nil
}

// googleOAuthRedirectURL memakai env agar callback bisa diarahkan ke tunnel
// atau domain produksi tanpa mengubah kode.
func googleOAuthRedirectURL() string {
	if redirectURL := strings.TrimSpace(os.Getenv("GOOGLE_OAUTH_REDIRECT_URL")); redirectURL != "" {
		return redirectURL
	}

	baseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("BASE_URL")), "/")
	if baseURL == "" {
		baseURL = "http://localhost:8080"
	}
	return baseURL + "/oauth/google/callback"
}

func newGoogleOAuthConfig() *oauth2.Config {
	return &oauth2.Config{
		ClientID:     os.Getenv("GOOGLE_CLIENT_ID"),
		ClientSecret: os.Getenv("GOOGLE_CLIENT_SECRET"),
		RedirectURL:  googleOAuthRedirectURL(),
		Scopes: []string{
			"https://www.googleapis.com/auth/userinfo.email",
			"https://www.googleapis.com/auth/userinfo.profile",
		},
		Endpoint: google.Endpoint,
	}
}

// googleFrontendBaseURL adalah origin frontend untuk redirect balik browser.
func googleFrontendBaseURL() string {
	baseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("FRONTEND_BASE_URL")), "/")
	if baseURL == "" {
		baseURL = "http://localhost:3000"
	}
	return baseURL
}

// googleFrontendCallbackURL adalah halaman frontend yang membaca token dan
// menyimpannya sebagai sesi.
func googleFrontendCallbackURL() string {
	return googleFrontendBaseURL() + "/auth/oauth/callback"
}

// redirectGoogleFrontend mengembalikan browser ke frontend dengan error atau
// token pada query string, sesuai kontrak halaman /auth/oauth/callback.
func redirectGoogleFrontend(c *gin.Context, params url.Values) {
	target := googleFrontendCallbackURL()
	if encoded := params.Encode(); encoded != "" {
		target += "?" + encoded
	}
	c.Redirect(http.StatusTemporaryRedirect, target)
}

func redirectGoogleError(c *gin.Context, code string) {
	redirectGoogleFrontend(c, url.Values{"error": {code}})
}

// @Summary      Initiate Google OAuth login (Public)
// @Description  Initiates Google OAuth 2.0 authentication flow. Redirects user to Google consent screen.
// @Tags         Auth
// @Accept       json
// @Produce      json
// @Success      307  {string}  string  "Redirect to Google OAuth consent screen"
// @Failure      500  {object}  map[string]any  "Internal server error"
// @Router       /oauth/google [get]
func LoginOAuth(c *gin.Context) {
	googleOauthConfig := newGoogleOAuthConfig()

	if googleOauthConfig.ClientID == "" || googleOauthConfig.ClientSecret == "" {
		c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Google OAuth belum dikonfigurasi",
			"data":    nil,
			"error":   "GOOGLE_CLIENT_ID atau GOOGLE_CLIENT_SECRET kosong",
		})
		return
	}

	oauthStateString, err := signGoogleState("login", "")
	if err != nil {
		log.Printf("[Google OAuth] gagal membuat state: %v", err)
		c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal memulai login Google",
			"data":    nil,
			"error":   "failed_generate_state",
		})
		return
	}

	authURL := googleOauthConfig.AuthCodeURL(oauthStateString)
	c.Redirect(http.StatusTemporaryRedirect, authURL)
}

type googleUserInfo struct {
	ID            string `json:"id"`
	Email         string `json:"email"`
	VerifiedEmail bool   `json:"verified_email"`
	Name          string `json:"name"`
	Picture       string `json:"picture"`
}

func fetchGoogleUserInfo(ctx context.Context, config *oauth2.Config, code string) (googleUserInfo, error) {
	token, err := config.Exchange(ctx, code)
	if err != nil {
		return googleUserInfo{}, fmt.Errorf("tukar authorization code: %w", err)
	}

	client := config.Client(ctx, token)
	response, err := client.Get("https://www.googleapis.com/oauth2/v2/userinfo")
	if err != nil {
		return googleUserInfo{}, fmt.Errorf("ambil userinfo: %w", err)
	}
	defer response.Body.Close()

	if response.StatusCode != http.StatusOK {
		return googleUserInfo{}, fmt.Errorf("userinfo status %d", response.StatusCode)
	}

	var googleUser googleUserInfo
	if err := json.NewDecoder(response.Body).Decode(&googleUser); err != nil {
		return googleUserInfo{}, fmt.Errorf("parse userinfo: %w", err)
	}

	return googleUser, nil
}

// @Summary      Google OAuth callback (Public)
// @Description  Handles OAuth callback from Google, exchanges the authorization code, issues a local JWT, and redirects to the frontend callback page.
// @Tags         Auth
// @Produce      plain
// @Param        state  query  string  true  "OAuth state parameter for CSRF protection"
// @Param        code   query  string  true  "OAuth authorization code from Google"
// @Success      307  {string}  string  "Redirect ke frontend (token pada query, error pada ?error=)"
// @Failure      307  {string}  string  "Redirect ke frontend dengan ?error="
// @Router       /oauth/google/callback [get]
func CallbackHandler(c *gin.Context) {
	googleOauthConfig := newGoogleOAuthConfig()

	if googleOauthConfig.ClientID == "" || googleOauthConfig.ClientSecret == "" {
		log.Print("[Google OAuth] GOOGLE_CLIENT_ID atau GOOGLE_CLIENT_SECRET kosong")
		redirectGoogleError(c, "oauth_not_configured")
		return
	}

	// Validasi state bertanda tangan HMAC: mencegah CSRF tanpa cookie
	// lintas-origin dan membawa mode bind bila ada.
	stateKind, bindSubject, validState := verifyGoogleState(c.Query("state"))
	if !validState {
		redirectGoogleError(c, "invalid_state")
		return
	}

	bindUID := ""
	if stateKind == "bind" {
		bindUID = strings.TrimSpace(bindSubject)
	}

	// Google mengirim ?error= saat user membatalkan consent.
	if providerError := strings.TrimSpace(c.Query("error")); providerError != "" {
		if bindUID != "" {
			redirectGoogleBindResult(c, false)
			return
		}
		redirectGoogleError(c, providerError)
		return
	}

	code := strings.TrimSpace(c.Query("code"))
	if code == "" {
		if bindUID != "" {
			redirectGoogleBindResult(c, false)
			return
		}
		redirectGoogleError(c, "missing_code")
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 15*time.Second)
	defer cancel()

	googleUser, err := fetchGoogleUserInfo(ctx, googleOauthConfig, code)
	if err != nil {
		log.Printf("[Google OAuth] ambil profil Google gagal: %v", err)
		if bindUID != "" {
			redirectGoogleBindResult(c, false)
			return
		}
		redirectGoogleError(c, "userinfo_failed")
		return
	}

	if bindUID != "" {
		completeGoogleBind(c, bindUID, googleUser)
		return
	}

	email := strings.ToLower(strings.TrimSpace(googleUser.Email))
	if email == "" {
		redirectGoogleError(c, "email_missing")
		return
	}
	if !googleUser.VerifiedEmail {
		redirectGoogleError(c, "email_not_verified")
		return
	}

	emailHash := utils.GenerateBlindIndex(email)
	name := utils.NormalizeDisplayName(googleUser.Name)
	encName, _ := utils.Encrypt(name)
	encEmail, _ := utils.Encrypt(email)

	var user entity.User
	matchedByGoogleSub := false
	if googleUser.ID != "" {
		if err := database.DB.Where("google_sub = ?", googleUser.ID).First(&user).Error; err == nil {
			matchedByGoogleSub = true
		}
	}
	if !matchedByGoogleSub {
		database.DB.Where("email_hash = ?", emailHash).First(&user)
	}

	if user.Uid == uuid.Nil {
		var googleSub *string
		var googleLinkedAt *time.Time
		if googleUser.ID != "" {
			sub := googleUser.ID
			now := time.Now()
			googleSub = &sub
			googleLinkedAt = &now
		}

		user = entity.User{
			Name:           encName,
			Email:          encEmail,
			EmailHash:      emailHash,
			AvatarURL:      googleUser.Picture,
			IsVerified:     googleUser.VerifiedEmail,
			Role:           entity.StudentRole, // default role
			GoogleSub:      googleSub,
			GoogleLinkedAt: googleLinkedAt,
		}

		if err := database.DB.Create(&user).Error; err != nil {
			log.Printf("[Google OAuth] buat user gagal: %v", err)
			redirectGoogleError(c, "failed_create_user")
			return
		}
	} else {
		if !matchedByGoogleSub && user.GoogleSub != nil && strings.TrimSpace(*user.GoogleSub) != "" &&
			*user.GoogleSub != googleUser.ID {
			redirectGoogleError(c, "google_account_mismatch")
			return
		}

		user.Name = encName
		user.AvatarURL = googleUser.Picture
		user.IsVerified = googleUser.VerifiedEmail
		if !matchedByGoogleSub {
			user.Email = encEmail
		}
		if googleUser.ID != "" {
			sub := googleUser.ID
			now := time.Now()
			user.GoogleSub = &sub
			user.GoogleLinkedAt = &now
		}

		if err := database.DB.Save(&user).Error; err != nil {
			log.Printf("[Google OAuth] perbarui user gagal: %v", err)
			redirectGoogleError(c, "failed_update_user")
			return
		}

		cache.InvalidateAuthSession(user.EmailHash)
		cache.InvalidateMentorDirectory()
		cache.InvalidateCourseList()
		cache.InvalidateCourseContent(user.Uid.String())
	}

	// Terbitkan JWT lokal 24 jam — kontrak sama dengan POST /login dan SSO.
	expiration := time.Now().Add(24 * time.Hour)
	tokenString, err := middleware.GenerateJWT(user.EmailHash, expiration)
	if err != nil {
		log.Printf("[Google OAuth] terbitkan JWT gagal: %v", err)
		redirectGoogleError(c, "failed_generate_token")
		return
	}

	redirectGoogleFrontend(c, url.Values{
		"token":      {tokenString},
		"expires_at": {expiration.Format(time.RFC3339)},
	})
}
