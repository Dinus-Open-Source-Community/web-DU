package service

import (
	"errors"
	"fmt"
	"testing"
)

func TestOTPRetryAfterReadsCooldown(t *testing.T) {
	err := fmt.Errorf("kirim OTP: %w", &OTPCooldownError{RemainingSeconds: 42})

	remaining, ok := OTPRetryAfter(err)
	if !ok {
		t.Fatal("expected cooldown error")
	}
	if remaining != 42 {
		t.Fatalf("expected 42 seconds, got %d", remaining)
	}
}

func TestOTPRetryAfterIgnoresOtherErrors(t *testing.T) {
	if _, ok := OTPRetryAfter(errors.New("smtp down")); ok {
		t.Fatal("non-cooldown error must not be treated as cooldown")
	}
}
