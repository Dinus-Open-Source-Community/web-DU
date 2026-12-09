package utils

import "testing"

func TestGetPublicURLMenggunakanProxyBackend(t *testing.T) {
	t.Setenv("BASE_URL", "https://example.com/api-dkelas/api/")

	got := GetPublicURL("courses", "cover 1.jpg")
	want := "https://example.com/api-dkelas/api/files/courses/cover%201.jpg"
	if got != want {
		t.Fatalf("GetPublicURL() = %q, want %q", got, want)
	}
}

func TestBucketAndObjectFromProxyURL(t *testing.T) {
	bucket, object, err := BucketAndObjectFromPublicURL(
		"https://example.com/api-dkelas/api/files/lesson-assignments/a1b2.pdf",
	)
	if err != nil {
		t.Fatalf("BucketAndObjectFromPublicURL() error = %v", err)
	}
	if bucket != "lesson-assignments" || object != "a1b2.pdf" {
		t.Fatalf("bucket/object = %q/%q, want lesson-assignments/a1b2.pdf", bucket, object)
	}
}
