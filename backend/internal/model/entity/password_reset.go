package entity

import (
	"time"

	"github.com/google/uuid"
)

// PasswordResetRequest merepresentasikan permintaan atur ulang kata sandi
// lewat tautan sekali pakai yang dikirim ke email pengguna.
type PasswordResetRequest struct {
	ID        uint       `gorm:"primaryKey" json:"id"`
	UserUID   uuid.UUID  `gorm:"type:uuid;index;not null" json:"user_uid"`
	TokenHash string     `gorm:"type:varchar(255);uniqueIndex;not null" json:"-"`
	ExpiresAt time.Time  `gorm:"not null;index" json:"expires_at"`
	UsedAt    *time.Time `json:"used_at"`
	CreatedAt time.Time  `gorm:"autoCreateTime" json:"created_at"`
}
