import { describe, expect, it } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'

import { LESSON_ACCESS_COPY, lessonStatusFromError } from './lesson-access-state'

function axiosErrorWithPayload(payload: unknown) {
  return new AxiosError(
    'Request failed',
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status: 404,
      statusText: 'Not Found',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: payload,
    },
  )
}

describe('lessonStatusFromError', () => {
  it('membaca status materi dari payload 404', () => {
    const error = axiosErrorWithPayload({
      success: false,
      data: { status: 'DRAFT' },
    })

    expect(lessonStatusFromError(error)).toBe('DRAFT')
  })

  it('mengembalikan null bila status tidak ada', () => {
    expect(lessonStatusFromError(axiosErrorWithPayload({ success: false, data: null }))).toBeNull()
    expect(lessonStatusFromError(new Error('boom'))).toBeNull()
  })
})

describe('LESSON_ACCESS_COPY', () => {
  it('tidak memakai teks "tidak ditemukan" untuk materi draft', () => {
    expect(LESSON_ACCESS_COPY.draft.title).not.toMatch(/tidak ditemukan/i)
  })
})
