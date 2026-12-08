package database

import (
	"fmt"
	"log"

	"backend/internal/model/entity"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// ResetCourseProgress deletes every progress marker that belongs to a course:
// lesson readings, assignment views, submissions, and submission attempts.
// Enrollment.progress is reset to zero as well. This is used when a course is
// unpublished so students start from zero after it becomes ACTIVE again.
func ResetCourseProgress(tx *gorm.DB, courseUID uuid.UUID) error {
	enrollmentUIDs := tx.Model(&entity.Enrollment{}).
		Select("uid").
		Where("course_uid = ?", courseUID)

	submissionUIDs := tx.Model(&entity.LessonAssignmentSubmission{}).
		Select("lesson_assignment_submissions.uid").
		Joins("JOIN lesson_assignments ON lesson_assignments.uid = lesson_assignment_submissions.lesson_assignment_uid").
		Joins("JOIN lessons ON lessons.uid = lesson_assignments.lesson_uid").
		Joins("JOIN modules ON modules.uid = lessons.module_uid").
		Where("modules.course_uid = ?", courseUID)

	assignmentUIDs := tx.Model(&entity.LessonAssignment{}).
		Select("lesson_assignments.uid").
		Joins("JOIN lessons ON lessons.uid = lesson_assignments.lesson_uid").
		Joins("JOIN modules ON modules.uid = lessons.module_uid").
		Where("modules.course_uid = ?", courseUID)

	if err := tx.Where("lesson_assignment_submission_uid IN (?)", submissionUIDs).
		Delete(&entity.LessonAssignmentSubmissionAttempt{}).Error; err != nil {
		return err
	}
	if err := tx.Where("uid IN (?)", submissionUIDs).
		Delete(&entity.LessonAssignmentSubmission{}).Error; err != nil {
		return err
	}
	if err := tx.Where("lesson_assignment_uid IN (?)", assignmentUIDs).
		Delete(&entity.LessonAssignmentView{}).Error; err != nil {
		return err
	}
	if err := tx.Where("enrollment_uid IN (?)", enrollmentUIDs).
		Delete(&entity.LessonReading{}).Error; err != nil {
		return err
	}

	return tx.Model(&entity.Enrollment{}).
		Where("course_uid = ?", courseUID).
		Update("progress", 0).Error
}

// ResetAllCourseProgress menghapus SELURUH penanda progres belajar di database:
// submission attempt, submission, assignment view, dan lesson reading. Semua
// enrollments.progress direset ke 0. Operasi ini permanen dan dipakai sekali
// saat pembersihan data production yang terlanjur melihat materi DRAFT.
func ResetAllCourseProgress(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		deletes := []struct {
			name  string
			model any
		}{
			{"submission attempt", &entity.LessonAssignmentSubmissionAttempt{}},
			{"submission", &entity.LessonAssignmentSubmission{}},
			{"assignment view", &entity.LessonAssignmentView{}},
			{"lesson reading", &entity.LessonReading{}},
		}
		for _, item := range deletes {
			result := tx.Session(&gorm.Session{AllowGlobalUpdate: true}).Delete(item.model)
			if result.Error != nil {
				return fmt.Errorf("gagal menghapus %s: %w", item.name, result.Error)
			}
			log.Printf("[Reset] %s dihapus: %d", item.name, result.RowsAffected)
		}

		result := tx.Model(&entity.Enrollment{}).
			Where("progress <> 0").
			Update("progress", 0)
		if result.Error != nil {
			return fmt.Errorf("gagal reset progress enrollment: %w", result.Error)
		}
		log.Printf("[Reset] enrollment progress direset: %d", result.RowsAffected)
		return nil
	})
}

// ResetDraftCourseProgress clears progress for every DRAFT course at startup.
// Students must not keep progress from a course that has never been published.
func ResetDraftCourseProgress(db *gorm.DB) {
	var courseUIDs []uuid.UUID
	if err := db.Model(&entity.Course{}).
		Where("status = ?", entity.CourseStatusDraft).
		Pluck("uid", &courseUIDs).Error; err != nil {
		log.Printf("[Warning] Gagal memuat kursus DRAFT untuk reset progress: %v", err)
		return
	}
	if len(courseUIDs) == 0 {
		return
	}

	if err := db.Transaction(func(tx *gorm.DB) error {
		for _, courseUID := range courseUIDs {
			if err := ResetCourseProgress(tx, courseUID); err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		log.Printf("[Warning] Gagal reset progress kursus DRAFT: %v", err)
		return
	}

	log.Printf("[Info] Progress %d kursus DRAFT direset ke nol", len(courseUIDs))
}
