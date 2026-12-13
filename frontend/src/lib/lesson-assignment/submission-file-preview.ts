function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export type SubmissionFilePreviewKind = 'image' | 'pdf' | 'video' | 'other'

const IMAGE_EXTENSIONS = new Set(['avif', 'gif', 'jpeg', 'jpg', 'png', 'svg', 'webp'])
const VIDEO_EXTENSIONS = new Set(['m4v', 'mov', 'mp4', 'ogg', 'ogv', 'webm'])

function getFileExtension(fileName?: string | null) {
  if (!fileName) return ''
  const cleanName = fileName.split(/[?#]/, 1)[0] ?? ''
  const dotIndex = cleanName.lastIndexOf('.')
  return dotIndex === -1 ? '' : cleanName.slice(dotIndex + 1).toLowerCase()
}

/** Tentukan jenis pratinjau dari MIME, nama file, atau URL berkas. */
export function resolveSubmissionFilePreviewKind(input: {
  mime?: string | null
  fileName?: string | null
  url?: string | null
}): SubmissionFilePreviewKind {
  const mime = input.mime?.trim().toLowerCase()
  const extension =
    getFileExtension(input.fileName) || getFileExtension(input.url)

  if (mime?.startsWith('image/') || IMAGE_EXTENSIONS.has(extension)) return 'image'
  if (mime === 'application/pdf' || extension === 'pdf') return 'pdf'
  if (mime?.startsWith('video/') || VIDEO_EXTENSIONS.has(extension)) return 'video'
  return 'other'
}

export function getSubmissionFilePreviewKind(file: File): SubmissionFilePreviewKind {
  return resolveSubmissionFilePreviewKind({ mime: file.type, fileName: file.name })
}

export function formatSubmissionFileMeta(file: File) {
  return {
    name: file.name,
    sizeLabel: formatFileSize(file.size),
    kind: getSubmissionFilePreviewKind(file),
  }
}

export function createSubmissionFilePreviewUrl(file: File | null) {
  if (!file) return null
  const kind = getSubmissionFilePreviewKind(file)
  if (kind === 'image' || kind === 'pdf' || kind === 'video') {
    return URL.createObjectURL(file)
  }
  return null
}

export function revokeSubmissionFilePreviewUrl(url: string | null) {
  if (url) URL.revokeObjectURL(url)
}
