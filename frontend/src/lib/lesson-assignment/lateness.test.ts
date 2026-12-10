import { describe, expect, it } from 'vitest'

import { formatLateDuration, getSubmissionLateness } from './lateness'

const deadline = '2026-12-01T10:00:00Z'

describe('formatLateDuration', () => {
  it('formats days and hours', () => {
    expect(formatLateDuration((2 * 24 + 3) * 60 * 60 * 1000)).toBe('2 hari 3 jam')
  })

  it('formats hours and minutes', () => {
    expect(formatLateDuration((3 * 60 + 20) * 60 * 1000)).toBe('3 jam 20 menit')
  })

  it('formats minutes only', () => {
    expect(formatLateDuration(45 * 60 * 1000)).toBe('45 menit')
  })

  it('reports under a minute', () => {
    expect(formatLateDuration(30 * 1000)).toBe('kurang dari 1 menit')
  })
})

describe('getSubmissionLateness', () => {
  it('returns not late when submitted before the deadline', () => {
    expect(getSubmissionLateness(deadline, '2026-12-01T09:59:00Z')).toEqual({
      isLate: false,
      lateMs: 0,
      label: null,
    })
  })

  it('accepts a submission exactly at the deadline', () => {
    expect(getSubmissionLateness(deadline, deadline).isLate).toBe(false)
  })

  it('marks a submission after the deadline with the duration', () => {
    expect(getSubmissionLateness(deadline, '2026-12-02T13:30:00Z')).toEqual({
      isLate: true,
      lateMs: 27.5 * 60 * 60 * 1000,
      label: 'Terlambat 1 hari 3 jam',
    })
  })

  it('is not late when either timestamp is invalid', () => {
    expect(getSubmissionLateness('', '2026-12-02T13:30:00Z').isLate).toBe(false)
    expect(getSubmissionLateness(deadline, 'invalid').isLate).toBe(false)
  })
})
