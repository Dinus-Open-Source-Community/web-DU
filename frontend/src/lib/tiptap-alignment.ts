import type { Editor } from '@tiptap/core'

/** Node media yang bisa diatur perataannya seperti teks. */
export const TIPTAP_ALIGNABLE_MEDIA = ['image', 'youtube', 'table'] as const

/**
 * Atur perataan blok aktif. Node media (gambar/YouTube/tabel) memakai atribut
 * `textAlign` sendiri (dirender sebagai `data-align`); selain itu diteruskan ke
 * perintah TextAlign bawaan untuk heading/paragraf.
 */
export function setTiptapAlignment(editor: Editor, alignment: string): boolean {
  const mediaType = TIPTAP_ALIGNABLE_MEDIA.find((name) => editor.isActive(name))
  if (mediaType) {
    return editor.chain().focus().updateAttributes(mediaType, { textAlign: alignment }).run()
  }
  return editor.chain().focus().setTextAlign(alignment).run()
}
