import { api } from './axios'
import { unwrapApiResponse } from './api-error'
import { API_ROUTES, type IQueryParamsPayload } from './api-path'
import type { IResponse } from '@/lib/types/api'
import type {
  ICategoryItem,
  ICategoryListResponse,
  ICourseListResponse,
  ICourseMentorListResponse,
  ICourseStudentListResponse,
  ICourseTypeListResponse,
  CourseReadingProgress,
  IDetailCourseResponse,
} from '@/lib/types/course'
import {
  buildCreateCourseFormData,
  buildUpdateCourseFormData,
} from '@/lib/course-form/build-form-data'
import type {
  CreateCoursePayload,
  UpdateCoursePayload,
  UpdateCourseStatusRequest,
} from '@/lib/course-form/types'
import {
  parseAssignMentorsCourseUidParam,
  parseAssignMentorsToCoursePayload,
} from '@/lib/validator/course-mentor'
import { normalizeCourseDetailItem } from '@/lib/course-review/mappers'
import type { ManagedUserItem } from '@/lib/types/features/user-manage'
import type {
  CreateCourseReviewPayload,
  CreateCourseReviewReplyPayload,
  CreateCourseReviewReplyResponse,
  CreateCourseReviewResponse,
} from '@/lib/course-review/types'
import {
  parseCourseUidParam,
  parseCreateCoursePayload,
  parseUpdateCoursePayload,
  parseUpdateCourseStatusRequest,
} from '@/lib/validator/course-form'
import {
  parseCourseReviewReplyParams,
  parseCreateCourseReviewPayload,
  parseCreateCourseReviewReplyPayload,
} from '@/lib/validator/course-review'
import { parseCourseListParams, parseJoinCourseUidParam } from '@/lib/validator/query'

export type { CreateCoursePayload, UpdateCoursePayload, UpdateCourseStatusRequest }
import type {
  AssignMentorsToCoursePayload,
  AssignMentorsToCourseResponse,
} from '@/lib/course-mentor/types'
import type { ICourseDetailModule } from '@/lib/types/module'
import { fetchLessonsByModuleUid } from './lessons'
import { fetchModulesByCourseUid } from './module'

export async function fetchCourses(params?: IQueryParamsPayload) {
  const validatedParams = parseCourseListParams(params)
  const response = await api.get<IResponse<ICourseListResponse>>(
    API_ROUTES.courses.getAll(validatedParams),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil daftar kursus')
}

/** Staff list — includes DRAFT/TIDAK ACTIVE for admin; mentor scoped server-side. */
export async function fetchAdminCourses(params?: IQueryParamsPayload) {
  const validatedParams = parseCourseListParams(params)
  const response = await api.get<IResponse<ICourseListResponse>>(
    API_ROUTES.admin.courses.getAll(validatedParams),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil daftar kursus')
}

const ADMIN_COURSES_MAX_PER_PAGE = 100

/** Ambil seluruh halaman daftar kursus staff (BE max `per_page` = 100). */
export async function fetchAllAdminCourses(
  params?: IQueryParamsPayload,
): Promise<ICourseListResponse> {
  const firstPage = await fetchAdminCourses({
    ...params,
    page: 1,
    per_page: ADMIN_COURSES_MAX_PER_PAGE,
  })

  const totalPages = Math.max(firstPage.meta.total_pages, 1)
  if (totalPages <= 1) return firstPage

  const courses = [...firstPage.courses]

  for (let page = 2; page <= totalPages; page += 1) {
    try {
      const nextPage = await fetchAdminCourses({
        ...params,
        page,
        per_page: ADMIN_COURSES_MAX_PER_PAGE,
      })
      courses.push(...nextPage.courses)
    } catch {
      break
    }
  }

  return {
    courses,
    meta: {
      ...firstPage.meta,
      current_page: 1,
      per_page: courses.length,
      total: courses.length,
      total_pages: 1,
    },
  }
}

export async function fetchCourseByUid(uid: string) {
  const validatedUid = parseCourseUidParam(uid)
  const response = await api.get<IResponse<IDetailCourseResponse>>(
    API_ROUTES.courses.getByUid(validatedUid),
  )
  const course = unwrapApiResponse(response.data, 'Gagal mengambil detail kursus')
  return normalizeCourseDetailItem(course)
}

export async function fetchAdminCourseByUid(uid: string) {
  const validatedUid = parseCourseUidParam(uid)
  const response = await api.get<IResponse<IDetailCourseResponse>>(API_ROUTES.admin.courses.getByUid(validatedUid))
  return normalizeCourseDetailItem(unwrapApiResponse(response.data, 'Gagal mengambil detail kursus'))
}

export async function fetchCourseCategories(params?: IQueryParamsPayload) {
  const response = await api.get<IResponse<ICategoryListResponse>>(
    API_ROUTES.courseCategories.getAll(params),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil kategori kursus')
}

export async function fetchCourseCategoryByUid(id: string) {
  const response = await api.get<IResponse<ICategoryItem>>(
    API_ROUTES.courseCategories.getByUid(id),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil kategori kursus')
}

export async function fetchCourseTypes(params?: IQueryParamsPayload) {
  const response = await api.get<IResponse<ICourseTypeListResponse>>(
    API_ROUTES.courseTypes.getAll(params),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil tipe kursus')
}

export async function createCourse(payload: CreateCoursePayload) {
  const validatedPayload = parseCreateCoursePayload(payload)
  const formData = buildCreateCourseFormData(validatedPayload)
  const response = await api.post<IResponse<IDetailCourseResponse>>(API_ROUTES.courses.create, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return unwrapApiResponse(response.data, 'Gagal membuat kursus')
}

export async function updateCourse(uid: string, payload: UpdateCoursePayload) {
  const validatedUid = parseCourseUidParam(uid)
  const validatedPayload = parseUpdateCoursePayload(payload)
  const formData = buildUpdateCourseFormData(validatedPayload)
  const response = await api.put<IResponse<IDetailCourseResponse>>(
    API_ROUTES.courses.updateByUid(validatedUid),
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  )
  return unwrapApiResponse(response.data, 'Gagal memperbarui kursus')
}

/**
 * PATCH /courses/:id/status
 * - Tanpa request body (hanya course UID di path)
 * - BE mengubah `status` → ACTIVE dan `is_published` → true
 */
export async function updateCourseStatus(request: UpdateCourseStatusRequest) {
  const validatedRequest = parseUpdateCourseStatusRequest(request)
  const response = await api.patch<IResponse<IDetailCourseResponse>>(
    API_ROUTES.courses.updateStatusByUid(validatedRequest.courseUid),
  )
  return unwrapApiResponse(response.data, 'Gagal memperbarui status kursus')
}

export async function archiveCourse(uid: string) {
  const validatedUid = parseCourseUidParam(uid)
  const response = await api.patch<IResponse<DeleteCourseResponse>>(
    API_ROUTES.courses.archiveByUid(validatedUid),
  )
  return unwrapApiResponse(response.data, 'Gagal mengarsipkan kursus')
}

export type DeleteCourseResponse = {
  uid: string
  status: string
}

/**
 * DELETE /courses/:id — soft delete: status TIDAK ACTIVE, is_published false.
 */
export async function deleteCourse(uid: string) {
  const validatedUid = parseCourseUidParam(uid)
  const response = await api.delete<IResponse<DeleteCourseResponse>>(
    API_ROUTES.courses.deleteByUid(validatedUid),
  )
  return unwrapApiResponse(response.data, 'Gagal menghapus kursus')
}

export interface JoinCourseResponse {
  enrollment: { uid: string; user_uid: string; course_uid: string; status: string }
}

export async function joinCourse(courseUid: string) {
  const validatedUid = parseJoinCourseUidParam(courseUid)
  const response = await api.post<IResponse<JoinCourseResponse>>(
    API_ROUTES.courses.joinByUid(validatedUid),
  )
  return unwrapApiResponse(response.data, 'Gagal mendaftar kursus')
}

export async function fetchCourseStudents(courseUid: string, params?: IQueryParamsPayload) {
  const response = await api.get<IResponse<ICourseStudentListResponse>>(
    API_ROUTES.courses.getStudentsByUid(courseUid, params),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil peserta kursus')
}

const COURSE_STUDENTS_MAX_PER_PAGE = 100

/** Ambil seluruh halaman peserta kursus (BE max `per_page` = 100). */
export async function fetchAllCourseStudents(
  courseUid: string,
): Promise<ICourseStudentListResponse> {
  const firstPage = await fetchCourseStudents(courseUid, {
    page: 1,
    per_page: COURSE_STUDENTS_MAX_PER_PAGE,
  })

  const totalPages = Math.max(firstPage.meta.total_pages, 1)
  if (totalPages <= 1) return firstPage

  const enrollments = [...(firstPage.enrollments ?? [])]

  for (let page = 2; page <= totalPages; page += 1) {
    try {
      const nextPage = await fetchCourseStudents(courseUid, {
        page,
        per_page: COURSE_STUDENTS_MAX_PER_PAGE,
      })
      enrollments.push(...(nextPage.enrollments ?? []))
    } catch {
      break
    }
  }

  return {
    enrollments,
    meta: {
      ...firstPage.meta,
      current_page: 1,
      per_page: enrollments.length,
      total: enrollments.length,
      total_pages: 1,
    },
  }
}

export async function fetchCourseMentors(courseUid: string, params?: IQueryParamsPayload) {
  const response = await api.get<IResponse<ICourseMentorListResponse>>(
    API_ROUTES.courses.getMentorByUid(courseUid, params),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil mentor kursus')
}

export async function fetchCourseProgress(courseUid: string) {
  const validatedUid = parseCourseUidParam(courseUid)
  const response = await api.get<IResponse<CourseReadingProgress>>(
    API_ROUTES.courses.getProgressByUid(validatedUid),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil kemajuan kursus')
}

export async function createCourseReview(
  courseUid: string,
  payload: CreateCourseReviewPayload,
) {
  const validatedUid = parseCourseUidParam(courseUid)
  const validatedPayload = parseCreateCourseReviewPayload(payload)
  const response = await api.post<IResponse<CreateCourseReviewResponse>>(
    API_ROUTES.courses.createReviewByUid(validatedUid),
    validatedPayload,
  )
  return unwrapApiResponse(response.data, 'Gagal mengirim ulasan')
}

export async function replyToCourseReview(
  courseUid: string,
  reviewUid: string,
  payload: CreateCourseReviewReplyPayload,
) {
  const validatedParams = parseCourseReviewReplyParams(courseUid, reviewUid)
  const validatedPayload = parseCreateCourseReviewReplyPayload(payload)
  const response = await api.post<IResponse<CreateCourseReviewReplyResponse>>(
    API_ROUTES.courses.replyReviewByUid(validatedParams.courseUid, validatedParams.reviewUid),
    validatedPayload,
  )
  return unwrapApiResponse(response.data, 'Gagal mengirim balasan ulasan')
}

export async function assignMentorsToCourse(
  courseUid: string,
  payload: AssignMentorsToCoursePayload,
) {
  const validatedCourseUid = parseAssignMentorsCourseUidParam(courseUid)
  const validatedPayload = parseAssignMentorsToCoursePayload(payload)
  const response = await api.post<IResponse<AssignMentorsToCourseResponse>>(
    API_ROUTES.courses.assignMentorsByUid(validatedCourseUid),
    validatedPayload,
  )
  return unwrapApiResponse(response.data, 'Gagal menugaskan mentor ke kursus')
}

export async function unassignMentorsFromCourse(
  courseUid: string,
  payload: AssignMentorsToCoursePayload,
) {
  const validatedCourseUid = parseAssignMentorsCourseUidParam(courseUid)
  const validatedPayload = parseAssignMentorsToCoursePayload(payload)
  const response = await api.post<IResponse<AssignMentorsToCourseResponse>>(
    API_ROUTES.courses.unassignMentorsByUid(validatedCourseUid),
    validatedPayload,
  )
  return unwrapApiResponse(response.data, 'Gagal melepas mentor dari kursus')
}

export function stripLessonsFromModules(
  modules: ICourseDetailModule[],
): ICourseDetailModule[] {
  return modules.map((module) => ({
    ...module,
    lessons: [],
  }))
}

export async function fetchCourseEditSnapshot(courseUid: string) {
  const [course, modulesResponse] = await Promise.all([
    fetchCourseByUid(courseUid),
    fetchModulesByCourseUid(courseUid, { per_page: 100 }),
  ])

  const moduleList = modulesResponse.modules ?? []
  const lessonsByModuleEntries = await Promise.all(
    moduleList.map(async (module) => {
      const lessonsResponse = await fetchLessonsByModuleUid(module.uid, { per_page: 100 })
      return [module.uid, lessonsResponse.lessons ?? []] as const
    }),
  )

  return {
    course,
    modules: stripLessonsFromModules(moduleList),
    lessonsByModule: Object.fromEntries(lessonsByModuleEntries),
  }
}

export { fetchModulesByCourseUid }

export interface CourseCandidateStudentsResponse {
  users: ManagedUserItem[]
  total: number
  current_page?: number
  per_page?: number
  total_pages?: number
}

export interface AddCourseParticipantsPayload {
  student_uids: string[]
}

export interface AddCourseParticipantsResponse {
  course_uid: string
  added_count: number
  skipped_count: number
  added_uids: string[]
}

export async function fetchCourseCandidateStudents(courseUid: string, params?: IQueryParamsPayload) {
  const validatedUid = parseCourseUidParam(courseUid)
  const response = await api.get<IResponse<CourseCandidateStudentsResponse>>(
    API_ROUTES.courses.getCandidateStudentsByUid(validatedUid, params),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil kandidat peserta kursus')
}

export async function addCourseParticipants(
  courseUid: string,
  payload: AddCourseParticipantsPayload,
) {
  const validatedUid = parseCourseUidParam(courseUid)
  const response = await api.post<IResponse<AddCourseParticipantsResponse>>(
    API_ROUTES.courses.addParticipantsByUid(validatedUid),
    payload,
  )
  return unwrapApiResponse(response.data, 'Gagal menambahkan peserta ke kursus')
}

export interface RemoveCourseParticipantResponse {
  course_uid: string
  student_uid: string
}

export async function removeCourseParticipant(courseUid: string, studentUid: string) {
  const validatedUid = parseCourseUidParam(courseUid)
  const response = await api.delete<IResponse<RemoveCourseParticipantResponse>>(
    API_ROUTES.courses.removeParticipantByUid(validatedUid, studentUid),
  )
  return unwrapApiResponse(response.data, 'Gagal menghapus peserta dari kursus')
}
