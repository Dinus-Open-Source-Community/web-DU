import { useMemo, useState } from 'react'
import { Download, Eye, FileText, Loader2 } from 'lucide-react'

import { ProtectedFileLink } from '@/components/shared/ProtectedFileLink'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DialogScrollArea } from '@/components/ui/dialog-scroll-area'
import { useProtectedFile } from '@/hooks/files/use-protected-file'
import { resolveSubmissionFilePreviewKind } from '@/lib/lesson-assignment/submission-file-preview'
import { cn } from '@/lib/utils'

type SubmissionFilePreviewProps = {
  href: string
  fileName: string
  description?: string
  mime?: string
}

export function SubmissionFilePreview({
  href,
  fileName,
  description,
  mime,
}: SubmissionFilePreviewProps) {
  const [open, setOpen] = useState(false)
  const previewKind = useMemo(
    () => resolveSubmissionFilePreviewKind({ mime, fileName, url: href }),
    [fileName, href, mime],
  )
  const canPreview = previewKind !== 'other'
  const preview = useProtectedFile(href, { enabled: open && canPreview })

  return (
    <div className="rounded-xl border border-line-light bg-paper-white p-3">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-paper-paper text-ink-600">
          <FileText className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-medium text-ink-900">{fileName}</p>
          {description ? (
            <p className="mt-1 text-xs text-ink-500">{description}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {canPreview ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(true)}
            >
              <Eye className="size-4" aria-hidden />
              Pratinjau
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogContent className="flex max-h-[92dvh] w-full flex-col gap-4 overflow-hidden sm:max-w-4xl">
                <DialogHeader className="pr-10">
                  <DialogTitle className="break-words">{fileName}</DialogTitle>
                  <DialogDescription>
                    Pratinjau jawaban siswa tanpa mengunduh berkas.
                  </DialogDescription>
                </DialogHeader>

                <DialogScrollArea className="min-h-0 flex-1 rounded-xl border border-line-light bg-paper-paper">
                  {preview.isLoading ? (
                    <div
                      className="flex min-h-48 items-center justify-center gap-2 text-sm text-ink-500"
                      role="status"
                    >
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                      Memuat pratinjau...
                    </div>
                  ) : preview.isError ? (
                    <div className="p-6 text-center" role="alert">
                      <p className="text-sm font-medium text-ink-800">
                        Pratinjau gagal dimuat.
                      </p>
                      <p className="mt-1 text-sm text-ink-500">
                        Periksa koneksi lalu coba lagi, atau unduh berkasnya.
                      </p>
                    </div>
                  ) : preview.displayUrl ? (
                    <PreviewBody
                      kind={previewKind}
                      src={preview.displayUrl}
                      fileName={fileName}
                    />
                  ) : (
                    <div className="p-6 text-center text-sm text-ink-500" role="status">
                      Menyiapkan pratinjau...
                    </div>
                  )}
                </DialogScrollArea>
              </DialogContent>
            </Dialog>
          </>
        ) : (
          <p className="text-xs text-ink-500">
            Pratinjau tidak tersedia untuk tipe berkas ini.
          </p>
        )}

        <ProtectedFileLink
          href={href}
          fileName={fileName}
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'sm' }),
            'text-ink-600 hover:text-ink-900',
          )}
        >
          <Download className="size-4" aria-hidden />
          Unduh
        </ProtectedFileLink>
      </div>
    </div>
  )
}

function PreviewBody({
  kind,
  src,
  fileName,
}: {
  kind: 'image' | 'pdf' | 'video'
  src: string
  fileName: string
}) {
  if (kind === 'image') {
    return (
      <img
        src={src}
        alt={fileName}
        width={1280}
        height={720}
        className="mx-auto max-h-[70dvh] w-auto max-w-full object-contain"
      />
    )
  }

  if (kind === 'video') {
    return (
      <video
        src={src}
        controls
        width={960}
        height={540}
        className="max-h-[70dvh] w-full bg-black"
      >
        Browser tidak mendukung pratinjau video ini.
      </video>
    )
  }

  return (
    <iframe
      src={src}
      title={fileName}
      width={960}
      height={720}
      className="h-[70dvh] w-full bg-paper-white"
    />
  )
}
