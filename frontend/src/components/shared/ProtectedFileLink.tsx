import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { downloadProtectedFile } from '@/lib/files/download-protected-file'
import { parseProtectedFileReference } from '@/lib/files/parse-protected-file-reference'
import { resolveActionError } from '@/lib/Message'
import { cn } from '@/lib/utils'

import { SafeExternalLink } from './SafeExternalLink'

type ProtectedFileLinkProps = {
  href: string
  fileName?: string
  className?: string
  children: ReactNode
}

/**
 * Link lampiran. File terproteksi diunduh lewat axios (Authorization header),
 * bukan navigasi <a> yang tidak membawa bearer token.
 */
export function ProtectedFileLink({
  href,
  fileName,
  className,
  children,
}: ProtectedFileLinkProps) {
  const [isDownloading, setIsDownloading] = useState(false)
  const parsed = parseProtectedFileReference(href)

  if (!parsed) {
    return (
      <SafeExternalLink href={href} className={className}>
        {children}
      </SafeExternalLink>
    )
  }

  const handleDownload = async () => {
    if (isDownloading) return
    setIsDownloading(true)
    try {
      await downloadProtectedFile(href, fileName?.trim() || 'berkas')
    } catch (error) {
      toast.error(resolveActionError(error, 'Gagal mengunduh berkas'))
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleDownload()}
      disabled={isDownloading}
      className={cn(className, isDownloading && 'cursor-wait opacity-70')}
    >
      {children}
    </button>
  )
}
