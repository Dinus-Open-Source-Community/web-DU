import { describe, expect, it } from 'vitest'
import {
  createAssignmentBaseline,
  createLessonContentBaseline,
  isAssignmentEqual,
  isLessonContentChanged,
  isLessonContentEqual,
  normalizeQuiz,
  normalizeRichText,
} from './lesson-content-equality'
import type { EditableLesson } from './types'

describe('normalizeRichText', () => {
  it('keeps whitespace inside pre', () => {
    const html = '<pre><code>  const a = 1\n\n\tconst b = 2  </code></pre>'
    expect(normalizeRichText(html)).toBe(html)
  })

  it('still normalizes whitespace outside pre', () => {
    expect(normalizeRichText('<p>a   b</p>')).toBe('<p>a b</p>')
  })

  it('detects indentation-only changes', () => {
    const a = normalizeRichText('<pre><code>a\n  b</code></pre>')
    const b = normalizeRichText('<pre><code>a\n    b</code></pre>')
    expect(a).not.toBe(b)
  })
})

describe('quiz option whitespace', () => {
  const quiz = {
    passingScore: 70,
    questions: [
      {
        id: 'q1',
        prompt: '<p>Pertanyaan</p>',
        options: [
          { id: 'a', label: 'Hello world ' },
          { id: 'b', label: 'Jawaban B' },
        ],
        correctOptionId: 'a',
        explanation: 'Penjelasan ',
      },
    ],
  }

  it('keeps spaces in option labels and explanation', () => {
    const normalized = normalizeQuiz(quiz)
    expect(normalized).toContain('"Hello world "')
    expect(normalized).toContain('"Penjelasan "')
  })

  it('treats a space-only edit as a real change', () => {
    const base: EditableLesson = {
      id: 'lesson-quiz',
      uid: 'lesson-quiz',
      title: 'Lesson quiz',
      order: 1,
      durationMinutes: 10,
      contentType: 'text',
      contentHtml: '<p>materi</p>',
      contentFormat: 'tiptap',
      homeworkType: 'quiz',
      homeworkQuiz: quiz,
    }
    const edited: EditableLesson = {
      ...base,
      homeworkQuiz: {
        ...quiz,
        questions: [
          {
            ...quiz.questions[0],
            options: [
              { id: 'a', label: 'Hello  world ' },
              { id: 'b', label: 'Jawaban B' },
            ],
          },
        ],
      },
    }

    expect(isAssignmentEqual(edited, base)).toBe(false)
    expect(createAssignmentBaseline(edited).homeworkQuizJson).not.toBe(
      createAssignmentBaseline(base).homeworkQuizJson,
    )
  })
})

describe('lesson content baseline', () => {
  const baseLesson: EditableLesson = {
    id: 'lesson-1',
    uid: 'lesson-1',
    title: 'Lesson 1',
    order: 1,
    durationMinutes: 10,
    contentType: 'text',
    contentHtml: '<p>materi</p>',
    contentFormat: 'tiptap',
    contentDrafts: {
      videoDescriptionHtml: '<p>deskripsi lama</p>',
      videoDescriptionFormat: 'tiptap',
      videoUrl: 'https://youtu.be/abc',
    },
  }

  it('detects a change in the inactive video variant', () => {
    const baseline = createLessonContentBaseline(baseLesson)
    const edited: EditableLesson = {
      ...baseLesson,
      contentDrafts: {
        ...baseLesson.contentDrafts,
        videoDescriptionHtml: '<p>deskripsi baru</p>',
      },
    }

    expect(isLessonContentChanged(edited, baseline)).toBe(true)
  })

  it('detects a format-only change in the inactive variant', () => {
    const baseline = createLessonContentBaseline(baseLesson)
    const edited: EditableLesson = {
      ...baseLesson,
      contentDrafts: {
        ...baseLesson.contentDrafts,
        videoDescriptionFormat: 'html',
      },
    }

    expect(isLessonContentChanged(edited, baseline)).toBe(true)
  })
})

describe('lesson status', () => {
  const lesson: EditableLesson = {
    id: 'lesson-status',
    uid: 'lesson-status',
    title: 'Lesson status',
    order: 1,
    durationMinutes: 10,
    status: 'DRAFT',
    contentType: 'text',
    contentHtml: '<p>materi</p>',
    contentFormat: 'tiptap',
  }

  it('detects a status change', () => {
    const baseline = createLessonContentBaseline(lesson)
    expect(isLessonContentChanged({ ...lesson, status: 'TERBIT' }, baseline)).toBe(true)
  })

  it('treats missing status as draft', () => {
    const withoutStatus: EditableLesson = { ...lesson, status: undefined }
    const baseline = createLessonContentBaseline(withoutStatus)
    expect(isLessonContentChanged(lesson, baseline)).toBe(false)
  })
})

describe('assignment title whitespace', () => {
  const lesson: EditableLesson = {
    id: 'lesson-title-space',
    uid: 'lesson-title-space',
    title: 'Lesson title',
    order: 1,
    durationMinutes: 10,
    contentType: 'text',
    contentHtml: '<p>materi</p>',
    homeworkTitle: 'Tugas',
  }

  it('treats a trailing space while typing as a real edit', () => {
    expect(isAssignmentEqual({ ...lesson, homeworkTitle: 'Tugas ' }, lesson)).toBe(false)
    expect(isAssignmentEqual({ ...lesson, homeworkTitle: 'Tugas bar u' }, lesson)).toBe(false)
  })
})

describe('lesson title', () => {
  const lesson: EditableLesson = {
    id: 'lesson-rename',
    uid: 'lesson-rename',
    title: 'Judul awal',
    order: 1,
    durationMinutes: 10,
    contentType: 'text',
    contentHtml: '<p>materi</p>',
    contentFormat: 'tiptap',
  }

  it('marks a rename as an unsaved change for the shared save button', () => {
    const baseline = createLessonContentBaseline(lesson)
    expect(isLessonContentChanged({ ...lesson, title: 'Judul baru' }, baseline)).toBe(true)
  })

  it('retains trailing spaces while the title is being edited', () => {
    const withTrailingSpace = { ...lesson, title: 'Judul awal ' }

    expect(isLessonContentEqual(withTrailingSpace, lesson)).toBe(false)
    expect(isLessonContentEqual(lesson, withTrailingSpace)).toBe(false)
  })

  it('ignores surrounding whitespace when calculating unsaved changes', () => {
    const baseline = createLessonContentBaseline(lesson)
    expect(isLessonContentChanged({ ...lesson, title: '  Judul awal  ' }, baseline)).toBe(false)
  })
})
