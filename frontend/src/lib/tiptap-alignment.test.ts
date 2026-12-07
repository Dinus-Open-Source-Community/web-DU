import { Editor } from '@tiptap/core'
import { describe, expect, it } from 'vitest'

import { createTiptapExtensions } from './tiptap-extensions'
import { setTiptapAlignment } from './tiptap-alignment'

function makeEditor(content: string) {
  return new Editor({
    element: document.createElement('div'),
    extensions: createTiptapExtensions('test'),
    content,
  })
}

function findImagePos(editor: Editor): number {
  let pos = -1
  editor.state.doc.forEach((node, offset) => {
    if (node.type.name === 'image') pos = offset
  })
  return pos
}

function findTablePos(editor: Editor): number {
  let pos = -1
  editor.state.doc.forEach((node, offset) => {
    if (node.type.name === 'table') pos = offset
  })
  return pos
}

describe('setTiptapAlignment', () => {
  it('aligns a selected image node', () => {
    const editor = makeEditor(
      '<p>a</p><img src="https://example.com/foto.png"><p>b</p>',
    )
    editor.commands.setNodeSelection(findImagePos(editor))

    expect(setTiptapAlignment(editor, 'center')).toBe(true)
    expect(editor.getHTML()).toContain('data-align="center"')
    editor.destroy()
  })

  it('aligns a selected table node', () => {
    const editor = makeEditor(
      '<table><tbody><tr><td>A</td></tr></tbody></table>',
    )
    editor.commands.setNodeSelection(findTablePos(editor))

    expect(setTiptapAlignment(editor, 'right')).toBe(true)
    expect(editor.getHTML()).toContain('data-align="right"')
    editor.destroy()
  })

  it('falls back to TextAlign for paragraphs', () => {
    const editor = makeEditor('<p>teks</p>')
    editor.commands.setTextSelection(1)

    expect(setTiptapAlignment(editor, 'center')).toBe(true)
    expect(editor.getHTML()).toContain('text-align: center')
    editor.destroy()
  })
})
