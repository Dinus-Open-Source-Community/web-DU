package entity

import (
	"encoding/json"
	"time"

	"backend/internal/utils"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type LessonContentType string

type LessonStatus string

const (
	LessonContentTypeText  LessonContentType = "text"
	LessonContentTypeVideo LessonContentType = "video"
)

const (
	LessonStatusDraft   LessonStatus = "DRAFT"
	LessonStatusTerbit  LessonStatus = "TERBIT"
	LessonStatusDitutup LessonStatus = "DITUTUP"
)

// Model Lesson Migrations
type Lesson struct {
	Uid         uuid.UUID         `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"uid"`
	ModuleUid   uuid.UUID         `gorm:"type:uuid;not null;index" json:"module_uid"`
	Title       string            `gorm:"type:varchar(200);not null" json:"title"`
	ContentType LessonContentType `gorm:"type:varchar(20);default:'text';not null" json:"content_type"`
	Content     json.RawMessage   `gorm:"type:jsonb" json:"content"` // JSONB stored as json.RawMessage
	// ContentVariants keeps the inactive delivery format (text body and video
	// description) so switching text/video does not destroy the other variant.
	ContentVariants json.RawMessage `gorm:"type:jsonb" json:"content_variants,omitempty"`
	VideoURL        string          `gorm:"type:varchar(255)" json:"video_url"`
	Status          LessonStatus    `gorm:"type:varchar(20);default:'DRAFT';not null" json:"status"`
	StartTime       time.Time       `json:"start_time"`
	EndTime         time.Time       `json:"end_time"`
	OrderIndex      int             `json:"order_index"`
	CreatedAt       time.Time       `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt       time.Time       `gorm:"autoUpdateTime" json:"updated_at"`

	// Relations
	Module     *Module           `gorm:"foreignKey:ModuleUid" json:"-"`
	Assignment *LessonAssignment `gorm:"foreignKey:LessonUid" json:"assignment,omitempty"`
}

// AfterFind otomatis mendekripsi judul lesson. Field content (jsonb), video_url,
// content_type, order_index, start_time/end_time, uid, dan timestamps tidak
// dienkripsi karena dibutuhkan apa adanya atau bukan data informatif sensitif.
func (l *Lesson) AfterFind(_ *gorm.DB) error {
	utils.DecryptFields(&l.Title)
	return nil
}

// BeforeSave otomatis mengenkripsi judul lesson (idempotent).
func (l *Lesson) BeforeSave(_ *gorm.DB) error {
	return utils.EncryptFieldsIfNeeded(&l.Title)
}

// AfterSave mengembalikan field model ke plaintext setelah simpan.
func (l *Lesson) AfterSave(_ *gorm.DB) error {
	utils.DecryptFields(&l.Title)
	return nil
}
