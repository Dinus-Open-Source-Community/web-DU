package service

import "testing"

func TestIsAllowedLessonImageExtension(t *testing.T) {
	allowed := []string{
		".jpg", ".jpeg", ".jpe", ".jfif", ".png", ".webp", ".gif",
		".JPG", ".JfIf",
	}
	for _, ext := range allowed {
		if !isAllowedLessonImageExtension(ext) {
			t.Errorf("extension %q should be allowed", ext)
		}
	}

	rejected := []string{"", ".heic", ".avif", ".svg", ".pdf", ".jpg.exe"}
	for _, ext := range rejected {
		if isAllowedLessonImageExtension(ext) {
			t.Errorf("extension %q should be rejected", ext)
		}
	}
}
