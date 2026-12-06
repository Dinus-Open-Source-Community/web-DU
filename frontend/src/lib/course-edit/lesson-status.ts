import type { LessonStatus } from '@/lib/types/lesson'

export type LessonStatusMeta = {
  value: LessonStatus
  label: string
  badgeClassName: string
}

export const LESSON_STATUS_OPTIONS: LessonStatusMeta[] = [
  {
    value: 'DRAFT',
    label: 'Draft',
    badgeClassName: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  {
    value: 'TERBIT',
    label: 'Terbit',
    badgeClassName: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  {
    value: 'DITUTUP',
    label: 'Tutup',
    badgeClassName: 'border-line-light bg-paper-paper text-ink-500',
  },
]

export function lessonStatusMeta(status?: LessonStatus | null): LessonStatusMeta {
  return (
    LESSON_STATUS_OPTIONS.find((option) => option.value === status) ??
    LESSON_STATUS_OPTIONS[0]
  )
}
