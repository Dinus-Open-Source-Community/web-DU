package utils

import (
	"testing"

	"github.com/google/uuid"
)

func TestParseObjectOwnerUID(t *testing.T) {
	owner := uuid.New()
	if got, ok := ParseObjectOwnerUID(owner.String() + "_" + uuid.New().String() + ".png"); !ok || got != owner {
		t.Fatalf("ParseObjectOwnerUID(prefix) = %v, %v; want %v, true", got, ok, owner)
	}

	legacy := []string{
		uuid.New().String() + ".png",
		"folder/" + owner.String() + "_file.png",
		"",
		"bukan-uuid_file.png",
	}
	for _, object := range legacy {
		if _, ok := ParseObjectOwnerUID(object); ok {
			t.Fatalf("ParseObjectOwnerUID(%q) ok = true, want false", object)
		}
	}
}
