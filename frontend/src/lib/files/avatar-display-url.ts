import { API_BASE_URL } from '@/services/axios'

const GARAGE_WEB_HOST = /\.web\.garage\.[^/]+$/i
const GARAGE_LOCAL_HOST = /\.web\.localhost$/i

/**
 * Avatar lama tersimpan sebagai URL Garage internal
 * (mis. http://avatars.web.garage.localhost:3902/<uuid>.png) yang tidak bisa
 * dijangkau browser pengguna. Arahkan ke proxy backend GET /avatars/:object.
 */
export function normalizeAvatarDisplayUrl(src?: string | null): string | null {
  const trimmed = src?.trim()
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return trimmed ?? null

  try {
    const url = new URL(trimmed)
    if (!GARAGE_WEB_HOST.test(url.hostname) && !GARAGE_LOCAL_HOST.test(url.hostname)) {
      return trimmed
    }

    const objectName = url.pathname.split('/').filter(Boolean).pop()
    if (!objectName) return trimmed

    return `${API_BASE_URL}/avatars/${encodeURIComponent(objectName)}`
  } catch {
    return trimmed
  }
}
