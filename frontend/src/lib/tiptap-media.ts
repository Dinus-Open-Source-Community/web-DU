import type { Content, Editor } from '@tiptap/core'

import { isResolvableProtectedFileReference } from '@/lib/files/parse-protected-file-reference'
import { normalizeStorageFileReference } from '@/lib/files/storage-url'
import { resolveSafeExternalHref, resolveSafeImageSrc } from '@/lib/security/safe-external-url'
import type { SavedTextSelection } from '@/lib/tiptap-selection'
import { restoreTextSelection } from '@/lib/tiptap-selection'

export type TiptapMediaKind = 'link' | 'image' | 'youtube'

const PLACEHOLDER_LINK_PREFIXES = ['https://', 'http://'] as const

/** Normalize user input for lesson editor media (http(s), /files/, files/). */
export function normalizeTiptapMediaUrl(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return trimmed
  if (trimmed.startsWith('files/')) return `/${trimmed}`
  return trimmed
}

export function isPlaceholderLinkUrl(input: string): boolean {
  const trimmed = input.trim()
  return PLACEHOLDER_LINK_PREFIXES.some((prefix) => trimmed === prefix)
}

const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{6,}$/

function isYoutubeHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return (
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host === 'youtube-nocookie.com' ||
    host.endsWith('.youtube-nocookie.com')
  )
}

function parseYoutubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase()

  if (host === 'youtu.be') {
    return url.pathname.split('/').filter(Boolean)[0] ?? null
  }

  if (url.pathname === '/watch') {
    return url.searchParams.get('v')
  }

  const pathMatch = url.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/)
  return pathMatch?.[1] ?? null
}

/** True untuk URL live YouTube (`youtube.com/live/...`). */
export function isYoutubeLiveUrl(input: string): boolean {
  const s = normalizeTiptapMediaUrl(input)
  if (!s) return false
  try {
    const u = new URL(s)
    return isYoutubeHost(u.hostname) && /^\/live(?:\/|$)/.test(u.pathname)
  } catch {
    return false
  }
}

export function normalizeYoutubeWatchUrl(input: string): string | null {
  const s = normalizeTiptapMediaUrl(input)
  if (!s) return null
  try {
    const u = new URL(s)
    if (!isYoutubeHost(u.hostname)) return s

    const id = parseYoutubeVideoId(u)
    if (!id || !YOUTUBE_VIDEO_ID_REGEX.test(id)) return null

    // URL /live/ tidak boleh dipakai sebagai video lesson/embed.
    if (/^\/live(?:\/|$)/.test(u.pathname)) return null

    return `https://www.youtube.com/watch?v=${id}`
  } catch {
    return null
  }
}

export function getYoutubeEmbedUrl(input: string): string | null {
  const normalized = normalizeYoutubeWatchUrl(input)
  if (!normalized) return null
  try {
    const u = new URL(normalized)
    if (!isYoutubeHost(u.hostname)) return null
    const id = u.searchParams.get('v')
    return id ? `https://www.youtube.com/embed/${id}` : null
  } catch {
    return null
  }
}

export function isValidHttpUrl(input: string): boolean {
  return resolveSafeExternalHref(normalizeTiptapMediaUrl(input)) !== null
}

export function validateMediaUrl(kind: TiptapMediaKind, input: string): string | null {
  const trimmed = normalizeTiptapMediaUrl(input)
  if (!trimmed) {
    const label =
      kind === 'image' ? 'URL gambar' : kind === 'youtube' ? 'URL video YouTube' : 'URL tautan'
    return `${label} wajib diisi.`
  }
  if (kind === 'link' && isPlaceholderLinkUrl(trimmed)) {
    return 'Masukkan URL tautan yang valid (http/https).'
  }

  switch (kind) {
    case 'link':
      return resolveSafeExternalHref(trimmed) ? null : 'Masukkan URL tautan yang valid (http/https).'
    case 'image':
      return resolveSafeImageSrc(trimmed) ? null : 'Masukkan URL gambar yang valid (http/https atau /files/...).'
    case 'youtube':
      if (isYoutubeLiveUrl(trimmed)) {
        return 'Video live YouTube tidak didukung. Gunakan rekaman video biasa.'
      }
      return getYoutubeEmbedUrl(trimmed) ? null : 'URL YouTube tidak valid.'
    default:
      return null
  }
}

export function insertTiptapLink(
  editor: Editor,
  rawUrl: string,
  savedSelection?: SavedTextSelection | null,
): boolean {
  const href = normalizeTiptapMediaUrl(rawUrl)
  if (!resolveSafeExternalHref(href)) return false

  restoreTextSelection(editor, savedSelection)

  const { empty } = editor.state.selection
  if (empty) {
    return editor
      .chain()
      .focus()
      .insertContent({
        type: 'text',
        text: href,
        marks: [{ type: 'link', attrs: { href } }],
      })
      .run()
  }

  return editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
}

/**
 * Sisipkan media setelah posisi seleksi saat ini. `insertContent`/`setImage`
 * mengganti node yang sedang terpilih, sehingga menyisipkan media baru saat
 * media lama terpilih akan menghapus media lama. `insertContentAt(to)` selalu
 * menambah node baru di belakang seleksi.
 */
function insertMediaBlock(editor: Editor, content: Content): boolean {
  return editor
    .chain()
    .focus()
    .insertContentAt(editor.state.selection.to, content)
    .run()
}

export function insertTiptapImage(editor: Editor, rawUrl: string): boolean {
  const src =
    normalizeStorageFileReference(normalizeTiptapMediaUrl(rawUrl)) ??
    normalizeTiptapMediaUrl(rawUrl)
  if (!resolveSafeImageSrc(src)) return false

  return insertMediaBlock(editor, {
    type: 'image',
    attrs: {
      src,
      alt: isResolvableProtectedFileReference(src) ? 'Gambar lesson' : '',
    },
  })
}

export function insertTiptapYoutube(editor: Editor, rawUrl: string): boolean {
  const normalized = normalizeYoutubeWatchUrl(rawUrl)
  if (!normalized) return false
  return insertMediaBlock(editor, { type: 'youtube', attrs: { src: normalized } })
}
