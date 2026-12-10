package middleware

import (
	"bytes"
	"net/http"

	"github.com/gin-gonic/gin"
)

// bodyBufferWriter menahan seluruh body response agar middleware bisa
// memodifikasi JSON sebelum dikirim ke client.
type bodyBufferWriter struct {
	gin.ResponseWriter
	body       *bytes.Buffer
	statusCode int
	wroteCode  bool
	size       int
}

func newBodyBufferWriter(w gin.ResponseWriter) *bodyBufferWriter {
	return &bodyBufferWriter{
		ResponseWriter: w,
		body:           &bytes.Buffer{},
		statusCode:     http.StatusOK,
	}
}

func (w *bodyBufferWriter) WriteHeader(code int) {
	w.statusCode = code
	w.wroteCode = true
}

// WriteHeaderNow ditahan; status code asli ditulis setelah body dimodifikasi.
func (w *bodyBufferWriter) WriteHeaderNow() {
	w.wroteCode = true
}

func (w *bodyBufferWriter) Write(data []byte) (int, error) {
	n, err := w.body.Write(data)
	w.size += n
	return n, err
}

func (w *bodyBufferWriter) WriteString(s string) (int, error) {
	n, err := w.body.WriteString(s)
	w.size += n
	return n, err
}

// Status mengembalikan status code yang konsisten dengan body.
func (w *bodyBufferWriter) Status() int {
	if w.wroteCode {
		return w.statusCode
	}
	return w.ResponseWriter.Status()
}

func (w *bodyBufferWriter) Size() int {
	return w.size
}

func (w *bodyBufferWriter) Written() bool {
	return w.wroteCode || w.size > 0
}

// flushBody menulis status code dan body yang sudah dimodifikasi ke writer asli.
func (w *bodyBufferWriter) flushBody(body []byte) {
	if w.wroteCode {
		w.ResponseWriter.WriteHeader(w.statusCode)
	}
	if len(body) > 0 {
		_, _ = w.ResponseWriter.Write(body)
	}
}
