package service

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestAuthProvidersHandler(t *testing.T) {
	tests := []struct {
		name         string
		googleID     string
		googleSecret string
		ssoBaseURL   string
		ssoClientID  string
		ssoSecret    string
		wantGoogle   bool
		wantDoscom   bool
	}{
		{
			name:       "semua kosong",
			wantGoogle: false,
			wantDoscom: false,
		},
		{
			name:         "hanya google lengkap",
			googleID:     "google-id",
			googleSecret: "google-secret",
			wantGoogle:   true,
			wantDoscom:   false,
		},
		{
			name:        "hanya doscom lengkap",
			ssoBaseURL:  "https://sso.test",
			ssoClientID: "sso-client",
			ssoSecret:   "sso-secret",
			wantGoogle:  false,
			wantDoscom:  true,
		},
		{
			name:         "keduanya lengkap",
			googleID:     "google-id",
			googleSecret: "google-secret",
			ssoBaseURL:   "https://sso.test",
			ssoClientID:  "sso-client",
			ssoSecret:    "sso-secret",
			wantGoogle:   true,
			wantDoscom:   true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Setenv("GOOGLE_CLIENT_ID", tt.googleID)
			t.Setenv("GOOGLE_CLIENT_SECRET", tt.googleSecret)
			t.Setenv("SSO_BASE_URL", tt.ssoBaseURL)
			t.Setenv("SSO_CLIENT_ID", tt.ssoClientID)
			t.Setenv("SSO_CLIENT_SECRET", tt.ssoSecret)

			gin.SetMode(gin.TestMode)
			router := gin.New()
			router.GET("/auth/providers", AuthProvidersHandler)

			response := httptest.NewRecorder()
			router.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/auth/providers", nil))

			if response.Code != http.StatusOK {
				t.Fatalf("status=%d, want %d", response.Code, http.StatusOK)
			}

			var body struct {
				Data struct {
					Google bool `json:"google"`
					Doscom bool `json:"doscom"`
				} `json:"data"`
			}
			if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
				t.Fatalf("parse body: %v", err)
			}

			if body.Data.Google != tt.wantGoogle {
				t.Fatalf("google=%v, want %v", body.Data.Google, tt.wantGoogle)
			}
			if body.Data.Doscom != tt.wantDoscom {
				t.Fatalf("doscom=%v, want %v", body.Data.Doscom, tt.wantDoscom)
			}
		})
	}
}
