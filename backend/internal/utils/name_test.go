package utils

import "testing"

func TestNormalizeDisplayName(t *testing.T) {
	cases := map[string]string{
		"fAJAR aZIZ kurniawan": "Fajar Aziz Kurniawan",
		"  fajar   aziz  ":     "Fajar Aziz",
		"Fajar Aziz Kurniawan": "Fajar Aziz Kurniawan",
		"budi":                 "Budi",
		"":                     "",
		"   ":                  "",
	}
	for input, want := range cases {
		if got := NormalizeDisplayName(input); got != want {
			t.Fatalf("NormalizeDisplayName(%q) = %q, want %q", input, got, want)
		}
	}
}
