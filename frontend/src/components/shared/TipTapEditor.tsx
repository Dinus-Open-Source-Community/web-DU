'use client'

import type { Editor } from '@tiptap/core'
import { useEffect, useMemo } from 'react'
import { Tiptap, useEditor, useTiptapState } from '@tiptap/react'
import '@/styles/tiptap-editor.css'
import { cn } from '../../lib/utils'
import { createTiptapExtensions } from '../../lib/tiptap-extensions'
import { stripNearWhiteTextColors } from '@/lib/rich-text-color'
import { useAppTheme } from '@/providers/theme-provider'
import type { TiptapEditorProps } from '../../lib/types/rich-text'
import { TipTapToolbar } from './TipTapToolbar'
import { TipTapBubbleMenu } from './tiptap/TipTapBubbleMenu'

function TiptapCharacterCount() {
  const { characters, words } = useTiptapState((ctx) => {
    const storage = ctx.editor.storage.characterCount as { characters?: () => number; words?: () => number } | undefined
    return {
      characters: storage?.characters?.() ?? 0,
      words: storage?.words?.() ?? 0,
    }
  })

  return (
    <div
      className={cn(
        'tiptap-character-count flex items-center justify-end gap-3 border-t border-border bg-muted px-4 py-2 text-xs text-muted-foreground',
      )}
    >
      <span>{words} kata</span>
      <span aria-hidden>·</span>
      <span>{characters} karakter</span>
    </div>
  )
}

export type TiptapRichTextEditorProps = TiptapEditorProps

export function TiptapEditor({
  initialContent,
  onChange,
  placeholder = 'Mulai menulis materi lesson di sini…',
  variant = 'default',
  theme: themeProp,
}: TiptapEditorProps) {
  const { theme: appTheme } = useAppTheme()
  const theme = themeProp ?? appTheme
  const isDark = theme === 'dark'
  const extensions = useMemo(() => createTiptapExtensions(placeholder), [placeholder])

  const editor = useEditor({
    extensions,
    content: stripNearWhiteTextColors(initialContent?.trim() || '<p></p>'),
    parseOptions: { preserveWhitespace: 'full' },
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: cn(
          'max-w-none whitespace-pre-wrap focus:outline-none',
          variant === 'compact' && 'min-h-[160px]',
        ),
      },
      // Teks dari halaman bertema gelap sering membawa `color: #fff` yang tak
      // terlihat di editor berlatar putih.
      transformPastedHTML: (html: string) => stripNearWhiteTextColors(html),
    },
    onUpdate: ({ editor: ed }: { editor: Editor }) => {
      onChange(ed.getHTML())
    },
  })

  // Sinkronkan konten saat parent mengganti `initialContent` dari luar editor
  // (mis. tombol "Buang & Lanjut"). Jangan lakukan saat editor fokus agar
  // kursor/undo history pengguna tidak terganggu.
  useEffect(() => {
    if (!editor) return

    // Editor yang sedang disembunyikan (mis. tab Tugas aktif) tetap harus
    // menerima konten hasil discard meskipun fokus DOM belum berpindah.
    const isHidden = editor.view.dom.offsetParent === null
    if (editor.isFocused && !isHidden) return

    const nextContent = stripNearWhiteTextColors(initialContent?.trim() || '<p></p>')
    if (editor.getHTML() === nextContent) return

    editor.commands.setContent(nextContent, {
      emitUpdate: false,
      parseOptions: { preserveWhitespace: 'full' },
    })
  }, [editor, initialContent])

  if (!editor) {
    return (
      <div
        className={cn(
          'rounded-xl border p-10 text-center text-sm',
          'border-input bg-card text-muted-foreground',
        )}
      >
        Memuat editor…
      </div>
    )
  }

  return (
    <div
      className={cn(
        // overflow-clip keeps the rounded corners without creating a scroll
        // container, so the sticky toolbar can stick to the viewport.
        'tiptap-editor-root overflow-clip rounded-xl border shadow-none',
        isDark && 'tiptap-editor-root--dark',
        'border-input bg-card',
        variant === 'compact' && 'tiptap-editor-root--compact',
      )}
    >
      <Tiptap editor={editor}>
        <TipTapToolbar variant={variant} theme={theme} />
        <Tiptap.Content
          className={cn(
            variant === 'compact' ? 'min-h-[200px]' : 'min-h-[360px]',
            'bg-card',
          )}
        />
        <TipTapBubbleMenu />
        <TiptapCharacterCount />
      </Tiptap>
    </div>
  )
}
