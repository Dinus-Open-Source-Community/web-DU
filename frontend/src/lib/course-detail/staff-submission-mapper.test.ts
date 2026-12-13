import { describe, expect, it } from 'vitest'

import { mapStaffSubmission } from './staff-submission-mapper'
import type { ILessonDetailAssignment } from '@/lib/types/lesson'

const assignment: ILessonDetailAssignment = {
  uid: 'assignment-1',
  lesson_uid: 'lesson-1',
  title: 'Kuis 1',
  task_type: 'quiz',
  task_description: null,
  quiz_payload: {
    passingScore: 70,
    questions: [
      {
        id: 'q1',
        prompt: 'Ibu kota Indonesia?',
        options: [
          { id: 'a', label: 'Jakarta' },
          { id: 'b', label: 'Bandung' },
        ],
        correctOptionId: 'a',
      },
    ],
  },
  allow_file_submission: false,
  allow_plain_text_submission: false,
  allow_rich_text_submission: false,
  require_file_description: false,
  instruction_attachments: [],
  deadline_at: '',
  status: 'TERBIT',
  auto_close_after_deadline: false,
  allow_resubmit: false,
  max_resubmit_count: null,
  created_at: '',
  updated_at: '',
}

function mapWithAnswer(selectedOptionId: string) {
  return mapStaffSubmission(
    {
      uid: 'submission-1',
      quiz_answers: { q1: selectedOptionId },
      user: { uid: 'user-1', name: 'Budi' },
    },
    { lessonUid: 'lesson-1', lessonTitle: 'Lesson 1', moduleTitle: 'Modul 1', assignment },
  )
}

function firstQuizAnswer(submission: ReturnType<typeof mapWithAnswer>) {
  const block = submission?.contentBlocks[0]
  if (block?.type !== 'quiz') throw new Error('quiz block missing')
  return block.answers[0]!
}

describe('mapStaffSubmission quiz answers', () => {
  it('menandai jawaban benar', () => {
    const answer = firstQuizAnswer(mapWithAnswer('a'))

    expect(answer.isCorrect).toBe(true)
    expect(answer.correctLabel).toBe('Jakarta')
  })

  it('menandai jawaban salah dan menyertakan jawaban benar', () => {
    const answer = firstQuizAnswer(mapWithAnswer('b'))

    expect(answer.isCorrect).toBe(false)
    expect(answer.selectedLabel).toBe('Bandung')
    expect(answer.correctLabel).toBe('Jakarta')
  })
})
