/**
 * Extensions Tiptap untuk editor WYSIWYG.
 * Output HTML disimpan di envelope `content` dengan `contentType: "tiptap"`.
 * Lihat `LessonDeliveryType` (`content_type`) vs `RichTextContentFormat` di types.
 */
import StarterKit from '@tiptap/starter-kit'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { common, createLowlight } from 'lowlight'
import YoutubeExtension from '@tiptap/extension-youtube'
import TiptapImage from '@tiptap/extension-image'
import TextAlign from '@tiptap/extension-text-align'
import Placeholder from '@tiptap/extension-placeholder'
import Highlight from '@tiptap/extension-highlight'
import { TextStyle, FontFamily } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { Table } from '@tiptap/extension-table'
import { TableRow } from '@tiptap/extension-table-row'
import { TableCell } from '@tiptap/extension-table-cell'
import { TableHeader } from '@tiptap/extension-table-header'
import { TaskList } from '@tiptap/extension-task-list'
import { TaskItem } from '@tiptap/extension-task-item'
import Typography from '@tiptap/extension-typography'
import CharacterCount from '@tiptap/extension-character-count'
import type { Extensions } from '@tiptap/core'
import { mergeAttributes, ResizableNodeView } from '@tiptap/core'
import type { DOMOutputSpec } from '@tiptap/pm/model'
import type { Decoration, DecorationSource } from '@tiptap/pm/view'
import { DecorationSet } from '@tiptap/pm/view'
import { getEmbedUrlFromYoutubeUrl } from '@tiptap/extension-youtube'
import { ReactNodeViewRenderer } from '@tiptap/react'

import { CodeBlockView } from '@/components/shared/tiptap/CodeBlockView'
import { isResolvableProtectedFileReference } from '@/lib/files/parse-protected-file-reference'
import { normalizeStorageFileReference } from '@/lib/files/storage-url'
import { resolveSafeExternalHref } from '@/lib/security/safe-external-url'
import { fetchProtectedFileObjectUrl } from '@/services/file-proxy'

/** Nilai perataan media yang didukung editor (dipetakan ke `data-align`). */
const TIPTAP_MEDIA_TEXT_ALIGN = {
  default: null,
  parseHTML: (element: HTMLElement) =>
    element.getAttribute('data-align') ?? element.style.textAlign ?? null,
  renderHTML: (attributes: { textAlign?: string | null }) =>
    attributes.textAlign && attributes.textAlign !== 'left'
      ? { 'data-align': attributes.textAlign }
      : {},
} as const

/** Terapkan perataan ke container resize node media (gambar/YouTube). */
function applyMediaAlignToContainer(
  container: HTMLElement,
  textAlign: unknown,
): void {
  if (textAlign === 'center' || textAlign === 'right') {
    container.dataset.align = String(textAlign)
  } else {
    delete container.dataset.align
  }
}

/** Cache blob URL per referensi file agar resize/perataan tidak refetch. */
const protectedImageBlobUrlCache = new Map<string, string>()

const DEFAULT_PLACEHOLDER =
  'Tulis modul dan konten kursus di sini. Gunakan toolbar untuk format dan sisipkan video YouTube.'

const lowlight = createLowlight(common)

/** Image node yang menormalkan URL Garage lama ke proxy backend. */
export const TiptapProxyImage = TiptapImage.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      src: {
        default: null,
        parseHTML: (element: HTMLElement) =>
          normalizeStorageFileReference(element.getAttribute('src')) ??
          element.getAttribute('src'),
      },
      textAlign: { ...TIPTAP_MEDIA_TEXT_ALIGN },
    }
  },
  // <img> polos tidak membawa otentikasi lintas origin, sehingga gambar dari
  // /files/... tampak rusak di editor dan baru muncul setelah disimpan (reader
  // memakai ProtectedImage → blob terautentikasi). Node view ini menukar src
  // ke blob tanpa mengubah atribut node, jadi resize bawaan tetap berfungsi.
  addNodeView() {
    return (props) => {
      const { node } = props
      const renderer = this.parent?.()
      const parentView = renderer ? renderer(props) : null
      if (!parentView) {
        // Jarang terjadi (resize nonaktif): render <img> polos tanpa handle.
        const fallbackEl = document.createElement('img')
        fallbackEl.src = node.attrs.src ?? ''
        return { dom: fallbackEl, update: () => true }
      }

      const container = parentView.dom as HTMLElement
      const img = container.querySelector('img')

      const applyProtectedSrc = (currentNode: typeof node) => {
        if (!img) return
        const rawSrc = currentNode.attrs.src as string | null | undefined
        const normalized = normalizeStorageFileReference(rawSrc)
        if (!normalized || !isResolvableProtectedFileReference(normalized)) return

        const cached = protectedImageBlobUrlCache.get(normalized)
        if (cached) {
          if (img.src !== cached) img.src = cached
          return
        }

        // Sembunyikan sampai blob siap, hindari flash ikon rusak (401).
        container.style.visibility = 'hidden'
        container.style.pointerEvents = 'none'
        void fetchProtectedFileObjectUrl(normalized)
          .then((blobUrl) => {
            protectedImageBlobUrlCache.set(normalized, blobUrl)
            if (!img.isConnected) return
            img.src = blobUrl
            container.style.visibility = ''
            container.style.pointerEvents = ''
          })
          .catch(() => {
            container.style.visibility = ''
            container.style.pointerEvents = ''
          })
      }

      const applyAlign = (currentNode: typeof node) =>
        applyMediaAlignToContainer(container, currentNode.attrs.textAlign)

      applyProtectedSrc(node)
      applyAlign(node)

      // Resize/perataan memicu update node view dan parent menyinkronkan src
      // kembali ke URL mentah — terapkan blob + perataan ulang setelahnya.
      if (parentView.update) {
        const originalUpdate = parentView.update.bind(parentView)
        parentView.update = (
          updatedNode: typeof node,
          decorations?: readonly Decoration[],
          innerDecorations?: DecorationSource | null,
        ) => {
          const result = originalUpdate(updatedNode, decorations ?? [], innerDecorations ?? DecorationSet.empty)
          if (result !== false) {
            applyProtectedSrc(updatedNode)
            applyAlign(updatedNode)
          }
          return result
        }
      }

      return parentView
    }
  },
})

function createResizableYoutubeExtension() {
  return YoutubeExtension.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
        textAlign: {
          default: null,
          // renderHTML menaruh data-align di div [data-youtube-video],
          // sedangkan parseHTML berjalan pada iframe — cari wrapper terdekat.
          parseHTML: (element: HTMLElement) =>
            element.closest('[data-align]')?.getAttribute('data-align') ?? null,
          renderHTML: () => ({}),
        },
      }
    },
    renderHTML({ node, HTMLAttributes }) {
      const parentHTML =
        this.parent?.({ node, HTMLAttributes }) ??
        (['div', { 'data-youtube-video': '' }, []] as unknown as DOMOutputSpec)
      if (Array.isArray(parentHTML) && node.attrs.textAlign) {
        const divAttrs = parentHTML[1]
        if (divAttrs && typeof divAttrs === 'object') {
          divAttrs['data-align'] = node.attrs.textAlign as string
        }
      }
      return parentHTML
    },
    addNodeView() {
      if (typeof document === 'undefined') return null

      return ({ node, getPos, editor }) => {
        const wrapper = document.createElement('div')
        wrapper.className = 'tiptap-youtube'
        wrapper.setAttribute('data-youtube-video', '')
        wrapper.contentEditable = 'false'

        const iframe = document.createElement('iframe')
        iframe.className = 'tiptap-youtube-frame'
        iframe.setAttribute('allowfullscreen', String(this.options.allowFullscreen))
        iframe.setAttribute(
          'allow',
          'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
        )
        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
        iframe.setAttribute('title', 'Video YouTube')
        wrapper.appendChild(iframe)

        const applyNode = (currentNode: typeof node) => {
          const embedUrl = getEmbedUrlFromYoutubeUrl({
            url: currentNode.attrs.src ?? '',
            nocookie: this.options.nocookie,
            allowFullscreen: this.options.allowFullscreen,
            controls: this.options.controls,
            modestBranding: this.options.modestBranding,
            rel: this.options.rel,
            startAt: Number(currentNode.attrs.start) || 0,
          })
          if (embedUrl) iframe.src = embedUrl

          const width = Number(currentNode.attrs.width) || this.options.width
          const height = Number(currentNode.attrs.height) || this.options.height
          wrapper.style.width = `${width}px`
          wrapper.style.height = `${height}px`
        }

        applyNode(node)

        const nodeView = new ResizableNodeView({
          element: wrapper,
          editor,
          node,
          getPos,
          onResize: (width, height) => {
            wrapper.style.width = `${width}px`
            wrapper.style.height = `${height}px`
          },
          onCommit: (width, height) => {
            const pos = getPos()
            if (pos === undefined) return
            editor
              .chain()
              .setNodeSelection(pos)
              .updateAttributes(this.name, { width, height })
              .run()
          },
          onUpdate: (nextNode) => {
            if (nextNode.type !== node.type) return false
            applyNode(nextNode)
            applyMediaAlignToContainer(nodeView.dom as HTMLElement, nextNode.attrs.textAlign)
            return true
          },
          options: {
            directions: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
            min: { width: 240, height: 135 },
            preserveAspectRatio: true,
            className: {
              container: 'tiptap-resize-container',
              wrapper: 'tiptap-resize-wrapper',
              handle: 'tiptap-resize-handle',
            },
          },
        })

        applyMediaAlignToContainer(nodeView.dom as HTMLElement, node.attrs.textAlign)
        return nodeView
      }
    },
  }).configure({
    width: 640,
    height: 360,
    nocookie: true,
    HTMLAttributes: {
      class: 'tiptap-youtube rounded-lg overflow-hidden max-w-full',
    },
  })
}

/** Blok kode dengan header judul + pilihan bahasa; dipakai editor lesson dan quiz. */
export function createTiptapCodeBlockExtension() {
  return CodeBlockLowlight.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
        codeTitle: {
          default: null,
          parseHTML: (element) => element.getAttribute('data-code-title'),
          renderHTML: (attributes) => {
            if (!attributes.codeTitle) return {}
            return { 'data-code-title': attributes.codeTitle }
          },
        },
      }
    },
    addKeyboardShortcuts() {
      return {
        ...this.parent?.(),
        // Ctrl/Cmd+A di dalam code block hanya menyeleksi isi blok itu,
        // bukan seluruh dokumen lesson.
        'Mod-a': () => {
          const { state } = this.editor
          const { $from } = state.selection

          for (let depth = $from.depth; depth > 0; depth -= 1) {
            if ($from.node(depth).type.name !== this.name) continue
            return this.editor.commands.setTextSelection({
              from: $from.start(depth),
              to: $from.end(depth),
            })
          }

          return false
        },
      }
    },
    addNodeView() {
      return ReactNodeViewRenderer(CodeBlockView)
    },
  }).configure({
    lowlight,
    defaultLanguage: 'plaintext',
    enableTabIndentation: true,
    tabSize: 2,
    HTMLAttributes: { class: 'tiptap-code-block' },
  })
}

export const TIPTAP_FONT_FAMILIES = [
  { label: 'Default', value: '' },
  { label: 'Inter', value: 'Inter, sans-serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'Courier New', value: '"Courier New", monospace' },
] as const

export const TIPTAP_HIGHLIGHT_COLORS = [
  { label: 'Kuning', value: '#fef08a' },
  { label: 'Hijau', value: '#bbf7d0' },
  { label: 'Biru', value: '#bfdbfe' },
  { label: 'Merah muda', value: '#fbcfe8' },
] as const

/**
 * Tabel dengan perataan (`data-align`). Editor me-render tabel di dalam
 * `div.tableWrapper` yang menjadi item flex — data-align ditaruh di wrapper
 * agar margin auto memusatkan tabelnya.
 */
export const TiptapProxyTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      textAlign: { ...TIPTAP_MEDIA_TEXT_ALIGN },
    }
  },
  addNodeView() {
    const View = this.options.View
    if (!View) return null

    return ({ node, editor, HTMLAttributes }) => {
      const mergedAttributes = mergeAttributes(
        this.options.HTMLAttributes,
        HTMLAttributes,
      )
      const tableView = new View(
        node,
        this.options.cellMinWidth,
        editor.view,
        mergedAttributes,
      )

      const tableElement = tableView.dom.querySelector('table')
      const applyAlign = (currentNode: typeof node) => {
        const align = currentNode.attrs.textAlign as string | null | undefined
        const isAligned = align === 'center' || align === 'right'
        if (isAligned) {
          tableView.dom.dataset.align = align
          if (tableElement) tableElement.dataset.align = align
        } else {
          delete tableView.dom.dataset.align
          if (tableElement) delete tableElement.dataset.align
        }
      }

      applyAlign(node)

      if (tableView.update) {
        const originalUpdate = tableView.update.bind(tableView)
        tableView.update = (
          updatedNode: typeof node,
          decorations?: readonly Decoration[],
          innerDecorations?: DecorationSource | null,
        ) => {
          const result = originalUpdate(updatedNode, decorations ?? [], innerDecorations ?? DecorationSet.empty)
          if (result !== false) applyAlign(updatedNode)
          return result
        }
      }

      return tableView
    }
  },
})

export function createTiptapExtensions(placeholder = DEFAULT_PLACEHOLDER): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      bulletList: { keepMarks: true, keepAttributes: true },
      orderedList: { keepMarks: true, keepAttributes: true },
      codeBlock: false,
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: 'https',
        isAllowedUri: (url, ctx) => {
          if (resolveSafeExternalHref(url) !== null) return true
          return ctx.defaultValidate(url)
        },
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          class: 'tiptap-link',
        },
      },
      underline: {},
    }),
    createTiptapCodeBlockExtension(),
    TiptapProxyImage.configure({
      inline: false,
      allowBase64: true,
      resize: {
        enabled: true,
        directions: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        minWidth: 80,
        minHeight: 80,
        alwaysPreserveAspectRatio: true,
      },
      HTMLAttributes: {
        class: 'tiptap-image rounded-lg max-w-full h-auto',
      },
    }),
    createResizableYoutubeExtension(),
    TextAlign.configure({
      types: ['heading', 'paragraph'],
      alignments: ['left', 'center', 'right', 'justify'],
    }),
    TextStyle,
    FontFamily,
    Color,
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    TiptapProxyTable.configure({
      resizable: true,
      lastColumnResizable: true,
      cellMinWidth: 60,
      HTMLAttributes: { class: 'tiptap-table' },
    }),
    TableRow,
    TableHeader,
    TableCell,
    TaskList.configure({ HTMLAttributes: { class: 'tiptap-task-list' } }),
    TaskItem.configure({ nested: true, HTMLAttributes: { class: 'tiptap-task-item' } }),
    Typography,
    CharacterCount,
    Placeholder.configure({ placeholder }),
  ]
}
