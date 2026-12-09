package middleware

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"reflect"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

const maxLoggedDetailLength = 2000

// ResponseEnvelopeMiddleware memastikan semua response JSON memakai bentuk
// yang sama:
//
//	{"success": bool, "message": string, "data": any, "error": string|null, "request_id": string}
//
// Untuk response gagal, `message` selalu pesan Indonesia yang aman ditampilkan
// ke pengguna, sedangkan `error` berisi kode error yang stabil untuk developer.
// Detail teknis asli hanya ditulis ke log server bersama request_id.
func ResponseEnvelopeMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		original := c.Writer
		writer := newBodyBufferWriter(original)
		c.Writer = writer

		c.Next()

		body := writer.body.Bytes()
		contentType := original.Header().Get("Content-Type")

		if strings.Contains(contentType, "application/json") && len(body) > 0 {
			body = normalizeEnvelopeJSON(c, writer.Status(), body)
			original.Header().Set("Content-Length", strconv.Itoa(len(body)))
		}

		writer.flushBody(body)
	}
}

func normalizeEnvelopeJSON(c *gin.Context, status int, body []byte) []byte {
	trimmed := bytes.TrimSpace(body)
	if len(trimmed) == 0 || trimmed[0] != '{' {
		return body
	}

	decoder := json.NewDecoder(bytes.NewReader(trimmed))
	decoder.UseNumber()

	var payload map[string]any
	if err := decoder.Decode(&payload); err != nil {
		return body
	}

	success, hasSuccess := payload["success"].(bool)
	if !hasSuccess {
		success = status < 400
	}
	if status >= 400 {
		success = false
	}
	payload["success"] = success

	if _, ok := payload["data"]; !ok {
		payload["data"] = nil
	}

	requestID, _ := c.Get(RequestIDKey)
	requestIDValue, _ := requestID.(string)
	if requestIDValue != "" {
		payload["request_id"] = requestIDValue
	}

	rawMessage, _ := payload["message"].(string)

	if success {
		if _, ok := payload["message"]; !ok {
			payload["message"] = ""
		}
		if _, ok := payload["error"]; !ok {
			payload["error"] = nil
		}
	} else {
		detail := responseErrorDetail(payload["error"])
		code := responseErrorCode(c, status)
		payload["message"] = normalizeErrorMessage(status, rawMessage, detail)
		payload["error"] = code

		// Error validasi rutin (4xx tanpa detail internal) tidak perlu masuk log;
		// yang dicatat adalah gangguan server dan error dengan detail teknis.
		if status >= 500 || detail != "" {
			log.Printf(
				"[api-error] request_id=%s code=%s status=%d method=%s path=%s message=%q detail=%q",
				requestIDValue,
				code,
				status,
				c.Request.Method,
				c.Request.URL.Path,
				rawMessage,
				truncateForLog(detail, maxLoggedDetailLength),
			)
		}
	}

	encoded, err := json.Marshal(payload)
	if err != nil {
		return body
	}
	return encoded
}

// responseErrorCode membuat kode error yang stabil dan mudah dicari, misalnya
// "POST_COURSES_500". Handler bisa menentukan kode sendiri dengan
// c.Set("response_code", "KODE_KHUSUS").
func responseErrorCode(c *gin.Context, status int) string {
	if rawCode, ok := c.Get("response_code"); ok {
		if code, ok := rawCode.(string); ok && strings.TrimSpace(code) != "" {
			return strings.ToUpper(strings.TrimSpace(code))
		}
	}

	path := c.FullPath()
	if path == "" {
		path = c.Request.URL.Path
	}

	parts := make([]string, 0, 4)
	for _, segment := range strings.Split(path, "/") {
		segment = strings.TrimSpace(segment)
		if segment == "" || strings.HasPrefix(segment, ":") || strings.HasPrefix(segment, "*") {
			continue
		}
		if cleaned := sanitizeCodeSegment(segment); cleaned != "" {
			parts = append(parts, cleaned)
		}
	}

	method := strings.ToUpper(c.Request.Method)
	if len(parts) == 0 {
		return fmt.Sprintf("%s_%d", method, status)
	}
	return fmt.Sprintf("%s_%s_%d", method, strings.Join(parts, "_"), status)
}

func sanitizeCodeSegment(value string) string {
	var builder strings.Builder
	lastUnderscore := false

	for _, char := range value {
		isAlphaNumeric := (char >= 'a' && char <= 'z') ||
			(char >= 'A' && char <= 'Z') ||
			(char >= '0' && char <= '9')

		if isAlphaNumeric {
			builder.WriteRune(char)
			lastUnderscore = false
			continue
		}
		if !lastUnderscore {
			builder.WriteByte('_')
			lastUnderscore = true
		}
	}

	return strings.ToUpper(strings.Trim(builder.String(), "_"))
}

// responseErrorDetail mengambil detail teknis dari field `error` lama untuk
// dicatat di log. Nilai ini tidak pernah dikirim ke client.
func responseErrorDetail(value any) string {
	switch typed := value.(type) {
	case nil:
		return ""
	case string:
		return typed
	case json.Number:
		return typed.String()
	case error:
		return typed.Error()
	default:
		if reflect.ValueOf(typed).Kind() == reflect.Map || reflect.ValueOf(typed).Kind() == reflect.Slice {
			encoded, err := json.Marshal(typed)
			if err == nil {
				return string(encoded)
			}
		}
		return fmt.Sprint(typed)
	}
}

func truncateForLog(value string, maxLength int) string {
	if len(value) <= maxLength {
		return value
	}
	return value[:maxLength] + "...(truncated)"
}
