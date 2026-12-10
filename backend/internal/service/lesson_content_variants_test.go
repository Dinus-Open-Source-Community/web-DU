package service

import (
	"encoding/json"
	"testing"
)

func TestNormalizeLessonContentVariants(t *testing.T) {
	t.Run("nil clears variants", func(t *testing.T) {
		got, err := normalizeLessonContentVariants(nil)
		if err != nil || got != nil {
			t.Fatalf("got %v, err %v", got, err)
		}
	})

	t.Run("normalizes both variants", func(t *testing.T) {
		raw, err := normalizeLessonContentVariants(map[string]any{
			"text": map[string]any{
				"contentHtml":   "  <p>materi</p>  ",
				"contentFormat": "HTML",
			},
			"video": map[string]any{
				"contentHtml":   "",
				"contentFormat": "unknown",
				"videoUrl":      " https://youtu.be/abc ",
			},
		})
		if err != nil {
			t.Fatal(err)
		}

		var got lessonContentVariants
		if err := json.Unmarshal(raw, &got); err != nil {
			t.Fatal(err)
		}

		if got.Text == nil || got.Text.ContentHTML != "<p>materi</p>" || got.Text.ContentFormat != "html" {
			t.Fatalf("unexpected text variant: %+v", got.Text)
		}
		if got.Video == nil || got.Video.ContentHTML != "<p></p>" || got.Video.ContentFormat != "tiptap" {
			t.Fatalf("unexpected video variant: %+v", got.Video)
		}
		if got.Video.VideoURL != "https://youtu.be/abc" {
			t.Fatalf("unexpected video url: %q", got.Video.VideoURL)
		}
	})

	t.Run("invalid payload", func(t *testing.T) {
		if _, err := normalizeLessonContentVariants("not-an-object"); err == nil {
			t.Fatal("expected error")
		}
	})
}
