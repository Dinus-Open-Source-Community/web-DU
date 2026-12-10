import { describe, expect, it } from 'vitest'

import { getOtpRetryAfter, parseResendCooldownSeconds } from './otp-cooldown'

describe('parseResendCooldownSeconds', () => {
  it('mengambil sisa detik dari pesan backend', () => {
    expect(parseResendCooldownSeconds('Harap tunggu 42 detik sebelum meminta kode baru')).toBe(42)
  })

  it('mengembalikan null saat pesan tidak memuat cooldown', () => {
    expect(parseResendCooldownSeconds('Gagal mengirim kode OTP.')).toBeNull()
  })
})

describe('getOtpRetryAfter', () => {
  it('membaca retry_after dari cause error axios', () => {
    const axiosError = {
      isAxiosError: true,
      response: { data: { data: { retry_after: 17 } } },
    }
    const wrapped = new Error('Harap tunggu 17 detik', { cause: axiosError })

    expect(getOtpRetryAfter(wrapped)).toBe(17)
  })

  it('mengembalikan null untuk error biasa', () => {
    expect(getOtpRetryAfter(new Error('gagal'))).toBeNull()
  })
})

