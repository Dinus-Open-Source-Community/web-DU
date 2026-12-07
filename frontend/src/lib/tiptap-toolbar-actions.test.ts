import { Editor } from '@tiptap/core'
import { describe, expect, it } from 'vitest'

import { createTiptapExtensions } from './tiptap-extensions'
import { shouldShowTiptapBubbleMenu } from './tiptap-toolbar-actions'

function makeEditor(content: string) {
  return new Editor({
    element: document.createElement('div'),
    extensions: createTiptapExtensions('test'),
    content,
  })
}

function selectionOf(editor: Editor) {
  const { from, to } = editor.state.selection
  return { from, to }
}

describe('shouldShowTiptapBubbleMenu', () => {
  it('menampilkan menu floating saat gambar terpilih', () => {
    const editor = makeEditor(
      '<p>a</p><img src="https://example.com/foto.png"><p>b</p>',
    )

    let imagePos = -1
    editor.state.doc.forEach((node, offset) => {
      if (node.type.name === 'image') imagePos = offset
    })
    editor.commands.setNodeSelection(imagePos)

    expect(
      shouldShowTiptapBubbleMenu({ editor, ...selectionOf(editor) }),
    ).toBe(true)
    editor.destroy()
  })

  it('menampilkan menu floating saat video terpilih', () => {
    const editor = makeEditor('<p></p>')
    editor.commands.insertContent({
      type: 'youtube',
      attrs: { src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    })

    let youtubePos = -1
    editor.state.doc.forEach((node, offset) => {
      if (node.type.name === 'youtube') youtubePos = offset
    })
    editor.commands.setNodeSelection(youtubePos)

    expect(
      shouldShowTiptapBubbleMenu({ editor, ...selectionOf(editor) }),
    ).toBe(true)
    editor.destroy()
  })

  it('menyembunyikan menu saat kursor tanpa seleksi', () => {
    const editor = makeEditor('<p>teks</p>')
    editor.commands.setTextSelection(1)

    expect(
      shouldShowTiptapBubbleMenu({ editor, ...selectionOf(editor) }),
    ).toBe(false)
    editor.destroy()
  })
})
