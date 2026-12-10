package service

import (
	"strings"
	"testing"
)

func TestGeneratePasswordResetTokenIsUniqueAndURLSafe(t *testing.T) {
	firstRaw, firstHash, err := generatePasswordResetToken()
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	secondRaw, secondHash, err := generatePasswordResetToken()
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}

	if firstRaw == secondRaw {
		t.Fatal("tokens must be unique")
	}
	if firstHash == secondHash {
		t.Fatal("token hashes must be unique")
	}
	if strings.ContainsAny(firstRaw, "+/=") {
		t.Fatalf("token must be URL-safe, got %q", firstRaw)
	}
}

func TestHashPasswordResetTokenIsDeterministic(t *testing.T) {
	raw, hash, err := generatePasswordResetToken()
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}

	if got := hashPasswordResetToken(raw); got != hash {
		t.Fatalf("hash mismatch: got %s want %s", got, hash)
	}
	if hashPasswordResetToken(raw+"x") == hash {
		t.Fatal("different tokens must produce different hashes")
	}
}
