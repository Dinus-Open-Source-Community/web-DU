import { isAxiosError } from 'axios'

import type { IResponse } from '@/lib/types/api'
import type { LessonStatus } from '@/lib/types/lesson'

/** Kondisi tampilan pembaca materi saat materi tidak bisa dirender. */
export type LessonAccessState = 'available' | 'draft' | 'closed' | 'empty' | 'missing'

type LessonStatusPayload = { status?: LessonStatus } | null

/**
 * Backend membalas 404 dengan `data.status` saat student membuka materi yang
 * belum diterbitkan (DRAFT/DITUTUP). Ambil status itu untuk memilih pesan.
 */
export function lessonStatusFromError(error: unknown): LessonStatus | null {
  if (!isAxiosError<IResponse<LessonStatusPayload>>(error)) return null

  const status = error.response?.data?.data?.status
  if (status === 'DRAFT' || status === 'TERBIT' || status === 'DITUTUP') return status
  return null
}

type LessonAccessCopy = { title: string; description?: string }

export const LESSON_ACCESS_COPY: Record<Exclude<LessonAccessState, 'available'>, LessonAccessCopy> = {
  draft: {
    title: 'Materi masih berstatus draft',
    description: 'Materi ini belum diterbitkan oleh mentor, jadi belum bisa dibuka.',
  },
  closed: {
    title: 'Materi sudah ditutup',
    description: 'Materi ini sudah tidak dibuka lagi. Hubungi mentor bila kamu masih memerlukannya.',
  },
  empty: {
    title: 'Belum ada materi yang diterbitkan',
    description: 'Materi kursus ini belum tersedia untuk siswa.',
  },
  missing: {
    title: 'Materi tidak ditemukan',
    description: 'Materi ini tidak tersedia atau sudah dihapus.',
  },
}
