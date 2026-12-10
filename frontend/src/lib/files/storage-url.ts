import { API_BASE_URL } from '@/services/axios'

import { normalizeAvatarDisplayUrl } from './avatar-display-url'

/** Host virtual Garage: <bucket>.web.garage.<domain> atau <bucket>.web.localhost. */
const GARAGE_VIRTUAL_HOST = /^([a-z0-9][a-z0-9-]*)\.web\.(?:garage\..+|localhost)$/i

/**
 * URL lama dari backend bisa menunjuk host Garage internal yang tidak bisa
 * dijangkau browser. Ubah ke proxy backend /files/<bucket>/<object>.
 * URL yang sudah publik/relatif dibiarkan apa adanya.
 */
export function normalizeStorageFileReference(
  reference?: string | null,
): string | null {
  const trimmed = reference?.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed
  }

  const apiBase = API_BASE_URL.replace(/\/+$/, '')
  if (trimmed.startsWith('/files/')) {
    return `${apiBase}${trimmed}`
  }
  if (trimmed.startsWith('files/')) {
    return `${apiBase}/${trimmed}`
  }
  if (trimmed.startsWith('/')) {
    // Sudah berupa path proxy (mis. /api-dkelas/api/files/...).
    return trimmed
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return trimmed
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return trimmed

  const hostMatch = parsed.hostname.match(GARAGE_VIRTUAL_HOST)
  if (!hostMatch) return trimmed

  const bucket = hostMatch[1]
  if (bucket.toLowerCase() === 'avatars') {
    return normalizeAvatarDisplayUrl(trimmed)
  }

  let objectKey: string
  try {
    objectKey = parsed.pathname
      .split('/')
      .filter(Boolean)
      .map((segment) => encodeURIComponent(decodeURIComponent(segment)))
      .join('/')
  } catch {
    return trimmed
  }
  if (!objectKey) return trimmed

  return `${API_BASE_URL.replace(/\/+$/, '')}/files/${encodeURIComponent(bucket)}/${objectKey}`
}
