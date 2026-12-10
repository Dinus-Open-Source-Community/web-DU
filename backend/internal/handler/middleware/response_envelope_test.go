package middleware

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func newEnvelopeTestRouter(method, path string, handler gin.HandlerFunc) *gin.Engine {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(RequestID(), ResponseEnvelopeMiddleware())
	router.Handle(method, path, handler)
	return router
}

func performEnvelopeRequest(t *testing.T, router *gin.Engine, method, path string) (*httptest.ResponseRecorder, map[string]any) {
	t.Helper()

	request := httptest.NewRequest(method, path, nil)
	recorder := httptest.NewRecorder()
	router.ServeHTTP(recorder, request)

	var payload map[string]any
	if err := json.Unmarshal(recorder.Body.Bytes(), &payload); err != nil {
		t.Fatalf("response bukan JSON valid: %v (body=%s)", err, recorder.Body.String())
	}
	return recorder, payload
}

func TestResponseEnvelopeMenyembunyikanDetailTeknis(t *testing.T) {
	router := newEnvelopeTestRouter(http.MethodPost, "/courses", func(c *gin.Context) {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to create course",
			"data":    nil,
			"error":   `ERROR: duplicate key value violates unique constraint "uni_users_email_hash" (SQLSTATE 23505)`,
		})
	})

	recorder, payload := performEnvelopeRequest(t, router, http.MethodPost, "/courses")

	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want %d", recorder.Code, http.StatusInternalServerError)
	}
	if payload["message"] != defaultErrorMessageByStatus[http.StatusInternalServerError] {
		t.Fatalf("message = %q, want pesan server yang aman", payload["message"])
	}
	if payload["success"] != false {
		t.Fatalf("success = %v, want false", payload["success"])
	}
	if payload["data"] != nil {
		t.Fatalf("data = %v, want nil", payload["data"])
	}
	if payload["error"] != "POST_COURSES_500" {
		t.Fatalf("error = %v, want POST_COURSES_500", payload["error"])
	}

	requestID, _ := payload["request_id"].(string)
	if requestID == "" {
		t.Fatal("request_id kosong")
	}
	if recorder.Header().Get("X-Request-ID") != requestID {
		t.Fatalf("header X-Request-ID = %q, want %q", recorder.Header().Get("X-Request-ID"), requestID)
	}
}

func TestResponseEnvelopeMenerjemahkanPesanInggris(t *testing.T) {
	cases := []struct {
		name    string
		message string
		want    string
	}{
		{"validasi", "title is required", "Judul wajib diisi."},
		{"tidak ditemukan", "Course not found", "Kursus tidak ditemukan."},
		{"akses", "Access denied: Super Admin or Admin only", "Hanya super admin atau admin yang dapat mengakses ini."},
		{"konflik", "description is required", "Deskripsi wajib diisi."},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			router := newEnvelopeTestRouter(http.MethodGet, "/courses", func(c *gin.Context) {
				c.JSON(http.StatusBadRequest, gin.H{
					"success": false,
					"message": testCase.message,
					"data":    nil,
					"error":   nil,
				})
			})

			_, payload := performEnvelopeRequest(t, router, http.MethodGet, "/courses")
			if payload["message"] != testCase.want {
				t.Fatalf("message = %q, want %q", payload["message"], testCase.want)
			}
		})
	}
}

func TestResponseEnvelopeMenyebutFieldValidasiYangSalah(t *testing.T) {
	cases := []struct {
		name   string
		detail string
		want   string
	}{
		{
			name:   "field wajib",
			detail: "Key: 'CreateCourseRequest.CategoryUid' Error:Field validation for 'CategoryUid' failed on the 'required' tag",
			want:   "Kategori kursus wajib diisi.",
		},
		{
			name:   "judul wajib",
			detail: "Key: 'CreateCourseRequest.Title' Error:Field validation for 'Title' failed on the 'required' tag",
			want:   "Judul wajib diisi.",
		},
		{
			name:   "format email",
			detail: "Key: 'RegisterRequest.Email' Error:Field validation for 'Email' failed on the 'email' tag",
			want:   "Format email tidak valid.",
		},
	}

	for _, testCase := range cases {
		t.Run(testCase.name, func(t *testing.T) {
			router := newEnvelopeTestRouter(http.MethodPost, "/courses", func(c *gin.Context) {
				c.JSON(http.StatusBadRequest, gin.H{
					"success": false,
					"message": "Invalid request body",
					"data":    nil,
					"error":   testCase.detail,
				})
			})

			_, payload := performEnvelopeRequest(t, router, http.MethodPost, "/courses")
			if payload["message"] != testCase.want {
				t.Fatalf("message = %q, want %q", payload["message"], testCase.want)
			}
			if payload["error"] != "POST_COURSES_400" {
				t.Fatalf("error = %v, want POST_COURSES_400", payload["error"])
			}
		})
	}
}

func TestResponseEnvelopeMempertahankanPesanIndonesia(t *testing.T) {
	router := newEnvelopeTestRouter(http.MethodGet, "/redeem", func(c *gin.Context) {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Kode redeem telah kedaluwarsa pada 02 Jan 2026.",
			"data":    nil,
			"error":   "expired",
		})
	})

	_, payload := performEnvelopeRequest(t, router, http.MethodGet, "/redeem")
	if payload["message"] != "Kode redeem telah kedaluwarsa pada 02 Jan 2026." {
		t.Fatalf("message = %q, want pesan Indonesia dipertahankan", payload["message"])
	}
	if payload["error"] != "GET_REDEEM_400" {
		t.Fatalf("error = %v, want GET_REDEEM_400", payload["error"])
	}
}

func TestResponseEnvelopeMenormalkanResponseSukses(t *testing.T) {
	router := newEnvelopeTestRouter(http.MethodGet, "/courses", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"success": true, "data": gin.H{"uid": "abc"}})
	})

	_, payload := performEnvelopeRequest(t, router, http.MethodGet, "/courses")

	if payload["success"] != true {
		t.Fatalf("success = %v, want true", payload["success"])
	}
	for _, key := range []string{"message", "data", "error"} {
		if _, exists := payload[key]; !exists {
			t.Fatalf("key %q tidak ada pada response sukses", key)
		}
	}
	if payload["request_id"] == nil {
		t.Fatal("request_id tidak ada pada response sukses")
	}
}

func TestResponseEnvelopeMenanganiSuccessFalseDenganStatus200(t *testing.T) {
	router := newEnvelopeTestRouter(http.MethodGet, "/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"success": false,
			"message": "Failed to validate access",
			"data":    nil,
			"error":   "dial tcp 10.0.0.5:5432: connection refused",
		})
	})

	recorder, payload := performEnvelopeRequest(t, router, http.MethodGet, "/health")

	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d, want tetap %d", recorder.Code, http.StatusOK)
	}
	if payload["success"] != false {
		t.Fatalf("success = %v, want false", payload["success"])
	}
	if payload["message"] != defaultErrorMessageByStatus[http.StatusBadRequest] {
		t.Fatalf("message = %q, want pesan aman", payload["message"])
	}
}

func TestResponseErrorCodeMelewatiParameterPath(t *testing.T) {
	router := newEnvelopeTestRouter(http.MethodPatch, "/courses/:id/status", func(c *gin.Context) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Unauthorized", "data": nil, "error": nil})
	})

	_, payload := performEnvelopeRequest(t, router, http.MethodPatch, "/courses/abc/status")
	if payload["error"] != "PATCH_COURSES_STATUS_403" {
		t.Fatalf("error = %v, want PATCH_COURSES_STATUS_403", payload["error"])
	}
}

func TestRequestIDTidakIkutDipendekkanOlehShortenUIDs(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(RequestID(), ResponseEnvelopeMiddleware(), ShortenUIDsMiddleware())
	router.GET("/fail", func(c *gin.Context) {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to load", "data": nil, "error": nil})
	})

	recorder, payload := performEnvelopeRequest(t, router, http.MethodGet, "/fail")

	requestID, _ := payload["request_id"].(string)
	if len(requestID) != 36 {
		t.Fatalf("request_id = %q, want UUID lengkap 36 karakter", requestID)
	}
	if recorder.Header().Get("X-Request-ID") != requestID {
		t.Fatalf("header X-Request-ID tidak sama dengan body request_id")
	}
}

func TestUIDPadaDataTetapDipendekkan(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	router.Use(RequestID(), ResponseEnvelopeMiddleware(), ShortenUIDsMiddleware())
	router.GET("/course", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"success": true,
			"message": "OK",
			"data":    gin.H{"uid": "8f14e45f-ceea-467a-8f0e-1234567890ab"},
			"error":   nil,
		})
	})

	_, payload := performEnvelopeRequest(t, router, http.MethodGet, "/course")

	data, _ := payload["data"].(map[string]any)
	uid, _ := data["uid"].(string)
	if uid != "8f14e45f" {
		t.Fatalf("uid = %q, want 8f14e45f", uid)
	}
}

func TestTidakAdaErrErrorSebagaiMessage(t *testing.T) {
	rawErrorPattern := regexp.MustCompile(`"message":\s*err\.Error\(\)`)

	patterns := []string{
		"../../service/*.go",
		"*.go",
	}

	for _, pattern := range patterns {
		files, err := filepath.Glob(pattern)
		if err != nil {
			t.Fatalf("glob %s: %v", pattern, err)
		}

		for _, file := range files {
			if strings.HasSuffix(file, "_test.go") {
				continue
			}
			content, err := os.ReadFile(file)
			if err != nil {
				t.Fatalf("baca %s: %v", file, err)
			}
			if rawErrorPattern.Match(content) {
				t.Errorf("%s: jangan pakai err.Error() sebagai message; pindahkan ke field error", file)
			}
		}
	}
}
