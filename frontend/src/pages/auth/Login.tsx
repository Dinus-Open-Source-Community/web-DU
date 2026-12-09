import { useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { AuthDivider } from '@/components/auth/AuthDivider'
import { AuthFormPanel } from '@/components/auth/AuthFormPanel'
import { AuthPageHeader } from '@/components/auth/AuthPageHeader'
import { AuthPasswordToggleButton } from '@/components/auth/AuthPasswordToggleButton'
import { authSubmitButtonClassName } from '@/components/auth/constants'
import { GlobalInput } from '@/components/shared/Input'
import OauthButton from '@/components/shared/OauthButton'
import { Button } from '@/components/ui/button'
import { RequiredMark } from '@/components/ui/label'
import AuthLayout from '@/components/layouts/AuthLayouts'
import { useAuthProviders } from '@/hooks/use-user'
import { Message } from '@/lib/Message'
import { ROUTES } from '@/lib/routes'
import { resolveSafeRedirectPath } from '@/lib/security/safe-redirect'
import type { IResponse } from '@/lib/types/api'
import { parseLoginPayload } from '@/lib/validator/auth'
import { useAuth } from '@/providers/auth-provider'
import { getApiErrorMessage, resolveAppErrorSource } from '@/services/api-error'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn, startGoogleOAuth, startDoscomSSO } = useAuth()
  const authProviders = useAuthProviders()
  const hasOAuth = authProviders.data?.google === true || authProviders.data?.doscom === true
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const startOAuth = (start: () => void) => {
    const from = resolveSafeRedirectPath(location.state?.from, '')
    if (from) sessionStorage.setItem('auth-redirect-path', from)
    start()
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSubmitting) return

    setIsSubmitting(true)
    try {
      const payload = parseLoginPayload(
        { email, password },
        Message.common.validationFailed,
      )
      const { redirectPath } = await signIn(payload)
      navigate(resolveSafeRedirectPath(location.state?.from, redirectPath), {
        replace: true,
      })
      toast.success(Message.auth.loginSuccess)
    } catch (err) {
      const appErr = resolveAppErrorSource(err instanceof Error ? err : null)
      const errorMsg = appErr
        ? getApiErrorMessage(appErr, Message.auth.loginFailed, {
            statusMessages: { 401: Message.auth.loginFailed },
          })
        : Message.auth.loginFailed

      if (
        errorMsg.toLowerCase().includes('verifikasi') ||
        (isAxiosError(appErr) && appErr.response?.status === 403)
      ) {
        let otpSent = true
        let retryAfter = 0

        if (isAxiosError(appErr)) {
          const data = (
            appErr.response?.data as
              | IResponse<{ otp_sent?: boolean; retry_after?: number }>
              | undefined
          )?.data
          otpSent = data?.otp_sent !== false
          retryAfter = typeof data?.retry_after === 'number' ? data.retry_after : 0
        }

        toast.error(errorMsg)
        navigate(ROUTES.verifyOtp, {
          state: {
            email,
            from: location.state?.from,
            authChoice: location.state?.authChoice,
            otpSent,
            retryAfter,
          },
        })
        return
      }

      toast.error(errorMsg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      heading="Selamat datang kembali"
      subheading="Masuk ke akunmu dan lanjutkan perjalanan belajar bersama DKelas."
    >
      <AuthFormPanel>
        <AuthPageHeader title="Masuk" displayTitle />

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-4">
            <GlobalInput
              label="Alamat email"
              placeholder="nama@contoh.com"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              required
              variant="auth"
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="login-password"
                  className="text-sm font-medium text-foreground"
                >
                  Password
                  <RequiredMark />
                </label>
                <Link
                  to="/auth/forgot-password"
                  className="text-xs font-semibold text-primary transition-colors hover:text-primary/80"
                >
                  Lupa password?
                </Link>
              </div>
              <GlobalInput
                id="login-password"
                placeholder="Masukkan password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting}
                required
                variant="auth"
              className="pr-12"
                rightIcon={
                  <AuthPasswordToggleButton
                    visible={showPassword}
                    disabled={isSubmitting}
                    onClick={() => setShowPassword((prev) => !prev)}
                  />
                }
              />
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            Belum punya akun?{' '}
          <Link
            to="/auth/register"
            state={location.state}
            className="font-semibold text-primary hover:underline"
          >
            Daftar sekarang
          </Link>
          </p>

          <Button
            type="submit"
            variant="neobrutalism"
            className={authSubmitButtonClassName}
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Memproses...
              </>
            ) : (
              'Masuk ke akun'
            )}
          </Button>

          {hasOAuth ? (
            <>
              <AuthDivider label="Atau masuk dengan" />

              <OauthButton
                isSubmitting={isSubmitting}
                providers={authProviders.data}
                onGoogleSignIn={() => startOAuth(startGoogleOAuth)}
                onDoscomSignIn={() => startOAuth(startDoscomSSO)}
              />
            </>
          ) : null}
        </form>
      </AuthFormPanel>
    </AuthLayout>
  )
}
