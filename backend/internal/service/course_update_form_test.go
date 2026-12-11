package service

import (
	"bytes"
	"mime/multipart"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

// Regresi: multipartFormHas dulu membaca c.Request.MultipartForm sebelum
// parsing, sehingga field form tidak pernah terdeteksi dan update dilewati.
func TestMultipartFormHasParsesFormFirst(t *testing.T) {
	gin.SetMode(gin.TestMode)

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	if err := writer.WriteField("title", "Judul Baru"); err != nil {
		t.Fatal(err)
	}
	if err := writer.WriteField("subtitle", ""); err != nil {
		t.Fatal(err)
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}

	request := httptest.NewRequest("PUT", "/courses/abc", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	ctx, _ := gin.CreateTestContext(httptest.NewRecorder())
	ctx.Request = request

	if !multipartFormHas(ctx, "title") {
		t.Fatal("title harus terdeteksi ada pada multipart form")
	}
	if !multipartFormHas(ctx, "subtitle") {
		t.Fatal("field dengan nilai kosong tetap harus terdeteksi ada")
	}
	if multipartFormHas(ctx, "slot") {
		t.Fatal("slot tidak dikirim, tidak boleh terdeteksi ada")
	}
}
