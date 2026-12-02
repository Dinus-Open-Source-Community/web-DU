package service

import (
	"mime/multipart"
	"strings"
	"testing"

	"backend/internal/model/entity"
)

func TestSubmissionFileSizeLimit(t *testing.T) {
	assignment := &entity.LessonAssignment{
		TaskType:            entity.LessonAssignmentTaskTypeText,
		AllowFileSubmission: true,
	}
	atLimit := &submissionPayload{
		File: &multipart.FileHeader{
			Filename: "tugas.pdf",
			Size:     maxLessonAssignmentSubmissionAttachmentBytes,
		},
	}

	if err := validateSubmissionAgainstAssignment(assignment, atLimit, nil); err != nil {
		t.Fatalf("file at 5 MiB limit should be accepted, got %v", err)
	}

	overLimit := &submissionPayload{
		File: &multipart.FileHeader{
			Filename: "tugas.pdf",
			Size:     maxLessonAssignmentSubmissionAttachmentBytes + 1,
		},
	}

	err := validateSubmissionAgainstAssignment(assignment, overLimit, nil)
	if err == nil || !strings.Contains(err.Error(), "5 MB") {
		t.Fatalf("expected 5 MB size error, got %v", err)
	}
}
