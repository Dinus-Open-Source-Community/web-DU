package service

import (
	"encoding/json"
	"errors"
	"testing"

	"backend/internal/model/entity"
)

func TestValidateLessonPayloadRejectsYouTubeLive(t *testing.T) {
	err := validateLessonPayload(
		entity.LessonContentTypeVideo,
		nil,
		"https://www.youtube.com/live/abc123",
	)
	if !errors.Is(err, errYouTubeLiveVideo) {
		t.Fatalf("validateLessonPayload() = %v, want errYouTubeLiveVideo", err)
	}
}

func TestValidateLessonPayloadRejectsEmbeddedYouTubeLive(t *testing.T) {
	content, marshalErr := json.Marshal(map[string]any{
		"version":     2,
		"contentHtml": `<iframe src="https://www.youtube.com/live/abc123"></iframe>`,
		"contentType": "tiptap",
	})
	if marshalErr != nil {
		t.Fatal(marshalErr)
	}

	err := validateLessonPayload(entity.LessonContentTypeText, content, "")
	if !errors.Is(err, errYouTubeLiveVideo) {
		t.Fatalf("validateLessonPayload() = %v, want errYouTubeLiveVideo", err)
	}
}

func TestValidateLessonPayloadRejectsInvalidYouTube(t *testing.T) {
	err := validateLessonPayload(
		entity.LessonContentTypeVideo,
		nil,
		"https://vimeo.com/123456",
	)
	if err == nil {
		t.Fatal("validateLessonPayload() accepted non-YouTube video URL")
	}
}
