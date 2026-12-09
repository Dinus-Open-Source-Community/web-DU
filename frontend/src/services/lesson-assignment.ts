import type { LessonAssignmentSubmissionBundleApiRaw, LessonAssignmentSubmissionJsonBody } from '@/lib/lesson-assignment/api-types'
import {
  mapLessonAssignmentSubmissionBundle,
  mapLessonAssignmentSubmissionResponse,
} from '@/lib/lesson-assignment/mappers'
import type { LessonAssignmentSubmissionBundle } from '@/lib/lesson-assignment/types'
import type { SubmitLessonAssignmentPayload } from '@/lib/lesson-assignment/submission-draft'
import type { LessonDetailAssignment } from '@/lib/types/lesson'
import {
  buildSubmissionValidationContext,
  parseLessonAssignmentSubmissionInput,
  parseLessonUidParam,
} from '@/lib/validator/lesson-assignment'
import { API_ROUTES } from './api-path'
import { api } from './axios'
import { isConflictFromError, isNotFoundApiError, unwrapApiResponse, withApiErrorHandling } from './api-error'
import type { IResponse } from '@/lib/types/api'

export type SubmitLessonAssignmentInput = SubmitLessonAssignmentPayload

export type SubmitLessonAssignmentOptions = {
  assignment: LessonDetailAssignment
  priorFileUrl?: string | null
  hasExistingSubmission: boolean
}

function isAlreadySubmittedError(error: unknown) {
  return isConflictFromError(error)
}

export async function markLessonAssignmentViewed(lessonUid: string) {
  return withApiErrorHandling(async () => {
    const validatedLessonUid = parseLessonUidParam(lessonUid)
    await api.post(API_ROUTES.lessons.assignment.viewByLessonUid(validatedLessonUid))
  }, 'Gagal menandai tugas dibuka')
}

export async function fetchMyLessonAssignmentSubmission(
  lessonUid: string,
): Promise<LessonAssignmentSubmissionBundle | null> {
  return withApiErrorHandling(async () => {
    const validatedLessonUid = parseLessonUidParam(lessonUid)
    try {
      const response = await api.get<IResponse<LessonAssignmentSubmissionBundleApiRaw>>(
        API_ROUTES.lessons.assignment.submission.getByLessonUid(validatedLessonUid),
      )
      const data = unwrapApiResponse(response.data, 'Gagal mengambil kiriman tugas')
      return mapLessonAssignmentSubmissionBundle(data)
    } catch (error) {
      if (error instanceof Error && isNotFoundApiError(error)) return null
      throw error
    }
  }, 'Gagal mengambil kiriman tugas')
}

function buildSubmissionFormData(input: SubmitLessonAssignmentInput) {
  const formData = new FormData()

  if (input.plainText !== undefined) formData.append('plain_text', input.plainText)
  if (input.richText !== undefined) formData.append('rich_text', JSON.stringify(input.richText))
  if (input.fileDescription !== undefined) {
    formData.append('file_description', input.fileDescription)
  }
  if (input.quizAnswers !== undefined) {
    formData.append('quiz_answers', JSON.stringify(input.quizAnswers))
  }
  if (input.file) formData.append('file', input.file)

  return formData
}

function buildSubmissionJsonBody(input: SubmitLessonAssignmentInput): LessonAssignmentSubmissionJsonBody {
  const body: LessonAssignmentSubmissionJsonBody = { remove_file: false }

  if (input.plainText !== undefined) body.plain_text = input.plainText
  if (input.richText != null) body.rich_text = input.richText
  if (input.fileDescription !== undefined) body.file_description = input.fileDescription
  if (input.quizAnswers !== undefined) body.quiz_answers = input.quizAnswers

  return body
}

async function postSubmission(lessonUid: string, input: SubmitLessonAssignmentInput) {
  const useMultipart = Boolean(input.file)

  if (useMultipart) {
    const response = await api.post<IResponse<LessonAssignmentSubmissionBundleApiRaw>>(
      API_ROUTES.lessons.assignment.submission.createByLessonUid(lessonUid),
      buildSubmissionFormData(input),
    )
    const data = unwrapApiResponse(response.data, 'Gagal mengumpulkan tugas')
    return mapLessonAssignmentSubmissionResponse(data)
  }

  const response = await api.post<IResponse<LessonAssignmentSubmissionBundleApiRaw>>(
    API_ROUTES.lessons.assignment.submission.createByLessonUid(lessonUid),
    buildSubmissionJsonBody(input),
  )
  const data = unwrapApiResponse(response.data, 'Gagal mengumpulkan tugas')
  return mapLessonAssignmentSubmissionResponse(data)
}

async function putSubmission(lessonUid: string, input: SubmitLessonAssignmentInput) {
  const useMultipart = Boolean(input.file)

  if (useMultipart) {
    const response = await api.put<IResponse<LessonAssignmentSubmissionBundleApiRaw>>(
      API_ROUTES.lessons.assignment.submission.updateByLessonUid(lessonUid),
      buildSubmissionFormData(input),
    )
    const data = unwrapApiResponse(response.data, 'Gagal memperbarui tugas')
    return mapLessonAssignmentSubmissionResponse(data)
  }

  const response = await api.put<IResponse<LessonAssignmentSubmissionBundleApiRaw>>(
    API_ROUTES.lessons.assignment.submission.updateByLessonUid(lessonUid),
    buildSubmissionJsonBody(input),
  )
  const data = unwrapApiResponse(response.data, 'Gagal memperbarui tugas')
  return mapLessonAssignmentSubmissionResponse(data)
}

export async function submitLessonAssignment(
  lessonUid: string,
  input: SubmitLessonAssignmentInput,
  options: SubmitLessonAssignmentOptions,
) {
  return withApiErrorHandling(async () => {
    const validatedLessonUid = parseLessonUidParam(lessonUid)
    const validatedInput = parseLessonAssignmentSubmissionInput(
      input,
      buildSubmissionValidationContext(options.assignment, options.priorFileUrl),
    )

    if (options.hasExistingSubmission) {
      return putSubmission(validatedLessonUid, validatedInput)
    }

    try {
      return await postSubmission(validatedLessonUid, validatedInput)
    } catch (error) {
      if (error instanceof Error && isAlreadySubmittedError(error)) {
        return putSubmission(validatedLessonUid, validatedInput)
      }
      throw error
    }
  }, 'Gagal mengumpulkan tugas')
}

export type UploadedInstructionAttachment = {
  url: string
  name: string
  mime: string
  size: number
}

export async function uploadLessonAssignmentAttachment(
  file: File,
): Promise<UploadedInstructionAttachment> {
  return withApiErrorHandling(async () => {
    const formData = new FormData()
    formData.append('file', file)

    const response = await api.post<IResponse<UploadedInstructionAttachment>>(
      API_ROUTES.lessons.assignment.uploadAttachment,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    )
    return unwrapApiResponse(response.data, 'Gagal mengunggah lampiran')
  }, 'Gagal mengunggah lampiran')
}

export async function uploadLessonAssignmentImage(file: File): Promise<string> {
  return withApiErrorHandling(async () => {
    const formData = new FormData()
    formData.append('image', file)

    const response = await api.post<IResponse<{ url: string }>>(
      API_ROUTES.lessons.assignment.uploadImage,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    )
    const data = unwrapApiResponse(response.data, 'Gagal mengunggah gambar')
    return data.url
  }, 'Gagal mengunggah gambar')
}

