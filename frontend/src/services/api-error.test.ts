import { AxiosError } from 'axios'
import { describe, expect, it } from 'vitest'

import type { IResponse } from '@/lib/types/api'
import {
  DEFAULT_ERROR_MESSAGES,
  getApiErrorMessage,
  getApiRequestId,
  isConflictFromError,
  isUserFacingMessage,
  sanitizeApiMessage,
  unwrapApiResponse,
} from './api-error'
import { resolveActionError } from '@/lib/Message'

function axiosError(status?: number, data?: unknown, message = 'Request failed with status code 500') {
  const error = new AxiosError(message)
  if (status !== undefined) {
    error.response = {
      status,
      statusText: '',
      data,
      headers: {},
      config: {} as never,
    }
  }
  return error
}

describe('isUserFacingMessage', () => {
  it('menerima pesan pengguna berbahasa Indonesia', () => {
    expect(isUserFacingMessage('Kode redeem telah kedaluwarsa.')).toBe(true)
    expect(
      isUserFacingMessage('Anda sudah terdaftar aktif dalam kursus "React Dasar".'),
    ).toBe(true)
  })

  it('menolak pesan teknis dari backend', () => {
    expect(isUserFacingMessage('pq: duplicate key value violates unique constraint')).toBe(false)
    expect(isUserFacingMessage('You already submitted this assignment; use PUT /lessons/{id}')).toBe(false)
    expect(isUserFacingMessage('Invalid Authorization header format')).toBe(false)
    expect(isUserFacingMessage('what_you_learn must be a valid JSON array')).toBe(false)
    expect(isUserFacingMessage('Course not found')).toBe(false)
    expect(isUserFacingMessage('runtime error: nil pointer dereference')).toBe(false)
    expect(
      isUserFacingMessage('Kode redeem ini khusus untuk alamat email rahasia@contoh.com.'),
    ).toBe(false)
  })

  it('menerima pesan validasi panjang konten', () => {
    expect(
      isUserFacingMessage('Konten materi terlalu panjang (maksimal 500.000 karakter)'),
    ).toBe(true)
  })
})

describe('getApiErrorMessage', () => {
  it('tidak membocorkan pesan internal pada error 500', () => {
    const error = axiosError(500, {
      success: false,
      message: 'dial tcp 10.0.0.5:5432: connect: connection refused',
    })

    expect(getApiErrorMessage(error, 'Gagal memuat data.')).toBe(
      DEFAULT_ERROR_MESSAGES.serverError,
    )
  })

  it('menyembunyikan detail constraint database saat gagal membuat kursus', () => {
    const error = axiosError(500, {
      data: null,
      error: 'ERROR: duplicate key value violates unique constraint "uni_users_email_hash" (SQLSTATE 23505)',
      message: 'Failed to create course',
      success: false,
    })
    const fallback = 'Kursus gagal dibuat. Silakan coba lagi.'

    expect(getApiErrorMessage(error, fallback)).toBe(DEFAULT_ERROR_MESSAGES.serverError)
    expect(resolveActionError(error, fallback)).toBe(DEFAULT_ERROR_MESSAGES.serverError)
  })

  it('menampilkan pesan validasi lokal apa adanya', () => {
    const message = 'Konten materi terlalu panjang (maksimal 500.000 karakter)'

    expect(resolveActionError(new Error(message), 'Tugas gagal disimpan.')).toBe(message)
  })

  it('tidak pernah menampilkan pesan bawaan axios', () => {
    const error = axiosError(500, undefined, 'Request failed with status code 500')

    expect(getApiErrorMessage(error, 'Gagal menyimpan.')).toBe(
      DEFAULT_ERROR_MESSAGES.serverError,
    )
  })

  it('menyertakan kode laporan dari request_id pada error server', () => {
    const requestId = '8f14e45f-ceea-467a-8f0e-1234567890ab'
    const error = axiosError(500, {
      success: false,
      message: 'Server sedang mengalami gangguan. Coba lagi beberapa saat lagi.',
      error: 'POST_COURSES_500',
      request_id: requestId,
    })

    expect(getApiRequestId(error)).toBe(requestId)
    expect(getApiErrorMessage(error, 'Gagal menyimpan.')).toBe(
      `${DEFAULT_ERROR_MESSAGES.serverError} (Kode laporan: 8f14e45f)`,
    )
  })

  it('memakai pesan server yang aman pada error 400', () => {
    const error = axiosError(400, {
      success: false,
      message: 'Caption maksimal 200 karakter',
    })

    expect(getApiErrorMessage(error, 'Gagal menyimpan.')).toBe(
      'Caption maksimal 200 karakter',
    )
  })

  it('memakai fallback saat pesan server bersifat teknis', () => {
    const error = axiosError(400, {
      success: false,
      message: 'Invalid request body: json unmarshal failed',
    })

    expect(getApiErrorMessage(error, 'Gagal menyimpan.')).toBe('Gagal menyimpan.')
  })

  it('menampilkan pesan sesi berakhir pada 401 tanpa pesan server', () => {
    const error = axiosError(401, { success: false, message: 'Invalid credentials' })

    expect(getApiErrorMessage(error, 'Gagal masuk.')).toBe(
      DEFAULT_ERROR_MESSAGES.sessionExpired,
    )
  })

  it('menampilkan pesan jaringan saat server tidak merespons', () => {
    const error = axiosError(undefined, undefined, 'Network Error')

    expect(getApiErrorMessage(error, 'Gagal memuat.')).toBe(
      DEFAULT_ERROR_MESSAGES.networkError,
    )
  })

  it('menampilkan pesan timeout untuk request yang kedaluwarsa', () => {
    const error = new AxiosError('timeout of 10000ms exceeded', 'ECONNABORTED')

    expect(getApiErrorMessage(error, 'Gagal memuat.')).toBe(
      DEFAULT_ERROR_MESSAGES.requestTimeout,
    )
  })

  it('memakai pesan validasi lokal apa adanya', () => {
    expect(getApiErrorMessage(new Error('Judul tugas wajib diisi.'), 'Gagal.')).toBe(
      'Judul tugas wajib diisi.',
    )
  })

  it('menyembunyikan pesan error lokal yang teknis', () => {
    expect(
      getApiErrorMessage(new Error('Cannot read properties of undefined'), 'Gagal.'),
    ).toBe('Gagal.')
  })

  it('membaca error yang dibungkus dengan cause', () => {
    const error = new Error('Gagal menghapus modul', {
      cause: axiosError(500, { success: false, message: 'Failed to delete module' }),
    })

    expect(getApiErrorMessage(error, 'Gagal menghapus modul.')).toBe(
      DEFAULT_ERROR_MESSAGES.serverError,
    )
  })
})

describe('unwrapApiResponse', () => {
  it('menyembunyikan pesan backend yang teknis', () => {
    const response: IResponse<never> = {
      success: false,
      message: 'ERROR: duplicate key value violates unique constraint "users_email_key"',
    }

    expect(() => unwrapApiResponse(response, 'Gagal menyimpan data.')).toThrow(
      'Gagal menyimpan data.',
    )
  })

  it('memakai pesan backend yang aman', () => {
    const response: IResponse<never> = {
      success: false,
      message: 'Kursus untuk kode redeem ini belum dipublikasikan.',
    }

    expect(() => unwrapApiResponse(response, 'Gagal menukarkan kode redeem.')).toThrow(
      'Kursus untuk kode redeem ini belum dipublikasikan.',
    )
  })
})

describe('sanitizeApiMessage', () => {
  it('menolak nilai kosong dan bukan string', () => {
    expect(sanitizeApiMessage(undefined, 'fallback')).toBe('fallback')
    expect(sanitizeApiMessage('', 'fallback')).toBe('fallback')
  })
})

describe('isConflictFromError', () => {
  it('mendeteksi 409 pada error yang dibungkus', () => {
    const error = new Error('Gagal', {
      cause: axiosError(409, { success: false, message: 'Conflict' }),
    })

    expect(isConflictFromError(error)).toBe(true)
    expect(isConflictFromError(axiosError(400, {}))).toBe(false)
  })
})
