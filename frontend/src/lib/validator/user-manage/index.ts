import type {
  BatchUpdateUserRolePayload,
  ManagedUserListParams,
  UpdateUserRolePayload,
} from '@/lib/user-manage/types'
import { getValidationMessage, parseWithValidationMessage } from '../errors'
import {
  batchUpdateUserRolePayloadSchema,
  managedUserListParamsSchema,
  managedUserUidParamSchema,
  updateUserRolePayloadSchema,
  type BatchUpdateUserRolePayloadValidated,
  type ManagedUserListParamsValidated,
  type UpdateUserRolePayloadValidated,
} from '../user-manage.schema'

export * from '../user-manage.schema'

export function parseManagedUserListParams(
  params?: ManagedUserListParams,
  fallback = 'Parameter daftar pengguna tidak valid',
): ManagedUserListParamsValidated {
  return parseWithValidationMessage(managedUserListParamsSchema, params ?? {}, fallback)
}

export function parseUpdateUserRolePayload(
  payload: UpdateUserRolePayload,
  fallback = 'Data perubahan peran tidak valid',
): UpdateUserRolePayloadValidated {
  return parseWithValidationMessage(updateUserRolePayloadSchema, payload, fallback)
}

export function parseBatchUpdateUserRolePayload(
  payload: BatchUpdateUserRolePayload,
  fallback = 'Data perubahan peran tidak valid',
): BatchUpdateUserRolePayloadValidated {
  return parseWithValidationMessage(batchUpdateUserRolePayloadSchema, payload, fallback)
}

export function parseManagedUserUidParam(uid: string, fallback = 'Data pengguna tidak valid'): string {
  return parseWithValidationMessage(managedUserUidParamSchema, uid, fallback)
}

export function getManagedUserListParamsValidationMessage(params?: ManagedUserListParams): string | null {
  const result = managedUserListParamsSchema.safeParse(params ?? {})
  if (!result.success) return getValidationMessage(result.error)
  return null
}
