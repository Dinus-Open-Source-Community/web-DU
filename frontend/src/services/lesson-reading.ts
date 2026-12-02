import type { LessonReadingRecord, LessonReadingStatus } from '@/lib/lesson-reading/types'
import type {
  LessonReadingRecordApi,
  LessonReadingStatusApi,
} from '@/lib/lesson-reading/api-types'
import {
  mapLessonReadingHistory,
  mapLessonReadingStatus,
} from '@/lib/lesson-reading/mappers'
import { unwrapApiResponse, sanitizeApiMessage } from './api-error'
import { API_ROUTES, type IQueryParamsPayload } from './api-path'
import { api } from './axios'
import type { IResponse } from '@/lib/types/api'

export async function fetchLessonReadingStatus(lessonUid: string): Promise<LessonReadingStatus> {
  const response = await api.get<IResponse<LessonReadingStatusApi>>(
    API_ROUTES.lessons.read.getStatusByLessonUid(lessonUid),
  )
  const data = unwrapApiResponse(response.data, 'Gagal mengambil status baca materi')
  return mapLessonReadingStatus(data)
}

/** Sementara tidak dipakai — tunggu perbaikan route my-history di BE. */
export async function fetchMyLessonReadingHistory(
  params?: IQueryParamsPayload,
): Promise<LessonReadingRecord[]> {
  const response = await api.get<IResponse<LessonReadingRecordApi[]>>(
    API_ROUTES.lessons.readings.getMyHistory(params),
  )
  const data = unwrapApiResponse(response.data, 'Gagal mengambil riwayat baca materi')
  return mapLessonReadingHistory(data)
}

export async function markLessonAsRead(lessonUid: string): Promise<LessonReadingRecord | null> {
  const response = await api.post<IResponse<LessonReadingRecordApi>>(
    API_ROUTES.lessons.read.markByLessonUid(lessonUid),
  )

  if (response.data.success === false) {
    throw new Error(sanitizeApiMessage(response.data.message, 'Gagal menandai materi sebagai sudah dibaca'))
  }

  const records = mapLessonReadingHistory(
    response.data.data == null ? [] : [response.data.data],
  )

  return records[0] ?? null
}
