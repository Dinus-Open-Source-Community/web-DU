import { z } from 'zod'
import { ASSIGNABLE_USER_ROLES } from '@/lib/user-manage/types'
import { beResolvableUidSchema, paginationPageSchema, paginationPerPageSchema, resolvableUidSchema } from './common'

export const assignableUserRoleSchema = z.enum(ASSIGNABLE_USER_ROLES, {
  message: 'Peran pengguna tidak valid',
})

/** Filter role pada GET /user/manage/all — termasuk super_admin untuk halaman administrator. */
export const managedUserListRoleFilterSchema = z.enum(
  [...ASSIGNABLE_USER_ROLES, 'super_admin'] as const,
  { message: 'Filter peran tidak valid' },
)

export const managedUserListSortSchema = z.enum(['created_at', 'name'], {
  message: 'Urutan data tidak valid',
})

export const managedUserListOrderSchema = z.enum(['asc', 'desc'], {
  message: 'Arah urutan tidak valid',
})

export const managedUserListParamsSchema = z
  .object({
    page: paginationPageSchema.optional(),
    per_page: paginationPerPageSchema.optional(),
    role: managedUserListRoleFilterSchema.optional(),
    search: z
      .string()
      .trim()
      .max(200, 'Kata kunci pencarian maksimal 200 karakter')
      .optional(),
    sort: managedUserListSortSchema.optional(),
    order: managedUserListOrderSchema.optional(),
  })
  .strict()

export const updateUserRolePayloadSchema = z
  .object({
    role: assignableUserRoleSchema,
  })
  .strict()

export const batchUpdateUserRolePayloadSchema = z
  .object({
    user_uids: z
      .array(resolvableUidSchema('Pengguna'))
      .min(1, 'Pilih minimal satu pengguna'),
    role: assignableUserRoleSchema,
  })
  .strict()

export const managedUserUidParamSchema = beResolvableUidSchema

export type ManagedUserListParamsValidated = z.infer<typeof managedUserListParamsSchema>
export type UpdateUserRolePayloadValidated = z.infer<typeof updateUserRolePayloadSchema>
export type BatchUpdateUserRolePayloadValidated = z.infer<typeof batchUpdateUserRolePayloadSchema>
