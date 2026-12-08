import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  buildUserManageColumns,
  getUserDetailPath,
} from '@/components/admin/user-manage/user-manage-columns'
import { UserManageRoleDialog } from '@/components/admin/user-manage/UserManageRoleDialog'
import { AdminDataTable } from '@/components/shared/AdminDataTable'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DataEmptyState } from '@/components/shared/DataEmptyState'
import { Search } from '@/components/ui/search'
import { getUserManageConfig, type UserManageKind } from '@/lib/user-manage/page-config'
import type { AssignableUserRole } from '@/lib/user-manage/types'
import type { ManagedUserRow } from '@/lib/user-manage/view-models'

type UserManagePanelProps = {
  kind: UserManageKind
  rows: ManagedUserRow[]
  initialSearch?: string
  totalUsers?: number
  isLoading?: boolean
  page: number
  totalPages: number
  pageSize?: number
  pageSizeOptions?: number[]
  onPageSizeChange?: (size: number) => void
  onPageChange: (page: number) => void
  onSearch: (search: string) => void
  onUpdateRole: (uid: string, role: AssignableUserRole) => Promise<void>
  onDeleteUser: (uid: string) => Promise<void>
  isMutating?: boolean
}

type RoleDialogState = ManagedUserRow | null
type DeleteDialogState = ManagedUserRow | null

export function UserManagePanel({
  kind,
  rows,
  initialSearch = '',
  totalUsers,
  isLoading = false,
  page,
  totalPages,
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
  onPageChange,
  onSearch,
  onUpdateRole,
  onDeleteUser,
  isMutating = false,
}: UserManagePanelProps) {
  const config = getUserManageConfig(kind)
  const [search, setSearch] = useState(initialSearch)
  const [roleTarget, setRoleTarget] = useState<RoleDialogState>(null)
  const [deleteTarget, setDeleteTarget] = useState<DeleteDialogState>(null)
  const searchTimerRef = useRef<number | null>(null)

  // Ikuti URL saat link hasil pencarian dibuka atau riwayat browser dipakai.
  useEffect(() => {
    setSearch(initialSearch)
  }, [initialSearch])

  const clearSearchTimer = useCallback(() => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current)
      searchTimerRef.current = null
    }
  }, [])

  useEffect(() => clearSearchTimer, [clearSearchTimer])

  // Debounce 300ms: request pencarian baru jalan setelah user berhenti mengetik.
  const handleSearchQueryChange = useCallback(
    (value: string) => {
      setSearch(value)
      clearSearchTimer()
      searchTimerRef.current = window.setTimeout(() => {
        searchTimerRef.current = null
        onSearch(value.trim())
      }, 300)
    },
    [clearSearchTimer, onSearch],
  )

  const columns = useMemo(
    () =>
      buildUserManageColumns({
        kind,
        detailPath: (uid) => getUserDetailPath(kind, uid),
        onChangeRole: setRoleTarget,
        onDelete: setDeleteTarget,
        disabled: isMutating,
      }),
    [kind, isMutating, setRoleTarget, setDeleteTarget],
  )

  const handleDelete = async () => {
    if (!deleteTarget) return
    await onDeleteUser(deleteTarget.uid)
    setDeleteTarget(null)
  }

  return (
    <div className="flex flex-col gap-4">
      <Search
        value={search}
        onChange={(event) => handleSearchQueryChange(event.target.value)}
        placeholder={config.searchPlaceholder}
        aria-label={config.searchPlaceholder}
        containerClassName="max-w-md"
      />

      <AdminDataTable
        columns={columns}
        data={rows}
        keyField={(row) => row.uid}
        page={page}
        totalPages={totalPages}
        total={totalUsers}
        pageSize={pageSize}
        pageSizeOptions={pageSizeOptions ?? [5, 10, 25, 50]}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        emptyState={
          isLoading ? (
            <p className="text-sm text-ink-500">Memuat data...</p>
          ) : (
            <DataEmptyState
              title={config.emptyTitle}
              description={config.emptyDescription}
              action={
                search ? (
                  <button
                    type="button"
                    className="text-sm font-semibold text-primary hover:underline"
                    onClick={() => {
                      clearSearchTimer()
                      setSearch('')
                      onSearch('')
                      onPageChange(1)
                    }}
                  >
                    Reset pencarian
                  </button>
                ) : undefined
              }
            />
          )
        }
      />

      <UserManageRoleDialog
        open={Boolean(roleTarget)}
        onOpenChange={(open) => {
          if (!open) setRoleTarget(null)
        }}
        user={roleTarget}
        roleTargets={config.roleTargets}
        onConfirm={onUpdateRole}
        isSubmitting={isMutating}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Hapus user?"
        description={
          deleteTarget
            ? `Akun "${deleteTarget.name}" akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
            : undefined
        }
        confirmLabel="Hapus"
        cancelLabel="Batal"
        variant="destructive"
        onConfirm={() => {
          void handleDelete()
        }}
      />
    </div>
  )
}
