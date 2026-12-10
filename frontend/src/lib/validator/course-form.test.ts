import { describe, expect, it } from 'vitest'

import { EMPTY_COURSE_FORM_VALUES } from '@/lib/course-form/types'
import { getCourseFormValidationMessage } from './course-form'

const VALID_UID = '5f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f'

function buildValues(overrides: Partial<typeof EMPTY_COURSE_FORM_VALUES> = {}) {
  return {
    ...EMPTY_COURSE_FORM_VALUES,
    title: 'Kursus Contoh',
    description: 'Deskripsi kursus.',
    categoryUid: VALID_UID,
    courseTypeUid: VALID_UID,
    whatYouLearn: ['Poin pertama'],
    ...overrides,
  }
}

describe('getCourseFormValidationMessage', () => {
  it('memakai pesan yang jelas saat kategori belum dipilih', () => {
    expect(getCourseFormValidationMessage(buildValues({ categoryUid: '' }))).toBe(
      'Kategori kursus wajib dipilih',
    )
  })

  it('memakai pesan yang jelas saat tipe kursus belum dipilih', () => {
    expect(getCourseFormValidationMessage(buildValues({ courseTypeUid: '' }))).toBe(
      'Tipe kursus wajib dipilih',
    )
  })

  it('tidak menampilkan istilah UID pada pesan validasi', () => {
    const messages = [
      getCourseFormValidationMessage(buildValues({ categoryUid: '' })),
      getCourseFormValidationMessage(buildValues({ courseTypeUid: 'bukan-uid' })),
    ]

    for (const message of messages) {
      expect(message).not.toBeNull()
      expect(message?.toLowerCase()).not.toContain('uid')
      expect(message?.toLowerCase()).not.toContain('payload')
    }
  })

  it('menyebut semua isian yang kosong sekaligus', () => {
    const message = getCourseFormValidationMessage(
      buildValues({ categoryUid: '', courseTypeUid: '' }),
    )

    expect(message).toContain('Lengkapi form kursus:')
    expect(message).toContain('Kategori kursus wajib dipilih')
    expect(message).toContain('Tipe kursus wajib dipilih')
  })

  it('menyebut konteks kursus saat judul kosong', () => {
    expect(getCourseFormValidationMessage(buildValues({ title: '' }))).toBe(
      'Judul kursus wajib diisi',
    )
  })

  it('lolos untuk nilai form yang lengkap', () => {
    expect(getCourseFormValidationMessage(buildValues())).toBeNull()
  })
})
