import type {
  CourseFormValues,
  CreateCoursePayload,
  UpdateCoursePayload,
  UpdateCourseStatusRequest,
} from '@/lib/course-form/types'
import { getValidationMessage, parseWithValidationMessage } from '../errors'
import {
  courseFormValuesSchema,
  courseUidParamSchema,
  createCoursePayloadSchema,
  updateCoursePayloadSchema,
  updateCourseStatusRequestSchema,
  type CourseFormValuesValidated,
  type CreateCoursePayloadValidated,
  type UpdateCoursePayloadValidated,
  type UpdateCourseStatusRequestValidated,
} from '../course-form.schema'

export * from '../course-form.schema'

export function parseCreateCoursePayload(
  payload: CreateCoursePayload,
  fallback = 'Data kursus tidak valid',
): CreateCoursePayloadValidated {
  return parseWithValidationMessage(createCoursePayloadSchema, payload, fallback)
}

export function parseUpdateCoursePayload(
  payload: UpdateCoursePayload,
  fallback = 'Data pembaruan kursus tidak valid',
): UpdateCoursePayloadValidated {
  return parseWithValidationMessage(updateCoursePayloadSchema, payload, fallback)
}

export function parseUpdateCourseStatusRequest(
  request: UpdateCourseStatusRequest,
  fallback = 'Permintaan pembaruan status kursus tidak valid',
): UpdateCourseStatusRequestValidated {
  return parseWithValidationMessage(updateCourseStatusRequestSchema, request, fallback)
}

export function parseCourseFormValues(
  values: CourseFormValues,
  fallback = 'Form kursus tidak valid',
): CourseFormValuesValidated {
  return parseWithValidationMessage(courseFormValuesSchema, values, fallback)
}

export function parseCourseUidParam(uid: string, fallback = 'Data kursus tidak valid'): string {
  return parseWithValidationMessage(courseUidParamSchema, uid, fallback)
}

export function getCourseFormValidationMessage(values: CourseFormValues): string | null {
  const result = courseFormValuesSchema.safeParse(values)
  if (result.success) return null

  // Ambil satu pesan per field; issue lanjutan (mis. refine setelah min)
  // biasanya hanya akibat dari issue pertama pada field yang sama.
  const messageByPath = new Map<string, string>()
  for (const issue of result.error.issues) {
    const path = issue.path.join('.')
    if (!messageByPath.has(path)) messageByPath.set(path, issue.message)
  }

  const messages = [...messageByPath.values()]
  if (messages.length <= 1) return getValidationMessage(result.error)

  // Tampilkan semua isian yang bermasalah sekaligus agar pengguna tidak
  // memperbaiki form satu per satu.
  const detail = messages
    .map((message) => (message.endsWith('.') ? message : `${message}.`))
    .join(' ')
  return `Lengkapi form kursus: ${detail}`
}
