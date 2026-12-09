import type { ImgHTMLAttributes, ReactNode } from 'react'

import { useProtectedFile } from '@/hooks/files/use-protected-file'
import { isResolvableProtectedFileReference } from '@/lib/files/parse-protected-file-reference'
import { normalizeStorageFileReference } from '@/lib/files/storage-url'
import { cn } from '@/lib/utils'

type ProtectedImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src?: string | null
  fallback?: ReactNode
  'data-align'?: string | null
}

/**
 * Gambar dari API/rich text. File publik dirender langsung; file
 * lesson-assignments di-resolve dulu menjadi blob terautentikasi.
 */
export function ProtectedImage({
  src,
  alt,
  className,
  fallback = null,
  ...props
}: ProtectedImageProps) {
  const normalizedSrc = normalizeStorageFileReference(src)
  const { displayUrl } = useProtectedFile(normalizedSrc)
  const resolvedSrc =
    displayUrl ??
    (normalizedSrc && !isResolvableProtectedFileReference(normalizedSrc)
      ? normalizedSrc
      : null)

  if (!resolvedSrc) return fallback

  return (
    <img
      {...props}
      src={resolvedSrc}
      alt={alt}
      className={cn(className)}
      loading={props.loading ?? 'lazy'}
    />
  )
}
