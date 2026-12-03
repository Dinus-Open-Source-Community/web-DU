package entity

import (
	"time"

	"github.com/google/uuid"
)

// LessonAssignmentView mencatat bahwa student sudah membuka menu tugas.
// Satu student hanya punya satu record per tugas.
type LessonAssignmentView struct {
	Uid                 uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"uid"`
	LessonAssignmentUid uuid.UUID `gorm:"type:uuid;not null;uniqueIndex:uq_lesson_assignment_view_user,priority:1;index" json:"lesson_assignment_uid"`
	UserUid             uuid.UUID `gorm:"type:uuid;not null;uniqueIndex:uq_lesson_assignment_view_user,priority:2;index" json:"user_uid"`
	ViewedAt            time.Time `gorm:"autoCreateTime" json:"viewed_at"`
}

func (LessonAssignmentView) TableName() string {
	return "lesson_assignment_views"
}
