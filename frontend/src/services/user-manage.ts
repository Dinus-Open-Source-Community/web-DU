import { api } from './axios'
import { sanitizeApiMessage, unwrapApiResponse } from './api-error'
import { API_ROUTES } from './api-path'
import type { IResponse } from '@/lib/types/api'
import type { ManagedUserDetailApiResponse } from '@/lib/user-manage/user-detail-api-types'
import type {
  BatchUpdateUserRolePayload,
  BatchUpdateUserRoleResponse,
  ManagedUserItem,
  ManagedUserListParams,
  ManagedUsersListResponse,
  UpdateUserRolePayload,
} from '@/lib/user-manage/types'
import type { UserRole } from '@/lib/types/user'
import type { ResolvedSubmissionGraderProfile } from '@/lib/course-detail/staff-submission-grader-presenter'
import {
  parseBatchUpdateUserRolePayload,
  parseManagedUserListParams,
  parseManagedUserUidParam,
  parseUpdateUserRolePayload,
} from '@/lib/validator/user-manage'

function normalizeProfileRole(role: string): UserRole | null {
  if (role === 'super_admin' || role === 'admin' || role === 'mentor' || role === 'student') {
    return role
  }
  return null
}

export async function fetchUserProfileLite(uid: string): Promise<ResolvedSubmissionGraderProfile> {
  const data = await fetchManagedUserDetail(uid)

  return {
    uid: data.uid,
    name: data.name,
    avatar_url: data.avatar_url ?? '',
    role: normalizeProfileRole(data.role),
  }
}

export async function fetchManagedUserDetail(uid: string) {
  const validatedUid = parseManagedUserUidParam(uid)
  const response = await api.get<IResponse<ManagedUserDetailApiResponse>>(
    API_ROUTES.user.getUserByUid(validatedUid),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil detail pengguna')
}

export async function fetchManagedUsers(params?: ManagedUserListParams) {
  const validatedParams = parseManagedUserListParams(params)
  const response = await api.get<IResponse<ManagedUsersListResponse>>(
    API_ROUTES.user.getAllManagedUsers(validatedParams),
  )
  return unwrapApiResponse(response.data, 'Gagal mengambil daftar pengguna')
}

export async function updateManagedUserRole(uid: string, payload: UpdateUserRolePayload) {
  const validatedUid = parseManagedUserUidParam(uid)
  const validatedPayload = parseUpdateUserRolePayload(payload)
  const response = await api.patch<IResponse<ManagedUserItem>>(
    API_ROUTES.user.updateUserRoleByUid(validatedUid),
    validatedPayload,
  )
  return unwrapApiResponse(response.data, 'Gagal memperbarui peran pengguna')
}

export async function batchUpdateManagedUserRole(payload: BatchUpdateUserRolePayload) {
  const validatedPayload = parseBatchUpdateUserRolePayload(payload)
  const response = await api.patch<IResponse<BatchUpdateUserRoleResponse>>(
    API_ROUTES.user.batchUpdateUserRole,
    validatedPayload,
  )
  return unwrapApiResponse(response.data, 'Gagal memperbarui peran pengguna secara massal')
}

export async function deleteManagedUser(uid: string) {
  const validatedUid = parseManagedUserUidParam(uid)
  const response = await api.delete<IResponse<null>>(
    API_ROUTES.user.deleteManagedUserByUid(validatedUid),
  )

  if (response.data.success === false) {
    throw new Error(sanitizeApiMessage(response.data.message, 'Gagal menghapus pengguna'))
  }

  return response.data
}
