'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { Bold, Italic, FileCode2, ImageIcon } from 'lucide-react'
import { toast } from 'sonner'

import { toRichTextEnvelope } from '@/lib/rich-text'
import type { IRichTextEnvelope } from '@/lib/types/rich-text'
import { materializeFile } from '@/lib/files/materialize-file'
import { uploadLessonAssignmentImage } from '@/services/lesson-assignment'
import { createTiptapCodeBlockExtension, TiptapProxyImage } from '@/lib/tiptap-extensions'
import { cn } from '@/lib/utils'
import '@/styles/tiptap-editor.css'

type QuizQuestionTiptapEditorProps = {
  value: string | IRichTextEnvelope
  onChange: (envelope: IRichTextEnvelope) => void
  placeholder?: string
  className?: string
}

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5MB
// Batas khusus soal kuis agar payload editor tetap wajar.
const MAX_PROMPT_HTML_LENGTH = 500_000

export function QuizQuestionTiptapEditor({
  value,
  onChange,
  placeholder = 'Tulis pertanyaan...',
  className,
}: QuizQuestionTiptapEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const initialHtml = useMemo(() => {
    if (!value) return ''
    if (typeof value === 'string') return value
    return value.contentHtml ?? ''
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        bulletList: false,
        orderedList: false,
        codeBlock: false,
        horizontalRule: false,
      }),
      createTiptapCodeBlockExtension(),
      TiptapProxyImage.configure({
        inline: true,
        allowBase64: true,
        HTMLAttributes: {
          class: 'tiptap-image max-h-48 rounded-md object-contain mb-2 mt-0.5',
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: initialHtml || '<p></p>',
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML()
      onChange(toRichTextEnvelope(html))
    },
  })

  // Sync external changes if not currently focused. `emitUpdate: false` mencegah
  // onChange palsu saat mount/discard yang membuat assignment langsung dirty.
  useEffect(() => {
    if (!editor) return
    const isHidden = editor.view.dom.offsetParent === null
    if (editor.isFocused && !isHidden) return
    const currentHtml = typeof value === 'string' ? value : value?.contentHtml ?? ''
    const currentEditorHtml = editor.getHTML()
    if (currentHtml && currentHtml !== currentEditorHtml && currentEditorHtml !== `<p>${currentHtml}</p>`) {
      editor.commands.setContent(currentHtml || '<p></p>', { emitUpdate: false })
    }
  }, [editor, value])

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!files.length || !editor) return

    const acceptedFiles = files.filter((file) => {
      if (file.size <= MAX_IMAGE_SIZE_BYTES) return true
      toast.error(`${file.name} melebihi 5MB`)
      return false
    })
    if (!acceptedFiles.length) return

    const insertAt = editor.state.selection.to
    // Jangan pernah fallback ke data URL base64: satu gambar 5MB menjadi >6MB
    // HTML dan melewati batas prompt 500.000 karakter, sehingga simpan gagal.
    const results = await Promise.all(
      acceptedFiles.map(async (file) => {
        try {
          const prepared = await materializeFile(file)
          return await uploadLessonAssignmentImage(prepared)
        } catch {
          return null
        }
      }),
    )
    const urls = results.filter((url): url is string => Boolean(url))
    const failedCount = results.length - urls.length

    if (failedCount > 0) {
      toast.error(
        failedCount === 1
          ? '1 gambar gagal diunggah. Coba lagi.'
          : `${failedCount} gambar gagal diunggah. Coba lagi.`,
      )
    }
    if (!urls.length) return

    const projectedLength =
      editor.getHTML().length +
      urls.reduce((total, url) => total + url.length + 16, 0)
    if (projectedLength > MAX_PROMPT_HTML_LENGTH) {
      toast.error('Soal kuis terlalu panjang. Kurangi gambar atau pakai gambar lebih kecil.')
      return
    }

    editor
      .chain()
      .focus()
      .insertContentAt(
        insertAt,
        urls.map((src) => ({ type: 'image', attrs: { src } })),
      )
      .run()

    toast.success(
      urls.length > 1
        ? `${urls.length} gambar berhasil diunggah`
        : 'Gambar berhasil diunggah',
    )
  }

  return (
    <div
      className={cn(
        'flex flex-col rounded-lg border border-line-light bg-paper-white transition-all focus-within:border-ring focus-within:ring-1 focus-within:ring-ring/30',
        className,
      )}
    >
      {/* Hidden local image file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Compact Single-Row Toolbar */}
      <div className="flex items-center border-b border-line-light/60 bg-paper-paper/40 px-2.5 py-1 text-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            className={cn(
              'rounded p-1 text-ink-500 transition-colors hover:bg-paper-paper hover:text-ink-800',
              editor?.isActive('bold') && 'bg-paper-paper font-bold text-primary',
            )}
            title="Tebal (Ctrl+B)"
          >
            <Bold className="size-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            className={cn(
              'rounded p-1 text-ink-500 transition-colors hover:bg-paper-paper hover:text-ink-800',
              editor?.isActive('italic') && 'bg-paper-paper italic text-primary',
            )}
            title="Miring (Ctrl+I)"
          >
            <Italic className="size-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
            className={cn(
              'rounded p-1 text-ink-500 transition-colors hover:bg-paper-paper hover:text-ink-800',
              editor?.isActive('codeBlock') && 'bg-paper-paper text-primary',
            )}
            title="Blok kode"
          >
            <FileCode2 className="size-3.5" />
          </button>

          <div className="mx-1 h-3.5 w-px bg-line-light" />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-ink-600 transition-colors hover:bg-paper-paper hover:text-primary"
            title="Pilih satu atau beberapa gambar dari komputer"
          >
            <ImageIcon className="size-3.5 text-primary" />
            <span>Gambar</span>
          </button>
        </div>
      </div>

      {/* Inline Editor Input Area */}
      <div className="quiz-prompt-editor min-h-[38px] px-3 py-1.5 text-sm text-ink-800">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
