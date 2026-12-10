import type { Editor } from '@tiptap/core'

import { TIPTAP_ALIGNABLE_MEDIA } from './tiptap-alignment'

export type TiptapToolbarState = {
  blockType: 'paragraph' | 'h1' | 'h2' | 'h3' | 'h4'
  isBold: boolean
  isItalic: boolean
  isUnderline: boolean
  isStrike: boolean
  isCode: boolean
  isSubscript: boolean
  isSuperscript: boolean
  isBulletList: boolean
  isOrderedList: boolean
  isTaskList: boolean
  isBlockquote: boolean
  isCodeBlock: boolean
  isAlignLeft: boolean
  isAlignCenter: boolean
  isAlignRight: boolean
  isAlignJustify: boolean
  isHighlight: boolean
  isLink: boolean
  isTable: boolean
  canUndo: boolean
  canRedo: boolean
  highlightColor: string | null
  fontFamily: string
  textColor: string | null
}

function resolveBlockType(editor: Editor): TiptapToolbarState['blockType'] {
  if (editor.isActive('heading', { level: 1 })) return 'h1'
  if (editor.isActive('heading', { level: 2 })) return 'h2'
  if (editor.isActive('heading', { level: 3 })) return 'h3'
  if (editor.isActive('heading', { level: 4 })) return 'h4'
  return 'paragraph'
}

type TiptapTextAlign = 'left' | 'center' | 'right' | 'justify'

/**
 * Ambil perataan dari blok pertama di seleksi. `editor.isActive` mengecek
 * seluruh node di seleksi, sehingga Ctrl+A pada konten campuran bisa menandai
 * beberapa tombol sekaligus dan terlihat "pindah" ke perataan lain.
 */
function resolveTextAlign(editor: Editor): TiptapTextAlign {
  const mediaType = TIPTAP_ALIGNABLE_MEDIA.find((name) => editor.isActive(name))
  const value = mediaType
    ? (editor.getAttributes(mediaType).textAlign as string | undefined)
    : (() => {
        const { selection } = editor.state
        const { $from } = selection

        const block = $from.parent.isTextblock
          ? $from.parent
          : ($from.nodeAfter ?? editor.state.doc.nodeAt(selection.from) ?? editor.state.doc.firstChild)

        return block?.attrs.textAlign as string | undefined
      })()

  return value === 'center' || value === 'right' || value === 'justify' ? value : 'left'
}

export function selectTiptapToolbarState({ editor }: { editor: Editor }): TiptapToolbarState {
  const textAlign = resolveTextAlign(editor)

  return {
    blockType: resolveBlockType(editor),
    isBold: editor.isActive('bold'),
    isItalic: editor.isActive('italic'),
    isUnderline: editor.isActive('underline'),
    isStrike: editor.isActive('strike'),
    isCode: editor.isActive('code'),
    isSubscript: editor.isActive('subscript'),
    isSuperscript: editor.isActive('superscript'),
    isBulletList: editor.isActive('bulletList'),
    isOrderedList: editor.isActive('orderedList'),
    isTaskList: editor.isActive('taskList'),
    isBlockquote: editor.isActive('blockquote'),
    isCodeBlock: editor.isActive('codeBlock'),
    // Tanpa atribut textAlign, paragraf efektif rata kiri.
    isAlignLeft: textAlign === 'left',
    isAlignCenter: textAlign === 'center',
    isAlignRight: textAlign === 'right',
    isAlignJustify: textAlign === 'justify',
    isHighlight: editor.isActive('highlight'),
    isLink: editor.isActive('link'),
    isTable: editor.isActive('table'),
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    highlightColor: (editor.getAttributes('highlight').color as string | undefined) ?? null,
    fontFamily: (editor.getAttributes('textStyle').fontFamily as string | undefined) ?? '',
    textColor: (editor.getAttributes('textStyle').color as string | undefined) ?? null,
  }
}

export const TIPTAP_BLOCK_TYPE_LABELS: Record<TiptapToolbarState['blockType'], string> = {
  paragraph: 'Paragraf',
  h1: 'Judul 1',
  h2: 'Judul 2',
  h3: 'Judul 3',
  h4: 'Judul 4',
}
