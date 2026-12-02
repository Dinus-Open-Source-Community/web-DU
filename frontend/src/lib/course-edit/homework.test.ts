import { describe, expect, it } from 'vitest'

import { applyHomeworkFromAssignment } from './homework'
import { createAssignmentBaseline, isAssignmentChanged } from './lesson-content-equality'
import type { EditableLesson } from './types'

function lesson(): EditableLesson {
  return {
    id: 'lesson-1',
    title: 'Lesson asli',
    order: 1,
    durationMinutes: 10,
    contentType: 'text',
    contentHtml: '<p>Materi</p>',
    hasHomework: true,
    homeworkTitle: 'Judul hasil edit',
    homeworkAssignmentUid: 'assignment-1',
    homeworkType: 'quiz',
    homeworkDescriptionHtml: '<p>Instruksi hasil edit</p>',
    homeworkQuiz: {
      passingScore: 90,
      questions: [
        {
          id: 'q1',
          prompt: '<p>Soal hasil edit</p>',
          options: [{ id: 'a', label: 'A' }],
          correctOptionId: 'a',
        },
      ],
    },
  }
}

describe('applyHomeworkFromAssignment tanpa assignment', () => {
  it('membuang seluruh field draft hasil edit', () => {
    const restored = applyHomeworkFromAssignment(lesson(), null)

    expect(restored.hasHomework).toBe(false)
    expect(restored.homeworkAssignmentUid).toBeNull()
    expect(restored.homeworkTitle).toBe('Lesson asli')
    expect(restored.homeworkType).toBe('text')
    expect(restored.homeworkDescriptionHtml).toBe('<p></p>')
    expect(restored.homeworkQuiz?.questions).toEqual([])
  })

  it('menghasilkan baseline yang tidak dirty terhadap hasil restore', () => {
    const restored = applyHomeworkFromAssignment(lesson(), null)
    const baseline = createAssignmentBaseline(restored)

    expect(isAssignmentChanged(restored, baseline)).toBe(false)
  })
})
