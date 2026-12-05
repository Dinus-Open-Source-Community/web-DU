package service

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestLoginOAuthRedirectsToGoogle(t *testing.T) {
	t.Setenv("GOOGLE_CLIENT_ID", "test-client-id")
	t.Setenv("GOOGLE_CLIENT_SECRET", "test-client-secret")
	t.Setenv("GOOGLE_OAUTH_REDIRECT_URL", "https://tunnel.test/oauth/google/callback")
	t.Setenv("HMAC_KEY", "test-hmac-key")

	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.GET("/oauth/google", LoginOAuth)

	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/oauth/google", nil))

	if response.Code != http.StatusTemporaryRedirect {
		t.Fatalf("status=%d, want %d", response.Code, http.StatusTemporaryRedirect)
	}

	location, err := url.Parse(response.Header().Get("Location"))
	if err != nil {
		t.Fatalf("parse location: %v", err)
	}
	if location.Host != "accounts.google.com" {
		t.Fatalf("host=%q, want accounts.google.com", location.Host)
	}

	query := location.Query()
	if query.Get("client_id") != "test-client-id" {
		t.Fatalf("client_id=%q", query.Get("client_id"))
	}
	if query.Get("redirect_uri") != "https://tunnel.test/oauth/google/callback" {
		t.Fatalf("redirect_uri=%q", query.Get("redirect_uri"))
	}
	if query.Get("state") == "" {
		t.Fatal("state kosong")
	}

	kind, subject, valid := verifyGoogleState(query.Get("state"))
	if !valid || kind != "login" || subject != "" {
		t.Fatalf("state tidak valid: kind=%q subject=%q valid=%v", kind, subject, valid)
	}
}

func TestCallbackInvalidStateRedirectsToFrontend(t *testing.T) {
	t.Setenv("GOOGLE_CLIENT_ID", "test-client-id")
	t.Setenv("GOOGLE_CLIENT_SECRET", "test-client-secret")
	t.Setenv("GOOGLE_OAUTH_REDIRECT_URL", "https://tunnel.test/oauth/google/callback")
	t.Setenv("FRONTEND_BASE_URL", "https://frontend.test")
	t.Setenv("HMAC_KEY", "test-hmac-key")

	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.GET("/oauth/google/callback", CallbackHandler)

	response := httptest.NewRecorder()
	router.ServeHTTP(
		response,
		httptest.NewRequest(http.MethodGet, "/oauth/google/callback?state=abc&code=def", nil),
	)

	if response.Code != http.StatusTemporaryRedirect {
		t.Fatalf("status=%d, want %d", response.Code, http.StatusTemporaryRedirect)
	}

	location, err := url.Parse(response.Header().Get("Location"))
	if err != nil {
		t.Fatalf("parse location: %v", err)
	}
	if location.Scheme+"://"+location.Host+location.Path != "https://frontend.test/auth/oauth/callback" {
		t.Fatalf("location=%q", location.String())
	}
	if location.Query().Get("error") != "invalid_state" {
		t.Fatalf("error=%q", location.Query().Get("error"))
	}
}
