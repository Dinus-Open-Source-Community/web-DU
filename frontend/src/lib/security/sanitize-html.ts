import DOMPurify from 'isomorphic-dompurify'
import type { Config } from 'dompurify'

import {
  resolveSafeEmbedUrl,
  resolveSafeExternalHref,
  resolveSafeImageSrc,
} from '@/lib/security/safe-external-url'
import { isNearWhiteColor } from '@/lib/rich-text-color'

const RICH_TEXT_ALLOWED_TAGS = [
  'a',
  'blockquote',
  'br',
  'code',
  'col',
  'colgroup',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'iframe',
  'img',
  'li',
  'mark',
  'ol',
  'p',
  'pre',
  's',
  'span',
  'strong',
  'sub',
  'sup',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
] as const

const RICH_TEXT_ALLOWED_ATTR = [
  'allow',
  'allowfullscreen',
  'alt',
  'class',
  'colspan',
  'colwidth',
  'data-align',
  'data-code-title',
  'data-youtube-video',
  'frameborder',
  'height',
  'href',
  'referrerpolicy',
  'rel',
  'rowspan',
  'src',
  'start',
  'style',
  'target',
  'title',
  'type',
  'width',
] as const

const INLINE_ALLOWED_TAGS = ['a', 'b', 'br', 'em', 'i', 'p', 'span', 'strong', 'u'] as const
const INLINE_ALLOWED_ATTR = ['class', 'href', 'rel', 'target', 'title'] as const

const SAFE_STYLE_PROPERTIES = new Set([
  'height',
  'max-width',
  'min-width',
  'text-align',
  'width',
])

const SAFE_STYLE_VALUE =
  /^(?:\d+(?:\.\d+)?(?:px|%|rem|em)|auto|left|right|center|justify|fit-content)$/i

const SAFE_COLOR_VALUE =
  /^(?:#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\(\s*[\d.%\s,/]+\)|hsla?\(\s*[\d.%\s,/]+\)|[a-z]{3,20})$/i

const SAFE_FONT_FAMILY_VALUE = /^[\w\s,'"-]{1,120}$/

function sanitizeStyleDeclaration(property: string, value: string): string | null {
  const name = property.toLowerCase()

  if (name === 'color') {
    // Teks putih di kertas putih tidak terlihat; paksa kembali ke warna default.
    if (!SAFE_COLOR_VALUE.test(value) || isNearWhiteColor(value)) return null
    return `${name}: ${value}`
  }

  if (name === 'background-color') {
    return SAFE_COLOR_VALUE.test(value) ? `${name}: ${value}` : null
  }

  if (name === 'font-family') {
    return SAFE_FONT_FAMILY_VALUE.test(value) ? `${name}: ${value}` : null
  }

  if (!SAFE_STYLE_PROPERTIES.has(name) || !SAFE_STYLE_VALUE.test(value)) return null
  return `${name}: ${value}`
}

/** Hanya izinkan properti style yang dipakai untuk teks, media, dan tabel. */
function sanitizeStyleValue(style: string): string {
  return style
    .split(';')
    .map((declaration) => {
      const [property, ...rest] = declaration.split(':')
      const value = rest.join(':').trim()
      if (!property.trim() || !value) return null
      return sanitizeStyleDeclaration(property.trim(), value)
    })
    .filter((declaration): declaration is string => Boolean(declaration))
    .join('; ')
}

let uriSanitizerHookInstalled = false

function ensureUriSanitizerHook() {
  if (uriSanitizerHookInstalled) return
  uriSanitizerHookInstalled = true

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.hasAttribute('href')) {
      const safeHref = resolveSafeExternalHref(node.getAttribute('href') ?? '')
      if (safeHref) {
        node.setAttribute('href', safeHref)
        if (node.getAttribute('target') === '_blank') {
          node.setAttribute('rel', 'noopener noreferrer')
        }
      } else {
        node.removeAttribute('href')
      }
    }

    if (node.tagName === 'IMG' && node.hasAttribute('src')) {
      const safeSrc = resolveSafeImageSrc(node.getAttribute('src') ?? '')
      if (safeSrc) {
        node.setAttribute('src', safeSrc)
      } else {
        node.removeAttribute('src')
      }
    }

    if (node.tagName === 'IFRAME') {
      const safeSrc = resolveSafeEmbedUrl(node.getAttribute('src') ?? '')
      if (safeSrc) {
        node.setAttribute('src', safeSrc)
      } else {
        node.removeAttribute('src')
      }
    }

    if (node.hasAttribute('style')) {
      const safeStyle = sanitizeStyleValue(node.getAttribute('style') ?? '')
      if (safeStyle) {
        node.setAttribute('style', safeStyle)
      } else {
        node.removeAttribute('style')
      }
    }
  })
}

function sanitize(html: string, config: Config) {
  if (!html.trim()) return ''
  ensureUriSanitizerHook()
  return DOMPurify.sanitize(html, config)
}

/** TipTap / lesson / submission HTML from API. */
export function sanitizeRichHtml(html: string) {
  return sanitize(html, {
    ALLOWED_TAGS: [...RICH_TEXT_ALLOWED_TAGS],
    ALLOWED_ATTR: [...RICH_TEXT_ALLOWED_ATTR],
    ALLOW_DATA_ATTR: false,
  })
}

/** Short payment instruction snippets. */
export function sanitizeInlineHtml(html: string) {
  return sanitize(html, {
    ALLOWED_TAGS: [...INLINE_ALLOWED_TAGS],
    ALLOWED_ATTR: [...INLINE_ALLOWED_ATTR],
    ALLOW_DATA_ATTR: false,
  })
}
