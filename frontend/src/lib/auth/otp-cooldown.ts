import { isAxiosError } from 'axios'

import type { IResponse } from '@/lib/types/api'

export const OTP_RESEND_COOLDOWN_SECONDS = 60

type OtpErrorData = {
  retry_after?: number
}

/** Sisa detik cooldown dari body error backend, jika ada. */
export function getOtpRetryAfter(error: unknown): number | null {
  let source: unknown = error

  for (let depth = 0; depth < 3 && source; depth += 1) {
    if (isAxiosError<IResponse<OtpErrorData>>(source)) {
      const retryAfter = source.response?.data?.data?.retry_after
      if (typeof retryAfter !== 'number' || !Number.isFinite(retryAfter)) return null

      const seconds = Math.ceil(retryAfter)
      return seconds > 0 ? seconds : null
    }

    source = source instanceof Error ? source.cause : null
  }

  return null
}

/** Fallback: baca "Harap tunggu N detik" dari pesan error. */
export function parseResendCooldownSeconds(message: string): number | null {
  const match = message.match(/(\d+)\s*detik/i)
  if (!match) return null

  const seconds = Number(match[1])
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null
}
