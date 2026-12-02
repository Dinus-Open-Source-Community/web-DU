import { describe, expect, it } from 'vitest'
import { sanitizeRichHtml } from './sanitize-html'

describe('sanitizeRichHtml code blocks', () => {
  it('keeps language class and code title', () => {
    const html =
      '<pre data-code-title="Contoh &amp; judul" class="tiptap-code-block"><code class="language-js">if (a &lt; b &amp;&amp; c &gt; d) { x = &quot;&amp;&quot;; }</code></pre>'
    const out = sanitizeRichHtml(html)
    expect(out).toContain('data-code-title="Contoh &amp; judul"')
    expect(out).toContain('class="language-js"')
    expect(out).toContain('if (a &lt; b &amp;&amp; c &gt; d) { x = "&amp;"; }')
  })

  it('removes scripts and event handlers', () => {
    const out = sanitizeRichHtml(
      '<pre onclick="alert(1)"><code>&lt;script&gt;alert(1)&lt;/script&gt;</code></pre>',
    )
    expect(out).not.toContain('onclick')
    expect(out).not.toContain('<script>')
    expect(out).toContain('&lt;script&gt;')
  })

  it('keeps resized youtube iframe attributes and drops unsafe iframe src', () => {
    const out = sanitizeRichHtml(
      '<div data-youtube-video><iframe src="https://www.youtube-nocookie.com/embed/abc123" width="480" height="270" allowfullscreen="true"></iframe></div>',
    )
    expect(out).toContain('data-youtube-video')
    expect(out).toContain('width="480"')
    expect(out).toContain('height="270"')
    expect(out).toContain('youtube')

    const unsafe = sanitizeRichHtml(
      '<iframe src="https://evil.example/embed/abc" width="480" height="270"></iframe>',
    )
    expect(unsafe).not.toContain('src=')
  })

  it('keeps table column widths and safe style only', () => {
    const out = sanitizeRichHtml(
      '<table style="width: 600px"><colgroup><col style="width: 250px"><col style="width: 350px"></colgroup><tbody><tr><td style="width: 250px; position: fixed; background: url(javascript:alert(1))">A</td></tr></tbody></table>',
    )
    expect(out).toContain('width: 600px')
    expect(out).toContain('width: 250px')
    expect(out).toContain('width: 350px')
    expect(out).not.toContain('position')
    expect(out).not.toContain('javascript:')
  })
})
