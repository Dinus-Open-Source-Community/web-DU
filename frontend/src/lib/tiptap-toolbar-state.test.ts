import { Editor } from '@tiptap/core'
import { describe, expect, it } from 'vitest'

import { createTiptapExtensions } from './tiptap-extensions'
import { selectTiptapToolbarState } from './tiptap-toolbar-state'

function makeEditor(content: string) {
  return new Editor({
    element: document.createElement('div'),
    extensions: createTiptapExtensions('test'),
    content,
  })
}

function activeAlignments(editor: Editor) {
  const state = selectTiptapToolbarState({ editor })
  return (['left', 'center', 'right', 'justify'] as const).filter(
    (align) =>
      (align === 'left' && state.isAlignLeft) ||
      (align === 'center' && state.isAlignCenter) ||
      (align === 'right' && state.isAlignRight) ||
      (align === 'justify' && state.isAlignJustify),
  )
}

describe('selectTiptapToolbarState alignment', () => {
  it('menandai satu perataan saja saat seluruh konten dipilih', () => {
    const editor = makeEditor(
      '<p>Paragraf pertama.</p><p style="text-align: right">Paragraf kedua.</p>',
    )

    editor.commands.selectAll()

    expect(activeAlignments(editor)).toEqual(['left'])
    editor.destroy()
  })

  it('mengikuti perataan blok pertama setelah seluruh konten diubah', () => {
    const editor = makeEditor('<p>Paragraf pertama.</p><p>Paragraf kedua.</p>')

    editor.commands.selectAll()
    editor.chain().setTextAlign('justify').run()

    expect(activeAlignments(editor)).toEqual(['justify'])
    editor.destroy()
  })
})
