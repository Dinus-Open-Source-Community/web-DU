package service

import (
	"encoding/json"
	"errors"
	"strings"
)

// lessonContentVariant is one delivery format kept alongside the active lesson
// content. Text content and video description are stored independently so a
// text/video switch never destroys the other variant.
type lessonContentVariant struct {
	ContentHTML   string `json:"contentHtml"`
	ContentFormat string `json:"contentFormat"`
	VideoURL      string `json:"videoUrl,omitempty"`
}

type lessonContentVariants struct {
	Text  *lessonContentVariant `json:"text,omitempty"`
	Video *lessonContentVariant `json:"video,omitempty"`
}

func normalizeLessonContentVariant(v *lessonContentVariant) *lessonContentVariant {
	if v == nil {
		return nil
	}

	format := strings.ToLower(strings.TrimSpace(v.ContentFormat))
	if format != "html" {
		format = "tiptap"
	}

	html := strings.TrimSpace(v.ContentHTML)
	if html == "" {
		html = "<p></p>"
	}

	return &lessonContentVariant{
		ContentHTML:   html,
		ContentFormat: format,
		VideoURL:      strings.TrimSpace(v.VideoURL),
	}
}

// normalizeLessonContentVariants validates and canonicalizes the optional
// content_variants payload. Nil/empty input clears the field.
func normalizeLessonContentVariants(value interface{}) (json.RawMessage, error) {
	if value == nil {
		return nil, nil
	}

	raw, err := json.Marshal(value)
	if err != nil {
		return nil, errors.New("invalid content_variants")
	}

	var parsed lessonContentVariants
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return nil, errors.New("invalid content_variants")
	}

	parsed.Text = normalizeLessonContentVariant(parsed.Text)
	parsed.Video = normalizeLessonContentVariant(parsed.Video)

	if parsed.Text == nil && parsed.Video == nil {
		return nil, nil
	}

	normalized, err := json.Marshal(parsed)
	if err != nil {
		return nil, err
	}
	return normalized, nil
}
