package service

import (
	"testing"

	"github.com/minio/minio-go/v7"
)

func TestIsValidFileObject(t *testing.T) {
	valid := []string{"a1b2.jpg", "folder/file.pdf", "cover-1.webp"}
	for _, value := range valid {
		if !isValidFileObject(value) {
			t.Fatalf("isValidFileObject(%q) = false, want true", value)
		}
	}

	invalid := []string{"", "../secret", "/etc/passwd", "a\x00b"}
	for _, value := range invalid {
		if isValidFileObject(value) {
			t.Fatalf("isValidFileObject(%q) = true, want false", value)
		}
	}
}

func TestFileContentTypeMenolakHTML(t *testing.T) {
	info := minio.ObjectInfo{ContentType: "text/html; charset=utf-8"}
	if got := fileContentType(info, "evil.html"); got != "application/octet-stream" {
		t.Fatalf("fileContentType() = %q, want application/octet-stream", got)
	}

	info = minio.ObjectInfo{ContentType: "image/jpeg"}
	if got := fileContentType(info, "foto.jpg"); got != "image/jpeg" {
		t.Fatalf("fileContentType() = %q, want image/jpeg", got)
	}
}
