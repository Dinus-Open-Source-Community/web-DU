package service

import "testing"

func TestIsAllowedLessonAttachmentExtension(t *testing.T) {
	allowed := []string{
		".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
		".txt", ".csv", ".md", ".zip", ".rar", ".7z",
		".jpg", ".jpeg", ".png", ".webp", ".gif",
	}
	for _, ext := range allowed {
		if !isAllowedLessonAttachmentExtension(ext) {
			t.Errorf("extension %q should be allowed", ext)
		}
	}

	denied := []string{
		"", ".html", ".svg", ".js", ".exe", ".sh", ".php",
	}
	for _, ext := range denied {
		if isAllowedLessonAttachmentExtension(ext) {
			t.Errorf("extension %q should be rejected", ext)
		}
	}
}
