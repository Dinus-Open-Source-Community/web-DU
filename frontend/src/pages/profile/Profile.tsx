import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { AdminPageShell } from '@/components/admin/AdminPageShell'
import { ProfileSectionSkeleton } from '@/components/profile/ProfileSkeleton'
import ProfileSection from '@/components/profile/Section'
import { AppNavbarProvider } from '@/components/shared/Sidebar'
import { appShellPageBgClassName } from '@/lib/design/app-shell-tokens'
import { appPageContentClassName } from '@/lib/layout/page-layout'
import { Message } from '@/lib/Message'
import { cn } from '@/lib/utils'
import { useProfileSectionView } from '@/hooks/profile/use-profile-section-view'
import { authKeys } from '@/hooks/query-keys'
import { useSidebarUser } from '@/hooks/use-sidebar-user'
import { useConfirmEmailChange } from '@/hooks/use-user'
import { useAuth } from '@/providers/auth-provider'
import type { IAuthSessionUser } from '@/lib/types/auth'

const fallbackUser: IAuthSessionUser = {
  uid: 'profile-preview',
  name: 'Student',
  email: 'student@doscom.id',
  role: 'student',
}

export default function ProfilePage() {
  const { isLoading, refreshProfile, signInWithToken, user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const { mutateAsync: confirmEmailChange } = useConfirmEmailChange()
  const processedTokenRef = useRef<string | null>(null)
  const processedBindRef = useRef<string | null>(null)
  const processedGoogleBindRef = useRef<string | null>(null)

  const profileUser = user ?? fallbackUser
  const sidebarUser = useSidebarUser(profileUser.role)

  useEffect(() => {
    const token = searchParams.get('confirm_email_token')?.trim()
    if (!token || processedTokenRef.current === token) return
    processedTokenRef.current = token

    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('confirm_email_token')
    setSearchParams(nextParams, { replace: true })

    void confirmEmailChange({ token })
      .then(async (result) => {
        if (result?.token) {
          await signInWithToken(result.token, result.expires_at)
        }
        await refreshProfile()
      })
      .catch(() => {
        // Error toast already handled by useConfirmEmailChange
      })
  }, [confirmEmailChange, refreshProfile, searchParams, setSearchParams, signInWithToken])

  useEffect(() => {
    const bind = searchParams.get('bind')?.trim()
    if (!bind || processedBindRef.current === bind) return
    processedBindRef.current = bind

    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('bind')
    nextParams.delete('reason')
    setSearchParams(nextParams, { replace: true })

    // Callback bind datang dari server; status di kartu Settings harus segar.
    void queryClient.invalidateQueries({ queryKey: authKeys.doscomBindStatus })

    if (bind === 'success') {
      toast.success(Message.profile.doscomBindSuccess)
      return
    }
    toast.error(Message.profile.doscomBindCallbackFailed)
  }, [queryClient, searchParams, setSearchParams])

  useEffect(() => {
    const bindGoogle = searchParams.get('bind_google')?.trim()
    if (!bindGoogle || processedGoogleBindRef.current === bindGoogle) return
    processedGoogleBindRef.current = bindGoogle

    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('bind_google')
    setSearchParams(nextParams, { replace: true })

    void queryClient.invalidateQueries({ queryKey: authKeys.googleBindStatus })

    if (bindGoogle === 'success') {
      toast.success(Message.profile.googleBindSuccess)
      return
    }
    toast.error(Message.profile.googleBindCallbackFailed)
  }, [queryClient, searchParams, setSearchParams])

  const handleValidationError = useCallback((message: string) => {
    toast.error(message)
  }, [])

  const view = useProfileSectionView({
    user: profileUser,
    onAvatarUpdated: refreshProfile,
    onValidationError: handleValidationError,
  })

  return (
    <AppNavbarProvider
      role={profileUser.role}
      user={sidebarUser}
      navbarBack="history"
      showSearch={false}
      contentClassName={cn(
        appPageContentClassName,
        appShellPageBgClassName,
        'relative',
      )}
    >
      <AdminPageShell className="gap-0">
        {isLoading ? <ProfileSectionSkeleton /> : <ProfileSection view={view} />}
      </AdminPageShell>
    </AppNavbarProvider>
  )
}
