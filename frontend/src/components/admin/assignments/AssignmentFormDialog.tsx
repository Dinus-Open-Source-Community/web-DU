import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { FileText, ListChecks, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { InstructionAttachmentsField } from '@/components/courses/(authorized)/curriculum/editor/homework/InstructionAttachmentsField'
import { DateTimePicker } from '@/components/courses/(authorized)/curriculum/editor/DateTimePicker'
import { SegmentedControl } from '@/components/courses/(authorized)/curriculum/editor/SegmentedControl'
import { TiptapEditor } from '@/components/shared/TipTapEditor'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DialogScrollArea } from '@/components/ui/dialog-scroll-area'
import { Input } from '@/components/ui/input'
import { RequiredMark } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  sanitizeInstructionAttachmentsForPayload,
  validateInstructionAttachments,
} from '@/lib/course-edit/instruction-attachments'
import { editLayout } from '@/lib/course-edit/edit-layout'
import { createDefaultHomeworkRules } from '@/lib/course-edit/homework-rules'
import type { LessonAssignmentUpsertPayload } from '@/lib/course-edit/homework-rules'
import { Message } from '@/lib/Message'
import { parseLessonContent, toRichTextEnvelope } from '@/lib/rich-text'
import type { ICourseDetailLessonRef } from '@/lib/types/features/course-detail-assignments'
import type {
  HomeworkTaskType,
  LessonAssignmentInstructionAttachment,
  LessonAssignmentStatus,
  LessonDetailAssignment,
} from '@/lib/types/lesson'
import { cn } from '@/lib/utils'

export type AssignmentFormDialogMode = 'create' | 'edit'

type AssignmentFormValues = {
  lessonUid: string
  title: string
  taskType: HomeworkTaskType
  descriptionHtml: string
  instructionAttachments: LessonAssignmentInstructionAttachment[]
  deadlineAt: string
  status: LessonAssignmentStatus
  allowFile: boolean
  allowPlainText: boolean
  allowRichText: boolean
  autoClose: boolean
  allowResubmit: boolean
  maxResubmitCount: string
}

type AssignmentFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: AssignmentFormDialogMode
  lessonOptions: ICourseDetailLessonRef[]
  /** Lesson yang sudah memiliki tugas — hanya untuk mode create. */
  existingLessonUids?: ReadonlySet<string>
  editingLessonUid?: string | null
  editingAssignment?: LessonDetailAssignment | null
  loadingAssignment?: boolean
  submitting?: boolean
  onSubmit: (input: {
    lessonUid: string
    payload: LessonAssignmentUpsertPayload
  }) => Promise<void>
}

const TASK_TYPE_OPTIONS = [
  {
    value: 'text' as const,
    label: 'Teks',
    icon: <FileText className="size-3.5" aria-hidden />,
  },
  {
    value: 'quiz' as const,
    label: 'Quiz',
    icon: <ListChecks className="size-3.5" aria-hidden />,
  },
]

function emptyValues(lessonUid = ''): AssignmentFormValues {
  const rules = createDefaultHomeworkRules('text')
  return {
    lessonUid,
    title: '',
    taskType: 'text',
    descriptionHtml: '<p></p>',
    instructionAttachments: rules.instructionAttachments,
    deadlineAt: rules.deadlineAt,
    status: 'DRAFT',
    allowFile: rules.allowFileSubmission,
    allowPlainText: rules.allowPlainTextSubmission,
    allowRichText: rules.allowRichTextSubmission,
    autoClose: rules.autoCloseAfterDeadline,
    allowResubmit: rules.allowResubmit,
    maxResubmitCount: '',
  }
}

function valuesFromAssignment(
  assignment: LessonDetailAssignment,
  lessonUid: string,
): AssignmentFormValues {
  const descriptionHtml =
    assignment.task_description != null
      ? parseLessonContent(assignment.task_description).contentHtml || '<p></p>'
      : '<p></p>'

  return {
    lessonUid,
    title: assignment.title,
    taskType: assignment.task_type,
    descriptionHtml,
    instructionAttachments: [...(assignment.instruction_attachments ?? [])],
    deadlineAt: assignment.deadline_at,
    status: assignment.status,
    allowFile: assignment.allow_file_submission,
    allowPlainText: assignment.allow_plain_text_submission,
    allowRichText: assignment.allow_rich_text_submission,
    autoClose: assignment.auto_close_after_deadline,
    allowResubmit: assignment.allow_resubmit,
    maxResubmitCount:
      assignment.allow_resubmit && assignment.max_resubmit_count != null
        ? String(assignment.max_resubmit_count)
        : '',
  }
}

function hasTextContent(html: string): boolean {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim().length > 0
}

function validate(
  values: AssignmentFormValues,
  mode: AssignmentFormDialogMode,
): string | null {
  if (mode === 'create' && !values.lessonUid) return 'Pilih materi terlebih dahulu.'
  if (!values.title.trim()) return Message.assignment.titleRequired
  if (!values.deadlineAt) return Message.assignment.deadlineRequired
  if (Number.isNaN(new Date(values.deadlineAt).getTime())) {
    return Message.assignment.deadlineInvalid
  }

  if (values.taskType === 'text') {
    if (!hasTextContent(values.descriptionHtml)) {
      return Message.assignment.textDescriptionRequired
    }
    if (!values.allowFile && !values.allowPlainText && !values.allowRichText) {
      return Message.assignment.submitTypeRequired
    }
  }

  const attachmentError = validateInstructionAttachments(values.instructionAttachments)
  if (attachmentError) return attachmentError

  if (values.allowResubmit) {
    const max = Number(values.maxResubmitCount)
    if (!Number.isInteger(max) || max < 1) return Message.assignment.resubmitCountRequired
  }

  return null
}

export function AssignmentFormDialog({
  open,
  onOpenChange,
  mode,
  lessonOptions,
  existingLessonUids,
  editingLessonUid,
  editingAssignment,
  loadingAssignment = false,
  submitting = false,
  onSubmit,
}: AssignmentFormDialogProps) {
  const [values, setValues] = useState<AssignmentFormValues>(() => emptyValues())

  useEffect(() => {
    if (!open) return
    if (mode !== 'edit') {
      setValues(emptyValues())
      return
    }
    if (editingAssignment && editingLessonUid) {
      setValues(valuesFromAssignment(editingAssignment, editingLessonUid))
    } else {
      setValues(emptyValues(editingLessonUid ?? ''))
    }
  }, [open, mode, editingAssignment, editingLessonUid])

  const isEdit = mode === 'edit'

  const availableCreateOptions = useMemo(() => {
    if (!existingLessonUids) return lessonOptions
    return lessonOptions.filter((option) => !existingLessonUids.has(option.uid))
  }, [lessonOptions, existingLessonUids])

  const patch = useCallback((partial: Partial<AssignmentFormValues>) => {
    setValues((current) => ({ ...current, ...partial }))
  }, [setValues])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const validationError = validate(values, mode)
    if (validationError) {
      toast.error(validationError)
      return
    }

    if (values.taskType === 'quiz' && !isEdit) {
      toast.error(
        'Kuis dibuat melalui Editor Kurikulum. Form ini dipakai untuk tugas teks.',
      )
      return
    }

    const deadlineIso = new Date(values.deadlineAt).toISOString()

    const payload: LessonAssignmentUpsertPayload = {
      title: values.title.trim(),
      task_type: values.taskType,
      task_description:
        values.taskType === 'text' ? toRichTextEnvelope(values.descriptionHtml) : null,
      quiz: values.taskType === 'quiz' ? (editingAssignment?.quiz_payload ?? null) : null,
      allow_file_submission: values.taskType === 'quiz' ? false : values.allowFile,
      allow_plain_text_submission: values.taskType === 'quiz' ? false : values.allowPlainText,
      allow_rich_text_submission: values.taskType === 'quiz' ? false : values.allowRichText,
      require_file_description: false,
      instruction_attachments: sanitizeInstructionAttachmentsForPayload(
        values.instructionAttachments,
      ),
      deadline_at: deadlineIso,
      status: values.status,
      auto_close_after_deadline: values.autoClose,
      allow_resubmit: values.allowResubmit,
      max_resubmit_count: values.allowResubmit ? Number(values.maxResubmitCount) : null,
    }

    await onSubmit({ lessonUid: values.lessonUid || editingLessonUid || '', payload })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-2xl border-line-light p-0 sm:max-w-3xl lg:max-w-4xl [--tiptap-toolbar-top:0px]">
        <DialogHeader className="shrink-0 border-b border-line-light px-4 py-4 pr-14 sm:px-6 sm:py-5">
          <DialogTitle className="text-lg font-semibold text-ink-900">
            {isEdit ? 'Edit Tugas' : 'Buat Tugas'}
          </DialogTitle>
          <DialogDescription className="text-sm leading-6 text-ink-500">
            {isEdit
              ? 'Ubah pengaturan tugas pada lesson ini.'
              : 'Buat tugas teks untuk satu lesson. Kuis dibuat lewat Editor Kurikulum.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <DialogScrollArea className="min-h-0 flex-1 space-y-5 px-4 py-5 sm:px-6">
            {mode === 'create' ? (
              <div className="space-y-2">
                <label htmlFor="assignment-lesson" className={editLayout.fieldLabel}>
                  Lesson
                  <RequiredMark />
                </label>
                <Select
                  value={values.lessonUid}
                  onValueChange={(value) => patch({ lessonUid: value })}
                  disabled={submitting}
                >
                  <SelectTrigger id="assignment-lesson" className="w-full rounded-lg">
                    <SelectValue placeholder="Pilih lesson..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCreateOptions.length === 0 ? (
                      <SelectItem value="__none" disabled>
                        Semua lesson sudah memiliki tugas
                      </SelectItem>
                    ) : (
                      availableCreateOptions.map((option) => (
                        <SelectItem key={option.uid} value={option.uid}>
                          {option.moduleTitle} — {option.title}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                <p className={editLayout.meta}>
                  Hanya lesson yang belum memiliki tugas yang ditampilkan.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className={editLayout.fieldLabel}>Lesson</p>
                <p className="rounded-lg border border-line-light bg-paper-paper px-3 py-2 text-sm text-ink-700">
                  {loadingAssignment
                    ? 'Memuat tugas...'
                    : lessonOptions.find((option) => option.uid === editingLessonUid)?.title ??
                      editingLessonUid ??
                      '—'}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="assignment-title" className={editLayout.fieldLabel}>
                Judul tugas
                <RequiredMark />
              </label>
              <Input
                id="assignment-title"
                value={values.title}
                onChange={(event) => patch({ title: event.target.value })}
                placeholder="Contoh: Tugas Praktik HTTP"
                maxLength={255}
                disabled={submitting || loadingAssignment}
                className="rounded-lg"
                required
              />
              <p className={editLayout.meta}>
                Judul ini ditampilkan ke peserta di halaman tugas.
              </p>
            </div>

            <div className="space-y-2">
              <p className={editLayout.fieldLabel}>Tipe tugas</p>
              <SegmentedControl<HomeworkTaskType>
                value={values.taskType}
                options={TASK_TYPE_OPTIONS}
                onChange={(taskType) => patch({ taskType })}
                ariaLabel="Pilih tipe tugas lesson"
                className={cn((submitting || isEdit) && 'pointer-events-none opacity-60')}
              />
              <p className={editLayout.meta}>
                {isEdit
                  ? 'Jenis tugas tidak bisa diubah. Konten kuis diedit lewat Editor Kurikulum.'
                  : 'Form ini membuat tugas teks. Kuis dibuat lewat Editor Kurikulum.'}
              </p>
            </div>

            {values.taskType === 'text' ? (
              <div className="space-y-2">
                <p className={editLayout.fieldLabel}>
                  Instruksi tugas
                  <RequiredMark />
                </p>
                <TiptapEditor
                  key={`${mode}-${editingAssignment?.uid ?? 'new'}`}
                  variant="compact"
                  initialContent={values.descriptionHtml}
                  onChange={(html) => patch({ descriptionHtml: html })}
                  placeholder="Contoh: Buat ringkasan 200 kata dari materi lesson ini."
                />
              </div>
            ) : (
              <p className={editLayout.body}>
                {isEdit
                  ? 'Konten kuis diedit lewat Editor Kurikulum.'
                  : 'Kuis dibuat lewat Editor Kurikulum. Pilih Teks untuk membuat tugas di form ini.'}
              </p>
            )}

            <InstructionAttachmentsField
              attachments={values.instructionAttachments}
              onChange={(instructionAttachments) => patch({ instructionAttachments })}
            />

            <div className="space-y-4 border-t border-line-light pt-5">
              <div className="space-y-1">
                <h4 className={editLayout.panelTitle}>Aturan pengumpulan</h4>
                <p className={editLayout.body}>
                  Atur kapan tugas terbuka dan bagaimana peserta mengumpulkan jawaban.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="assignment-status" className={editLayout.fieldLabel}>
                    Status
                  </label>
                  <Select
                    value={values.status}
                    onValueChange={(value) => patch({ status: value as LessonAssignmentStatus })}
                    disabled={submitting || loadingAssignment}
                  >
                    <SelectTrigger id="assignment-status" className={editLayout.selectTrigger}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DRAFT">Draft</SelectItem>
                      <SelectItem value="TERBIT">Terbit</SelectItem>
                      <SelectItem value="DITUTUP">Ditutup</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="assignment-deadline" className={editLayout.fieldLabel}>
                    Batas waktu
                    <RequiredMark />
                  </label>
                  <DateTimePicker
                    id="assignment-deadline"
                    value={values.deadlineAt}
                    onChange={(deadlineAt) => patch({ deadlineAt })}
                    disabled={submitting || loadingAssignment}
                  />
                </div>
              </div>

              {values.taskType === 'text' ? (
                <div className="space-y-3">
                  <p className={editLayout.fieldLabel}>
                    Metode pengumpulan
                    <RequiredMark />
                  </p>
                  <label className="flex items-center gap-2 text-sm text-ink-700">
                    <Checkbox
                      checked={values.allowPlainText}
                      onCheckedChange={(checked) => patch({ allowPlainText: checked === true })}
                      disabled={submitting || loadingAssignment}
                    />
                    Teks biasa
                  </label>
                  <label className="flex items-center gap-2 text-sm text-ink-700">
                    <Checkbox
                      checked={values.allowRichText}
                      onCheckedChange={(checked) => patch({ allowRichText: checked === true })}
                      disabled={submitting || loadingAssignment}
                    />
                    Teks berformat
                  </label>
                  <label className="flex items-center gap-2 text-sm text-ink-700">
                    <Checkbox
                      checked={values.allowFile}
                      onCheckedChange={(checked) => patch({ allowFile: checked === true })}
                      disabled={submitting || loadingAssignment}
                    />
                    Unggah file
                  </label>
                </div>
              ) : null}

              <div className="space-y-3 border-t border-line-light pt-4">
                <label className="flex items-center gap-2 text-sm text-ink-700">
                  <Checkbox
                    checked={values.autoClose}
                    onCheckedChange={(checked) => patch({ autoClose: checked === true })}
                    disabled={submitting || loadingAssignment}
                  />
                  Tutup otomatis melewati batas waktu
                </label>
                <label className="flex items-center gap-2 text-sm text-ink-700">
                  <Checkbox
                    checked={values.allowResubmit}
                    onCheckedChange={(checked) => {
                      const next = checked === true
                      patch({
                        allowResubmit: next,
                        maxResubmitCount:
                          next && !values.maxResubmitCount ? '1' : values.maxResubmitCount,
                      })
                    }}
                    disabled={submitting || loadingAssignment}
                  />
                  Izinkan pengumpulan ulang
                </label>
                {values.allowResubmit ? (
                  <div className="space-y-2 pl-6">
                    <label htmlFor="assignment-max-resubmit" className={editLayout.fieldLabel}>
                      Jumlah pengumpulan ulang (min. 1)
                      <RequiredMark />
                    </label>
                    <Input
                      id="assignment-max-resubmit"
                      type="number"
                      min={1}
                      max={99}
                      value={values.maxResubmitCount}
                      onChange={(event) => patch({ maxResubmitCount: event.target.value })}
                      disabled={submitting || loadingAssignment}
                      className="max-w-28 rounded-lg"
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </DialogScrollArea>

          <DialogFooter className="shrink-0 border-t border-line-light px-4 py-4 sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting || loadingAssignment}
            >
              Batal
            </Button>
            <Button type="submit" className="px-5" disabled={submitting || loadingAssignment}>
              {submitting || loadingAssignment ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
                  Menyimpan...
                </>
              ) : isEdit ? (
                'Simpan Perubahan'
              ) : (
                'Buat Tugas'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
