import { useState, type ChangeEvent } from 'react'
import { ExternalLink, Link2, Loader2, Plus, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'

import { ProtectedFileLink } from '@/components/shared/ProtectedFileLink'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RequiredMark } from '@/components/ui/label'
import {
  INSTRUCTION_ATTACHMENT_ACCEPT,
  MAX_INSTRUCTION_ATTACHMENT_BYTES,
  isAllowedInstructionAttachmentFile,
  isValidInstructionAttachmentUrl,
} from '@/lib/course-edit/instruction-attachments'
import { resolveActionError } from '@/lib/Message'
import { materializeFile } from '@/lib/files/materialize-file'
import type { LessonAssignmentInstructionAttachment } from '@/lib/types/lesson'
import { uploadLessonAssignmentAttachment } from '@/services/lesson-assignment'

import { editLayout } from '@/lib/course-edit/edit-layout'
import { cn } from '@/lib/utils'
import { SegmentedControl } from '../SegmentedControl'

type InstructionAttachmentsFieldProps = {
  attachments: LessonAssignmentInstructionAttachment[]
  onChange: (attachments: LessonAssignmentInstructionAttachment[]) => void
}

type AttachmentSource = 'file' | 'url'

const SOURCE_OPTIONS = [
  {
    value: 'file' as const,
    label: 'File',
    icon: <Upload className="size-3.5" aria-hidden />,
  },
  {
    value: 'url' as const,
    label: 'URL',
    icon: <Link2 className="size-3.5" aria-hidden />,
  },
]

function createEmptyAttachment(): LessonAssignmentInstructionAttachment {
  return { name: '', url: '' }
}

export function InstructionAttachmentsField({
  attachments,
  onChange,
}: InstructionAttachmentsFieldProps) {
  const [sources, setSources] = useState<Record<number, AttachmentSource>>({})
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null)

  const addAttachment = () => {
    onChange([...attachments, createEmptyAttachment()])
  }

  const updateAttachment = (
    index: number,
    patch: Partial<LessonAssignmentInstructionAttachment>,
  ) => {
    onChange(
      attachments.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    )
  }

  const removeAttachment = (index: number) => {
    onChange(attachments.filter((_, itemIndex) => itemIndex !== index))
    setSources({})
    setUploadingIndex(null)
  }

  const handleFileChange = async (
    index: number,
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!isAllowedInstructionAttachmentFile(file)) {
      toast.error('Format file tidak didukung. Gunakan PDF, dokumen Office, teks, arsip, atau gambar.')
      return
    }
    if (file.size > MAX_INSTRUCTION_ATTACHMENT_BYTES) {
      toast.error('Ukuran file maksimal 10MB.')
      return
    }

    setUploadingIndex(index)
    try {
      const prepared = await materializeFile(file)
      const uploaded = await uploadLessonAssignmentAttachment(prepared)
      updateAttachment(index, {
        name: attachments[index]?.name.trim() || uploaded.name,
        url: uploaded.url,
      })
      setSources((current) => ({ ...current, [index]: 'file' }))
      toast.success('Lampiran berhasil diunggah.')
    } catch (error) {
      toast.error(resolveActionError(error, 'Gagal mengunggah lampiran.'))
    } finally {
      setUploadingIndex((current) => (current === index ? null : current))
    }
  }

  return (
    <div className={cn('space-y-4 border-t border-line-light pt-5')}>
      <div className="space-y-1">
        <h4 className={editLayout.panelTitle}>Lampiran instruksi</h4>
        <p className={editLayout.meta}>
          Opsional. Unggah file (maks 10MB) atau tempel URL publik.
        </p>
      </div>

      {attachments.length === 0 ? (
        <p className={editLayout.body}>Belum ada lampiran.</p>
      ) : (
        <ul className="divide-y divide-line-light">
          {attachments.map((attachment, index) => {
            const source = sources[index] ?? 'url'
            const isUploading = uploadingIndex === index
            const urlIsValid = isValidInstructionAttachmentUrl(attachment.url)
            const previewHref = urlIsValid ? attachment.url.trim() : null

            return (
              <li key={`instruction-attachment-${index}`} className="space-y-3 py-4 first:pt-0">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-ink-800">
                    Lampiran {index + 1}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={`${editLayout.control} shrink-0 text-red-600 hover:bg-red-50 hover:text-red-700`}
                    onClick={() => removeAttachment(index)}
                    aria-label={`Hapus lampiran ${index + 1}`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                    Hapus
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="space-y-2">
                    <label
                      htmlFor={`instruction-attachment-name-${index}`}
                      className={editLayout.fieldLabel}
                    >
                      Nama file
                      <RequiredMark />
                    </label>
                    <Input
                      id={`instruction-attachment-name-${index}`}
                      value={attachment.name}
                      onChange={(event) =>
                        updateAttachment(index, { name: event.target.value })
                      }
                      placeholder="Contoh: Panduan tugas.pdf"
                      className="rounded-lg"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className={editLayout.fieldLabel}>Sumber lampiran</p>
                    <SegmentedControl<AttachmentSource>
                      value={source}
                      options={SOURCE_OPTIONS}
                      onChange={(value) =>
                        setSources((current) => ({ ...current, [index]: value }))
                      }
                      ariaLabel={`Sumber lampiran ${index + 1}`}
                    />
                  </div>

                  {source === 'file' ? (
                    <div className="space-y-2">
                      <input
                        id={`instruction-attachment-file-${index}`}
                        type="file"
                        accept={INSTRUCTION_ATTACHMENT_ACCEPT}
                        className="sr-only"
                        disabled={isUploading}
                        onChange={(event) => void handleFileChange(index, event)}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className={`${editLayout.control} gap-1.5`}
                        >
                          <label
                            htmlFor={`instruction-attachment-file-${index}`}
                            className={cn(isUploading && 'pointer-events-none opacity-60')}
                          >
                            {isUploading ? (
                              <Loader2 className="size-3.5 animate-spin" aria-hidden />
                            ) : (
                              <Upload className="size-3.5" aria-hidden />
                            )}
                            {isUploading
                              ? 'Mengunggah...'
                              : attachment.url
                                ? 'Ganti file'
                                : 'Pilih file'}
                          </label>
                        </Button>
                        <span className="text-xs font-medium text-ink-500">
                          Maks 10MB · PDF, Office, teks, arsip, gambar
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label
                        htmlFor={`instruction-attachment-url-${index}`}
                        className={editLayout.fieldLabel}
                      >
                        URL file
                        <RequiredMark />
                      </label>
                      <Input
                        id={`instruction-attachment-url-${index}`}
                        value={attachment.url}
                        onChange={(event) =>
                          updateAttachment(index, { url: event.target.value })
                        }
                        placeholder="https://... atau /files/bucket/object"
                        className="rounded-lg"
                      />
                    </div>
                  )}

                  {previewHref ? (
                    <ProtectedFileLink
                      href={previewHref}
                      fileName={attachment.name}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <ExternalLink className="size-3.5" aria-hidden />
                      Pratinjau link
                    </ProtectedFileLink>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        className={`${editLayout.control} gap-1.5`}
        onClick={addAttachment}
      >
        <Plus className="size-3.5" aria-hidden />
        Tambah lampiran
      </Button>
    </div>
  )
}
