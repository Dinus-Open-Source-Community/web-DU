import { describe, expect, it } from 'vitest'

import { EMPTY_COURSE_FORM_VALUES } from '@/lib/course-form/types'
import { formValuesToUpdatePayload } from './mappers'

const BASE_VALUES = {
  ...EMPTY_COURSE_FORM_VALUES,
  title: 'Kursus Contoh',
  description: 'Deskripsi kursus.',
  categoryUid: '5f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f',
  courseTypeUid: '5f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f',
  whatYouLearn: ['Poin pertama'],
}

describe('formValuesToUpdatePayload', () => {
  it('mempertahankan slot yang diisi', () => {
    expect(formValuesToUpdatePayload({ ...BASE_VALUES, slot: 25 }).slot).toBe(25)
  })

  it('mengirim slot 0 saat slot dikosongkan agar kuota tereset', () => {
    expect(formValuesToUpdatePayload({ ...BASE_VALUES, slot: '' }).slot).toBe(0)
  })
})
