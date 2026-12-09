package service

import (
	"testing"

	"backend/internal/model/entity"
)

func TestResolveLessonStatus(t *testing.T) {
	t.Run("empty defaults to draft", func(t *testing.T) {
		got, err := resolveLessonStatus("")
		if err != nil || got != entity.LessonStatusDraft {
			t.Fatalf("got %q, err %v", got, err)
		}
	})

	t.Run("accepts all statuses case-insensitively", func(t *testing.T) {
		for input, want := range map[string]entity.LessonStatus{
			"draft":   entity.LessonStatusDraft,
			" TERBIT": entity.LessonStatusTerbit,
			"ditutup": entity.LessonStatusDitutup,
		} {
			got, err := resolveLessonStatus(input)
			if err != nil || got != want {
				t.Fatalf("%q: got %q, err %v", input, got, err)
			}
		}
	})

	t.Run("rejects unknown status", func(t *testing.T) {
		if _, err := resolveLessonStatus("arsip"); err == nil {
			t.Fatal("expected error for unknown status")
		}
	})
}

func TestLessonVisibilityByRole(t *testing.T) {
	t.Run("students only read published lessons", func(t *testing.T) {
		if !canReadLessonStatus(entity.StudentRole, entity.LessonStatusTerbit) {
			t.Fatal("student must read TERBIT lesson")
		}
		for _, status := range []entity.LessonStatus{
			entity.LessonStatusDraft,
			entity.LessonStatusDitutup,
		} {
			if canReadLessonStatus(entity.StudentRole, status) {
				t.Fatalf("student must not read %s lesson", status)
			}
		}
	})

	t.Run("staff read every lesson status", func(t *testing.T) {
		for _, role := range []entity.UserRole{
			entity.MentorRole,
			entity.AdminRole,
			entity.SuperAdminRole,
		} {
			for _, status := range []entity.LessonStatus{
				entity.LessonStatusDraft,
				entity.LessonStatusTerbit,
				entity.LessonStatusDitutup,
			} {
				if !canReadLessonStatus(role, status) {
					t.Fatalf("%s must read %s lesson", role, status)
				}
			}
		}
	})
}
