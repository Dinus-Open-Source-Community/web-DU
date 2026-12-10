import { describe, expect, it } from 'vitest'

import {
  getLessonScheduleValidationError,
  isoToDatetimeLocalValue,
  isoToWallClockValue,
  normalizeLessonScheduleIso,
  wallClockValueToIso,
} from './datetime-local'
import {
  createLessonContentBaseline,
  isLessonContentChanged,
  isLessonContentEqual,
} from './lesson-content-equality'
import { editableLessonToPayloadInput } from './mappers'
import type { EditableLesson } from './types'

const baseLesson: EditableLesson = {
  id: 'lesson-1',
  uid: 'lesson-1',
  title: 'Lesson 1',
  order: 1,
  durationMinutes: 10,
  contentType: 'text',
  contentHtml: '<p>materi</p>',
  contentFormat: 'tiptap',
  start_time: '2026-10-18T04:00:00Z',
  end_time: '2026-10-18T06:00:00Z',
}

describe('lesson schedule', () => {
  it('detects a schedule change as a dirty lesson', () => {
    const baseline = createLessonContentBaseline(baseLesson)
    const edited = { ...baseLesson, start_time: '2026-10-18T05:00:00Z' }

    expect(isLessonContentEqual(baseLesson, edited)).toBe(false)
    expect(isLessonContentChanged(edited, baseline)).toBe(true)
  })

  it('carries the schedule into the lesson payload', () => {
    const payload = editableLessonToPayloadInput(baseLesson, 'module-1')

    expect(payload.start_time).toBe('2026-10-18T04:00:00.000Z')
    expect(payload.end_time).toBe('2026-10-18T06:00:00.000Z')
  })

  it('treats the backend zero time as an empty schedule', () => {
    expect(normalizeLessonScheduleIso('0001-01-01T00:00:00Z')).toBe('')
    expect(isoToDatetimeLocalValue('0001-01-01T00:00:00Z')).toBe('')
  })

  it('keeps the wall-clock value used by the mentor calendar', () => {
    expect(isoToWallClockValue('2026-10-18T04:00:00Z')).toBe('2026-10-18T04:00')
    expect(wallClockValueToIso('2026-10-18T04:00')).toBe(
      '2026-10-18T04:00:00.000Z',
    )
  })

  it('rejects an end time before the start time', () => {
    expect(
      getLessonScheduleValidationError(
        '2026-10-18T06:00:00Z',
        '2026-10-18T04:00:00Z',
      ),
    ).toBe('Waktu selesai harus setelah waktu mulai')
    expect(
      getLessonScheduleValidationError(
        '2026-10-18T04:00:00Z',
        '2026-10-18T06:00:00Z',
      ),
    ).toBeNull()
  })
})
