package utils

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// NormalizeDisplayName menyeragamkan nama tampilan: semua huruf kecil, lalu
// huruf pertama tiap kata dijadikan kapital.
// Contoh: "fAJAR aZIZ kurniawan" -> "Fajar Aziz Kurniawan".
func NormalizeDisplayName(name string) string {
	words := strings.Fields(strings.ToLower(strings.TrimSpace(name)))
	for i, word := range words {
		words[i] = capitalizeFirstRune(word)
	}
	return strings.Join(words, " ")
}

func capitalizeFirstRune(word string) string {
	if word == "" {
		return word
	}
	r, size := utf8.DecodeRuneInString(word)
	if r == utf8.RuneError {
		return word
	}
	return string(unicode.ToUpper(r)) + word[size:]
}
