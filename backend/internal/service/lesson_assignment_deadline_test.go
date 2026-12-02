package service

import (
	"testing"
	"time"

	"backend/internal/model/entity"
)

func TestAssertAssignmentAcceptsSubmissionAllowsLateSubmission(t *testing.T) {
	assignment := entity.LessonAssignment{
		Status:     entity.LessonAssignmentStatusTerbit,
		DeadlineAt: time.Now().Add(-48 * time.Hour),
	}

	if err := assertAssignmentAcceptsSubmission(&assignment, time.Now()); err != nil {
		t.Fatalf("expected late submission to be accepted, got %v", err)
	}
}

func TestAssertAssignmentAcceptsSubmissionRejectsClosedAssignment(t *testing.T) {
	assignment := entity.LessonAssignment{
		Status:     entity.LessonAssignmentStatusDitutup,
		DeadlineAt: time.Now().Add(48 * time.Hour),
	}

	if err := assertAssignmentAcceptsSubmission(&assignment, time.Now()); err == nil {
		t.Fatal("expected closed assignment to be rejected")
	}
}
