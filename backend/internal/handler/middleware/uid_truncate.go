package middleware

import (
	"strconv"
	"strings"

	"backend/internal/utils"

	"github.com/gin-gonic/gin"
)

// ShortenUIDsMiddleware memendekkan setiap nilai UUID standalone dalam body
// JSON response menjadi ShortUIDLength karakter pertama. UID yang muncul
// sebagai bagian dari string lain (URL/path filename) tidak terpengaruh.
//
// Middleware ini bekerja dengan cara:
//  1. Membungkus c.Writer dengan buffer.
//  2. Membiarkan handler menulis response seperti biasa (ke buffer).
//  3. Setelah handler selesai, jika Content-Type bertipe application/json,
//     body dimodifikasi via regex sebelum benar-benar dikirim ke client.
//  4. Tipe lain (file, redirect, image, dsb.) dilewatkan tanpa modifikasi.
func ShortenUIDsMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		original := c.Writer
		writer := newBodyBufferWriter(original)
		c.Writer = writer

		c.Next()

		body := writer.body.Bytes()
		contentType := original.Header().Get("Content-Type")

		if strings.Contains(contentType, "application/json") {
			body = utils.ShortenUIDsInJSON(body)
			original.Header().Set("Content-Length", strconv.Itoa(len(body)))
		}

		writer.flushBody(body)
	}
}
