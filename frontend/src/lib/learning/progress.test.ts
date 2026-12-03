import { describe, expect, it } from 'vitest'

import { formatLearningProgressLabel, toLearningProgressPercent } from './progress'

describe('toLearningProgressPercent', () => {
  it('mengubah fraksi 0–1 menjadi persen', () => {
    expect(toLearningProgressPercent(0.5)).toBe(50)
    expect(toLearningProgressPercent(1)).toBe(100)
  })

  it('membiarkan nilai yang sudah dalam persen', () => {
    expect(toLearningProgressPercent(75)).toBe(75)
  })

  it('menjepit nilai di luar rentang dan menangani nilai kosong', () => {
    expect(toLearningProgressPercent(120)).toBe(100)
    expect(toLearningProgressPercent(-1)).toBe(0)
    expect(toLearningProgressPercent(null)).toBe(0)
  })
})

describe('formatLearningProgressLabel', () => {
  it('memakai skala yang sama untuk fraksi dan persen', () => {
    expect(formatLearningProgressLabel(0.5)).toBe('50.00%')
    expect(formatLearningProgressLabel(50)).toBe('50.00%')
  })
})
