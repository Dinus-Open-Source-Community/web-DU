import { Editor } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import { createTiptapExtensions } from './tiptap-extensions'

function makeEditor() {
  return new Editor({
    element: document.createElement('div'),
    extensions: createTiptapExtensions('test'),
    content: '<p></p>',
  })
}

describe('tiptap code block extension', () => {
  it('round-trips language and title', () => {
    const editor = makeEditor()
    editor.commands.setContent(
      '<pre data-code-title="Contoh &amp; judul" class="tiptap-code-block"><code class="language-javascript">const a = 1 &lt; 2</code></pre>',
    )
    const html = editor.getHTML()
    expect(html).toContain('data-code-title="Contoh &amp; judul"')
    expect(html).toContain('language-javascript')
    expect(html).toContain('const a = 1 &lt; 2')
    editor.destroy()
  })

  it('keeps plaintext code blocks unhighlighted until the language changes', () => {
    const editor = makeEditor()
    editor.commands.setContent('<pre><code>const x = 1;</code></pre>')

    const codeNode = editor
      .getJSON()
      .content?.find((node) => node.type === 'codeBlock')
    expect(codeNode?.attrs?.language ?? 'plaintext').toBe('plaintext')

    editor.commands.updateAttributes('codeBlock', { language: 'javascript' })
    expect(editor.getHTML()).toContain('language-javascript')

    editor.destroy()
  })

  it('selects only the code block content with Ctrl/Cmd+A', () => {
    const editor = makeEditor()
    editor.commands.setContent(
      '<pre><code>const x = 1;</code></pre><p>outside</p>',
    )
    editor.commands.focus()
    editor.commands.setTextSelection(2)

    editor.view.dom.dispatchEvent(
      new window.KeyboardEvent('keydown', {
        key: 'a',
        code: 'KeyA',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )

    const { from, to } = editor.state.selection
    expect(editor.state.doc.textBetween(from, to)).toBe('const x = 1;')

    editor.destroy()
  })
})
