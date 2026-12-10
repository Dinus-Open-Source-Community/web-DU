import { API_BASE_URL } from '@/services/axios'

import { normalizeStorageFileReference } from './storage-url'
import type { ParsedProtectedFile } from './types'

/** Bucket ini memang publik; render URL langsung, tanpa fetch blob. */
const PUBLIC_FILE_BUCKETS = new Set(['courses', 'galleries', 'avatars'])

const encodeObjectPath = (objectPath: string) =>
  objectPath.split('/').map(encodeURIComponent).join('/')

function getApiUrl() {
  const fallbackOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
  return new URL(API_BASE_URL, fallbackOrigin)
}

function isPassThroughReference(reference: string) {
  const trimmed = reference.trim()
  if (!trimmed) return true
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return true
  if (trimmed.startsWith('/Logo') || trimmed === '/Logo.svg') return true
  // Legacy default avatar path (asset removed); keep pass-through so it is not fetched as protected.
  if (trimmed.startsWith('/pinguin') || trimmed === '/pinguin.png') return true
  return false
}

/**
 * Hanya URL yang berasal dari backend (VITE_BACKEND_URL) yang boleh di-fetch.
 * URL eksternal (pravatar, unsplash, placeholder, dll.) → null (pass-through).
 */
function extractBackendFilesPathname(
  reference: string,
  apiOrigin: string,
  apiBasePath: string,
): string | null {
  const trimmed = reference.trim()

  if (trimmed.startsWith('/files/')) {
    return trimmed
  }

  // URL relatif dengan prefix API (mis. /api-dkelas/api/files/...).
  if (trimmed.startsWith('/')) {
    const filesIndex = trimmed.indexOf('/files/')
    if (filesIndex >= 0) return trimmed.slice(filesIndex)
  }

  if (trimmed.startsWith('files/')) {
    return `/${trimmed}`
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    return null
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.origin !== apiOrigin) return null

    let pathname = parsed.pathname
    // Backend bisa mengembalikan URL absolut dengan prefix API
    // (mis. /api-dkelas/api/files/courses/...).
    if (apiBasePath && pathname.startsWith(`${apiBasePath}/files/`)) {
      pathname = pathname.slice(apiBasePath.length)
    }
    if (!pathname.startsWith('/files/')) return null
    return `${pathname}${parsed.search}`
  } catch {
    return null
  }
}

function parseFilesPathname(pathname: string): ParsedProtectedFile | null {
  const segments = pathname.replace(/^\/files\//, '').split('/').filter(Boolean)
  if (segments.length < 2) return null

  const bucket = decodeURIComponent(segments[0] ?? '')
  const objectKey = segments
    .slice(1)
    .map((segment) => decodeURIComponent(segment))
    .join('/')

  if (!bucket || !objectKey) return null

  return {
    source: '',
    bucket,
    objectKey,
    requestPath: `/files/${encodeObjectPath(bucket)}/${encodeObjectPath(objectKey)}`,
  }
}

export function parseProtectedFileReference(
  fileReference: string,
): ParsedProtectedFile | null {
  const trimmedReference = fileReference.trim()
  if (!trimmedReference || isPassThroughReference(trimmedReference)) {
    return null
  }

  // URL Garage lama dinormalkan dulu ke proxy /files/... agar tetap bisa dibaca.
  const normalizedReference =
    normalizeStorageFileReference(trimmedReference) ?? trimmedReference
  const apiUrl = getApiUrl()
  const apiBasePath = apiUrl.pathname.replace(/\/+$/, '')
  const filesPathname = extractBackendFilesPathname(
    normalizedReference,
    apiUrl.origin,
    apiBasePath,
  )
  if (!filesPathname) return null

  const parsed = parseFilesPathname(filesPathname)
  if (!parsed || PUBLIC_FILE_BUCKETS.has(parsed.bucket.toLowerCase())) {
    return null
  }

  return {
    ...parsed,
    source: trimmedReference,
  }
}

export function isResolvableProtectedFileReference(
  fileReference: string | null | undefined,
) {
  if (!fileReference?.trim()) return false
  return parseProtectedFileReference(fileReference) !== null
}
