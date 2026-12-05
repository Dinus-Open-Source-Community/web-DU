import { describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/core'

import { createTiptapExtensions } from '@/lib/tiptap-extensions'
import {
  isNearWhiteColor,
  parseCssColor,
  resetTiptapTextColor,
  stripNearWhiteTextColors,
  toColorInputValue,
} from './rich-text-color'

function makeEditor(content: string) {
  const element = document.createElement('div')
  document.body.appendChild(element)
  const editor = new Editor({
    element,
    extensions: createTiptapExtensions(),
    content,
  })
  return { editor, element }
}

describe('rich text color helpers', () => {
  it('detects near-white colors in various formats', () => {
    expect(isNearWhiteColor('#fff')).toBe(true)
    expect(isNearWhiteColor('#FFFFFF')).toBe(true)
    expect(isNearWhiteColor('#e5e7eb')).toBe(true)
    expect(isNearWhiteColor('rgb(255, 255, 255)')).toBe(true)
    expect(isNearWhiteColor('rgba(255,255,255,0.9)')).toBe(true)
    expect(isNearWhiteColor('hsl(0 0% 100%)')).toBe(true)
    expect(isNearWhiteColor('white')).toBe(true)

    expect(isNearWhiteColor('#111827')).toBe(false)
    expect(isNearWhiteColor('rgb(10, 132, 220)')).toBe(false)
    expect(isNearWhiteColor('transparent')).toBe(false)
  })

  it('converts arbitrary colors to a color input value', () => {
    expect(toColorInputValue('rgb(10, 132, 220)')).toBe('#0a84dc')
    expect(toColorInputValue('#111827')).toBe('#111827')
    expect(toColorInputValue(null)).toBe('#111827')
  })

  it('strips invisible text colors but keeps visible colors and other styles', () => {
    const html =
      '<p><span style="color: rgb(255, 255, 255); font-weight: 700">putih</span> <span style="color: #0a84dc">biru</span></p>'

    const result = stripNearWhiteTextColors(html)

    expect(result).not.toMatch(/color:\s*(?:rgb\(255|#fff)/i)
    expect(result).toContain('font-weight: 700')
    expect(result).toContain('color: #0a84dc')
  })

  it('parses rgb percentages and leaves unknown formats alone', () => {
    expect(parseCssColor('rgb(100% 0% 0%)')).toEqual({ r: 255, g: 0, b: 0 })
    expect(parseCssColor('var(--foreground)')).toBeNull()
  })
})

describe('resetTiptapTextColor', () => {
  it('clears white color in the whole block when the cursor is collapsed', () => {
    const { editor, element } = makeEditor(
      '<p><span style="color: #ffffff">teks putih</span></p>',
    )

    editor.commands.setTextSelection(editor.state.doc.firstChild!.nodeSize - 1)
    expect(resetTiptapTextColor(editor)).toBe(true)

    expect(editor.getHTML()).not.toMatch(/color:/i)

    editor.commands.insertContent(' baru')
    expect(editor.getHTML()).not.toMatch(/color:/i)

    editor.destroy()
    element.remove()
  })

  it('does not clear colors in other paragraphs', () => {
    const { editor, element } = makeEditor(
      '<p><span style="color: #0a84dc">biru</span></p><p><span style="color: #ffffff">putih</span></p>',
    )

    editor.commands.setTextSelection(editor.state.doc.content.size - 1)
    resetTiptapTextColor(editor)

    const html = editor.getHTML()
    expect(html).toContain('color: rgb(10, 132, 220)')
    expect(html).not.toMatch(/color:\s*rgb\(255,\s*255,\s*255\)/i)

    editor.destroy()
    element.remove()
  })

  it('clears color on an explicit selection only', () => {
    const { editor, element } = makeEditor(
      '<p><span style="color: #0a84dc">biru</span> <span style="color: #ffffff">putih</span></p>',
    )

    editor.commands.setTextSelection({ from: 6, to: 11 })
    resetTiptapTextColor(editor)

    const html = editor.getHTML()
    expect(html).toContain('color: rgb(10, 132, 220)')
    expect(html).not.toMatch(/color:\s*rgb\(255,\s*255,\s*255\)/i)

    editor.destroy()
    element.remove()
  })
})
