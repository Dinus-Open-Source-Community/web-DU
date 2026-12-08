import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import type { AssignableUserRole, ManagedUserListParams } from '@/lib/user-manage/types'
import { useManagedUsers } from './use-managed-users'
import {
  useBatchUpdateManagedUserRole,
  useDeleteManagedUser,
  useUpdateManagedUserRole,
} from './use-user-manage-mutations'

type UseAdminUserPageOptions = {
  role?: ManagedUserListParams['role']
}

export function useAdminUserPage({ role }: UseAdminUserPageOptions = {}) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(() => searchParams.get('search')?.trim() ?? '')
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)

  const query = useManagedUsers({
    page,
    per_page: pageSize,
    role,
    search: search || undefined,
    sort: 'created_at',
    order: 'desc',
  })

  useEffect(() => {
    if (!query.isLoading && !hasLoadedOnce) setHasLoadedOnce(true)
  }, [hasLoadedOnce, query.isLoading])

  const updateRoleMutation = useUpdateManagedUserRole()
  const batchUpdateRoleMutation = useBatchUpdateManagedUserRole()
  const deleteUserMutation = useDeleteManagedUser()

  const handleSearch = useCallback((value: string) => {
    const next = value.trim()
    setSearch(next)
    setPage(1)
    // Simpan di URL supaya hasil pencarian bisa dibagikan lewat link.
    setSearchParams((current) => {
      const params = new URLSearchParams(current)
      if (next) params.set('search', next)
      else params.delete('search')
      return params
    }, { replace: true })
  }, [setSearchParams])

  const handleUpdateRole = useCallback(
    async (uid: string, nextRole: AssignableUserRole) => {
      await updateRoleMutation.mutateAsync({ uid, payload: { role: nextRole } })
    },
    [updateRoleMutation],
  )

  const handleBatchUpdateRole = useCallback(
    async (uids: string[], nextRole: AssignableUserRole) => {
      await batchUpdateRoleMutation.mutateAsync({ user_uids: uids, role: nextRole })
    },
    [batchUpdateRoleMutation],
  )

  const handleDeleteUser = useCallback(
    async (uid: string) => {
      await deleteUserMutation.mutateAsync(uid)

      const currentPageCount = query.data?.users.length ?? 0
      if (currentPageCount === 1 && page > 1) {
        setPage((current) => current - 1)
      }
    },
    [deleteUserMutation, page, query.data?.users.length],
  )

  return {
    users: query.data?.users ?? [],
    meta: query.data?.meta,
    search,
    isLoading: query.isLoading,
    // Skeleton hanya untuk load pertama. Saat mencari, panel tetap tampil
    // supaya input search tidak hilang.
    isInitialLoading: query.isLoading && !hasLoadedOnce,
    isError: query.isError,
    page,
    totalPages: query.data?.meta.total_pages ?? 1,
    pageSize,
    setPageSize: (newSize: number) => {
      setPageSize(newSize)
      setPage(1)
    },
    setPage,
    onSearch: handleSearch,
    onUpdateRole: handleUpdateRole,
    onBatchUpdateRole: handleBatchUpdateRole,
    onDeleteUser: handleDeleteUser,
    isMutating:
      updateRoleMutation.isPending ||
      batchUpdateRoleMutation.isPending ||
      deleteUserMutation.isPending,
  }
}
