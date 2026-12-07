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

describe('tiptap resizable media', () => {
  it('keeps image width and height attributes', () => {
    const editor = makeEditor()
    editor.commands.setContent(
      '<img src="https://example.com/foto.png" width="320" height="180">',
    )

    const html = editor.getHTML()
    expect(html).toContain('width="320"')
    expect(html).toContain('height="180"')
    editor.destroy()
  })

  it('renders a resizable youtube node view with size attributes', () => {
    const element = document.createElement('div')
    const editor = new Editor({
      element,
      extensions: createTiptapExtensions('test'),
      content: '<p></p>',
    })

    editor.commands.insertContent({
      type: 'youtube',
      attrs: {
        src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        width: 480,
        height: 270,
      },
    })

    const wrapper = element.querySelector('[data-youtube-video]')
    const iframe = element.querySelector('[data-youtube-video] iframe')
    expect(wrapper).not.toBeNull()
    expect(iframe).not.toBeNull()
    expect(element.querySelector('[data-resize-container][data-node="youtube"]')).not.toBeNull()
    expect(element.querySelectorAll('[data-resize-handle]')).toHaveLength(4)

    const html = editor.getHTML()
    expect(html).toContain('width="480"')
    expect(html).toContain('height="270"')
    editor.destroy()
  })

  it('keeps table colwidth attributes', () => {
    const editor = makeEditor()
    editor.commands.setContent(
      '<table><colgroup><col style="width: 120px"><col style="width: 180px"></colgroup><tbody><tr><td colwidth="120">A</td><td colwidth="180">B</td></tr></tbody></table>',
    )

    const html = editor.getHTML()
    expect(html).toContain('colwidth="120"')
    expect(html).toContain('colwidth="180"')
    editor.destroy()
  })
})

describe('tiptap media alignment', () => {
  it('round-trips image alignment via data-align', () => {
    const editor = makeEditor()
    editor.commands.setContent(
      '<img src="https://example.com/foto.png" data-align="center">',
    )

    const imageNode = editor
      .getJSON()
      .content?.find((node) => node.type === 'image')
    expect(imageNode?.attrs?.textAlign).toBe('center')
    expect(editor.getHTML()).toContain('data-align="center"')
    editor.destroy()
  })

  it('renders youtube alignment on the wrapper div', () => {
    const editor = makeEditor()
    editor.commands.insertContent({
      type: 'youtube',
      attrs: {
        src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        textAlign: 'center',
      },
    })

    const html = editor.getHTML()
    expect(html).toContain('data-align="center"')

    editor.commands.setContent(html)
    const youtubeNode = editor
      .getJSON()
      .content?.find((node) => node.type === 'youtube')
    expect(youtubeNode?.attrs?.textAlign).toBe('center')
    editor.destroy()
  })

  it('round-trips table alignment via data-align', () => {
    const editor = makeEditor()
    editor.commands.setContent(
      '<table data-align="right"><tbody><tr><td>A</td></tr></tbody></table>',
    )

    const tableNode = editor
      .getJSON()
      .content?.find((node) => node.type === 'table')
    expect(tableNode?.attrs?.textAlign).toBe('right')
    expect(editor.getHTML()).toContain('data-align="right"')
    editor.destroy()
  })

  it('left alignment renders without data-align', () => {
    const editor = makeEditor()
    editor.commands.setContent(
      '<img src="https://example.com/foto.png" data-align="left">',
    )

    const html = editor.getHTML()
    expect(html).not.toContain('data-align')
    editor.destroy()
  })
})
