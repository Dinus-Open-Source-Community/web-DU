package service

import (
	"bytes"
	"errors"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"backend/internal/model/entity"

	"github.com/gin-gonic/gin"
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

func TestParseSubmissionUpsertRejectsOversizedBody(t *testing.T) {
	gin.SetMode(gin.TestMode)
	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)

	oversized := strings.Repeat("a", int(maxLessonAssignmentSubmissionRequestBytes)+1)
	ctx.Request = httptest.NewRequest(http.MethodPost, "/", strings.NewReader(`{"plain_text":"`+oversized+`"}`))
	ctx.Request.Header.Set("Content-Type", "application/json")

	_, err := parseSubmissionUpsert(ctx)

	var maxBytesErr *http.MaxBytesError
	if !errors.As(err, &maxBytesErr) {
		t.Fatalf("expected http.MaxBytesError for oversized body, got %v", err)
	}
}

func TestParseSubmissionUpsertRejectsOversizedMultipartBody(t *testing.T) {
	gin.SetMode(gin.TestMode)

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("file", "tugas.pdf")
	if err != nil {
		t.Fatalf("create multipart field: %v", err)
	}
	if _, err := part.Write(bytes.Repeat([]byte("a"), int(maxLessonAssignmentSubmissionRequestBytes)+1)); err != nil {
		t.Fatalf("write multipart file: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("close multipart writer: %v", err)
	}

	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)
	ctx.Request = httptest.NewRequest(http.MethodPost, "/", &body)
	ctx.Request.Header.Set("Content-Type", writer.FormDataContentType())

	_, err = parseSubmissionUpsert(ctx)

	var maxBytesErr *http.MaxBytesError
	if !errors.As(err, &maxBytesErr) {
		t.Fatalf("expected http.MaxBytesError for oversized multipart body, got %v", err)
	}
}

func TestParseSubmissionUpsertRejectsFileOverFiveMegabytes(t *testing.T) {
	gin.SetMode(gin.TestMode)

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("file", "tugas.pdf")
	if err != nil {
		t.Fatalf("create multipart field: %v", err)
	}
	if _, err := part.Write(bytes.Repeat([]byte("a"), int(maxLessonAssignmentSubmissionAttachmentBytes)+1)); err != nil {
		t.Fatalf("write multipart file: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("close multipart writer: %v", err)
	}

	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)
	ctx.Request = httptest.NewRequest(http.MethodPost, "/", &body)
	ctx.Request.Header.Set("Content-Type", writer.FormDataContentType())

	_, err = parseSubmissionUpsert(ctx)
	if !errors.Is(err, errLessonAssignmentSubmissionTooLarge) {
		t.Fatalf("expected file size error, got %v", err)
	}
}

func TestWriteSubmissionPayloadErrorReturns413ForOversizedFile(t *testing.T) {
	gin.SetMode(gin.TestMode)
	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)

	writeSubmissionPayloadError(ctx, errLessonAssignmentSubmissionTooLarge)

	if recorder.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected status 413, got %d", recorder.Code)
	}
	if !strings.Contains(recorder.Body.String(), lessonAssignmentSubmissionTooLargeMessage) {
		t.Fatalf("expected size message in body, got %s", recorder.Body.String())
	}
}

func TestWriteSubmissionPayloadErrorReturns413ForOversizedBody(t *testing.T) {
	gin.SetMode(gin.TestMode)
	recorder := httptest.NewRecorder()
	ctx, _ := gin.CreateTestContext(recorder)

	writeSubmissionPayloadError(ctx, &http.MaxBytesError{Limit: maxLessonAssignmentSubmissionRequestBytes})

	if recorder.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected status 413, got %d", recorder.Code)
	}
	if !strings.Contains(recorder.Body.String(), lessonAssignmentSubmissionTooLargeMessage) {
		t.Fatalf("expected size message in body, got %s", recorder.Body.String())
	}
}
