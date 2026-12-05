import type { Editor } from '@tiptap/core'

/** Warna teks yang tidak terbaca di atas permukaan putih. */
const NEAR_WHITE_THRESHOLD = 224
const FALLBACK_TEXT_COLOR = '#111827'

type Rgb = { r: number; g: number; b: number }

function parseUnitChannel(raw: string, max: number) {
  const value = raw.trim()
  if (!value) return null
  const parsed = value.endsWith('%')
    ? (Number.parseFloat(value) / 100) * max
    : Number.parseFloat(value)
  if (!Number.isFinite(parsed)) return null
  return Math.min(max, Math.max(0, parsed))
}

function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const s = saturation / 100
  const l = lightness / 100
  const chroma = (1 - Math.abs(2 * l - 1)) * s
  const sector = ((hue % 360) + 360) % 360 / 60
  const x = chroma * (1 - Math.abs((sector % 2) - 1))

  let rgb: [number, number, number]
  if (sector < 1) rgb = [chroma, x, 0]
  else if (sector < 2) rgb = [x, chroma, 0]
  else if (sector < 3) rgb = [0, chroma, x]
  else if (sector < 4) rgb = [0, x, chroma]
  else if (sector < 5) rgb = [x, 0, chroma]
  else rgb = [chroma, 0, x]

  const match = l - chroma / 2
  return {
    r: Math.round((rgb[0] + match) * 255),
    g: Math.round((rgb[1] + match) * 255),
    b: Math.round((rgb[2] + match) * 255),
  }
}

export function parseCssColor(value: string | null | undefined): Rgb | null {
  if (!value) return null
  const color = value.trim().toLowerCase()
  if (!color || color === 'transparent' || color === 'currentcolor') return null

  const hex = /^#([0-9a-f]{3,8})$/.exec(color)
  if (hex) {
    const digits = hex[1]
    if (digits.length === 3 || digits.length === 4) {
      return {
        r: Number.parseInt(digits[0] + digits[0], 16),
        g: Number.parseInt(digits[1] + digits[1], 16),
        b: Number.parseInt(digits[2] + digits[2], 16),
      }
    }
    if (digits.length === 6 || digits.length === 8) {
      return {
        r: Number.parseInt(digits.slice(0, 2), 16),
        g: Number.parseInt(digits.slice(2, 4), 16),
        b: Number.parseInt(digits.slice(4, 6), 16),
      }
    }
    return null
  }

  const rgb = /^rgba?\(([^)]+)\)$/.exec(color)
  if (rgb) {
    const parts = rgb[1].split(/[,\s/]+/).filter(Boolean)
    if (parts.length < 3) return null
    const r = parseUnitChannel(parts[0], 255)
    const g = parseUnitChannel(parts[1], 255)
    const b = parseUnitChannel(parts[2], 255)
    return r === null || g === null || b === null ? null : { r, g, b }
  }

  const hsl = /^hsla?\(([^)]+)\)$/.exec(color)
  if (hsl) {
    const parts = hsl[1].split(/[,\s/]+/).filter(Boolean)
    if (parts.length < 3) return null
    const hue = Number.parseFloat(parts[0])
    const saturation = Number.parseFloat(parts[1])
    const lightness = Number.parseFloat(parts[2])
    if (![hue, saturation, lightness].every(Number.isFinite)) return null
    return hslToRgb(hue, saturation, lightness)
  }

  if (color === 'white') return { r: 255, g: 255, b: 255 }
  return null
}

/** True untuk putih atau abu-abu sangat terang yang tak terbaca di kertas putih. */
export function isNearWhiteColor(value: string | null | undefined): boolean {
  const rgb = parseCssColor(value)
  if (!rgb) return false
  return (
    rgb.r >= NEAR_WHITE_THRESHOLD &&
    rgb.g >= NEAR_WHITE_THRESHOLD &&
    rgb.b >= NEAR_WHITE_THRESHOLD
  )
}

/** Nilai aman untuk `<input type="color">` (harus hex). */
export function toColorInputValue(value: string | null | undefined): string {
  const rgb = parseCssColor(value)
  if (!rgb) return FALLBACK_TEXT_COLOR
  return `#${[rgb.r, rgb.g, rgb.b]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

function stripInvisibleColorFromStyle(style: string): string {
  return style
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => {
      if (!declaration) return false
      const [property, ...rest] = declaration.split(':')
      if (property.trim().toLowerCase() !== 'color') return true
      return !isNearWhiteColor(rest.join(':'))
    })
    .join('; ')
}

/** Buang warna teks nyaris putih dari HTML yang masuk (paste / konten tersimpan). */
export function stripNearWhiteTextColors(html: string): string {
  if (typeof DOMParser === 'undefined' || !html.trim()) return html
  if (!/color\s*:/i.test(html)) return html

  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  for (const element of Array.from(doc.body.querySelectorAll<HTMLElement>('[style]'))) {
    const style = element.getAttribute('style')
    if (!style) continue
    const nextStyle = stripInvisibleColorFromStyle(style)
    if (nextStyle === style) continue
    if (nextStyle) element.setAttribute('style', nextStyle)
    else element.removeAttribute('style')
  }
  return doc.body.innerHTML
}

/**
 * Reset warna untuk seleksi, atau seluruh blok teks saat kursor collapsed.
 * `unsetColor` bawaan hanya membersihkan stored marks, sehingga teks putih di
 * sekitar kursor tetap diwarisi saat user mengetik lagi.
 */
export function resetTiptapTextColor(editor: Editor): boolean {
  const { selection } = editor.state

  if (!selection.empty) {
    return editor.chain().focus(undefined, { scrollIntoView: false }).unsetColor().run()
  }

  const { $from } = selection
  const blockStart = $from.start()
  const blockEnd = $from.end()

  if (blockStart >= blockEnd) {
    return editor.chain().focus(undefined, { scrollIntoView: false }).unsetColor().run()
  }

  return editor
    .chain()
    .focus(undefined, { scrollIntoView: false })
    .setTextSelection({ from: blockStart, to: blockEnd })
    .unsetColor()
    .setTextSelection(selection.from)
    .run()
}
