import { isAxiosError, type AxiosError } from 'axios'
import type { IResponse } from '@/lib/types/api'

export type AppErrorSource = AxiosError<IResponse<never>> | Error

/**
 * Pesan umum yang aman ditampilkan ke pengguna.
 * Pesan ini tidak boleh berisi detail teknis dari server (SQL, stack trace, path API, dsb).
 */
export const DEFAULT_ERROR_MESSAGES = {
  networkError: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda, lalu coba lagi.',
  serverError: 'Server sedang mengalami gangguan. Coba lagi beberapa saat lagi.',
  requestTimeout: 'Permintaan memakan waktu terlalu lama. Coba lagi.',
  sessionExpired: 'Sesi Anda sudah berakhir. Silakan masuk lagi.',
  forbidden: 'Anda tidak memiliki akses untuk tindakan ini.',
  notFound: 'Data yang Anda cari tidak ditemukan.',
  tooManyRequests: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
} as const

const MAX_USER_MESSAGE_LENGTH = 240

/**
 * Pola pesan teknis yang tidak boleh tampil di UI.
 * Sumbernya bisa dari `err.Error()` di backend, pesan bawaan axios, atau path API.
 */
const TECHNICAL_MESSAGE_PATTERNS: RegExp[] = [
  /https?:\/\//i,
  /\{[^}]*\}/,
  /\/[a-z][a-z0-9_-]*\//i,
  /\.go:\d+/,
  /[a-z0-9]+_[a-z0-9_]+/i,
  /\b(status code|network error|failed to fetch|timeout of|econn\w*|etimedout|enotfound|socket hang up|dial tcp|connection refused|connection reset|no such host|broken pipe)\b/i,
  /\b(sql|gorm|pq:|pgx|mysql|postgres|garage|minio|bucket|redis|panic|goroutine|stack trace|constraint|duplicate key|deadlock|foreign key|nil pointer|undefined|not found|json|unmarshal|marshal|uid|uuid|role|user|database|db|field|generate|retrieve|create|update|insert|select|fetch|payload|endpoint|transaksi|enkripsi|encrypt|hash)\b/i,
  /[\w.+-]+@[\w-]+\.[\w.]+/,
  /^\s*(invalid|failed|error|unable|cannot|can't|bad request|internal server|unauthorized|forbidden|access denied|missing|required|unexpected|something went wrong|permission denied)\b/i,
  /^[a-z0-9_.-]+$/i,
  /\berror\b/i,
]

/**
 * Pesan hanya ditampilkan jika mengandung kata umum bahasa Indonesia.
 * Ini menyaring pesan teknis berbahasa Inggris dari server.
 */
const INDONESIAN_MARKERS =
  /\b(tidak|bukan|belum|sudah|telah|gagal|berhasil|silakan|coba|wajib|harus|dapat|bisa|hanya|anda|kamu|ini|itu|yang|untuk|dari|pada|dengan|atau|dan|akan|sedang|terjadi|terlalu|panjang|minimal|maksimal|salah|benar|kosong|penuh|tersedia|ditemukan|digunakan|dipakai|ditolak|berakhir|kedaluwarsa|masuk|keluar|kirim|simpan|hapus|ubah|buat|ambil|muat|buka|tutup|pilih|unggah|berkas|akun|pengguna|kursus|materi|tugas|peran|penilaian|jadwal|tanggal|waktu|batas|kuota|peserta|siswa)\b/i

const ERROR_MESSAGE_BY_STATUS: Record<number, string> = {
  401: DEFAULT_ERROR_MESSAGES.sessionExpired,
  403: DEFAULT_ERROR_MESSAGES.forbidden,
  404: DEFAULT_ERROR_MESSAGES.notFound,
  408: DEFAULT_ERROR_MESSAGES.requestTimeout,
  429: DEFAULT_ERROR_MESSAGES.tooManyRequests,
}

/**
 * Cek apakah pesan dari server layak ditampilkan ke pengguna.
 * Pesan teknis, pesan bahasa Inggris mentah, dan pesan yang terlalu panjang ditolak.
 */
export function isUserFacingMessage(value: unknown): value is string {
  if (typeof value !== 'string') return false

  const trimmed = value.trim()
  if (!trimmed || trimmed.length > MAX_USER_MESSAGE_LENGTH) return false
  if (!INDONESIAN_MARKERS.test(trimmed)) return false

  return !TECHNICAL_MESSAGE_PATTERNS.some((pattern) => pattern.test(trimmed))
}

export function coerceAppError(error: unknown): AppErrorSource | null {
  if (!error) return null
  if (isAxiosError(error) || error instanceof Error) return error
  return null
}

export function resolveAppErrorSource(error: unknown): AppErrorSource | null {
  if (!error) return null

  if (error instanceof Error) {
    const cause = error.cause
    if (isAxiosError(cause) || cause instanceof Error) {
      return cause
    }
  }

  if (isAxiosError(error) || error instanceof Error) {
    return error
  }

  return null
}

/** Status HTTP dari sebuah error, termasuk error yang dibungkus dengan `cause`. */
export function getApiErrorStatus(error: unknown): number | null {
  const source = resolveAppErrorSource(error)
  return source && isAxiosError(source) ? source.response?.status ?? null : null
}

/** ID request dari backend, dipakai untuk melaporkan error ke developer. */
export function getApiRequestId(error: unknown): string | null {
  const source = resolveAppErrorSource(error)
  if (!source || !isAxiosError<IResponse<never>>(source)) return null

  const requestId = source.response?.data?.request_id
  return typeof requestId === 'string' && requestId.trim() ? requestId.trim() : null
}

const loggedApiErrors = new WeakSet<object>()

/** Catat detail teknis error ke console saat development, lengkap dengan request_id. */
function logApiErrorForDevelopers(error: AxiosError<IResponse<never>>) {
  if (!import.meta.env.DEV || !error.response) return
  if (loggedApiErrors.has(error)) return
  loggedApiErrors.add(error)

  const data = error.response.data
  console.error('[api-error]', {
    requestId: data?.request_id,
    status: error.response.status,
    code: data?.error,
    method: error.config?.method?.toUpperCase(),
    url: error.config?.url,
    backendMessage: data?.message,
  })
}

export function isForbiddenFromError(error: unknown): boolean {
  return getApiErrorStatus(error) === 403
}

export function isConflictFromError(error: unknown): boolean {
  return getApiErrorStatus(error) === 409
}

/**
 * Ubah error apa pun menjadi pesan yang aman untuk pengguna.
 * Detail teknis dari backend tidak pernah ditampilkan.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback: string,
  options?: { statusMessages?: Partial<Record<number, string>> },
): string {
  const source = resolveAppErrorSource(error)

  if (!source) return fallback

  if (!isAxiosError<IResponse<never>>(source)) {
    return isUserFacingMessage(source.message) ? source.message.trim() : fallback
  }

  const response = source.response
  if (!response) {
    if (source.code === 'ECONNABORTED' || source.code === 'ETIMEDOUT') {
      return DEFAULT_ERROR_MESSAGES.requestTimeout
    }
    return DEFAULT_ERROR_MESSAGES.networkError
  }

  logApiErrorForDevelopers(source)

  const serverMessage = response.data?.message

  if (response.status >= 500) {
    const baseMessage = isUserFacingMessage(serverMessage)
      ? serverMessage.trim()
      : DEFAULT_ERROR_MESSAGES.serverError
    const requestId = getApiRequestId(source)
    return requestId
      ? `${baseMessage} (Kode laporan: ${requestId.slice(0, 8)})`
      : baseMessage
  }

  if (isUserFacingMessage(serverMessage)) {
    return serverMessage.trim()
  }

  return options?.statusMessages?.[response.status] ?? ERROR_MESSAGE_BY_STATUS[response.status] ?? fallback
}

export function isNotFoundApiError(error: unknown): boolean {
  return getApiErrorStatus(error) === 404
}

export function isForbiddenApiError(error: unknown): boolean {
  return getApiErrorStatus(error) === 403
}

/** Ambil pesan dari body respons API hanya jika aman untuk ditampilkan. */
export function sanitizeApiMessage(value: unknown, fallback: string): string {
  return isUserFacingMessage(value) ? value.trim() : fallback
}

export function unwrapApiResponse<T>(response: IResponse<T>, fallbackMessage: string): T {
  if (response.success === false || response.data == null) {
    throw new Error(sanitizeApiMessage(response.message, fallbackMessage))
  }

  return response.data
}

/** Untuk endpoint yang sukses tanpa `data` (mis. DELETE), cukup periksa `success`. */
export function assertApiSuccess(response: IResponse<unknown>, fallbackMessage: string): void {
  if (response.success === false) {
    throw new Error(sanitizeApiMessage(response.message, fallbackMessage))
  }
}

export async function withApiErrorHandling<T>(
  operation: () => Promise<T>,
  fallbackMessage: string,
): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    throw new Error(getApiErrorMessage(error, fallbackMessage), { cause: error })
  }
}

export type { AxiosError }
