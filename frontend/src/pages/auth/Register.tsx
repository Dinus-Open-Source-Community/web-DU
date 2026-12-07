import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { AuthDivider } from '@/components/auth/AuthDivider'
import { AuthFormPanel } from '@/components/auth/AuthFormPanel'
import { AuthPageHeader } from '@/components/auth/AuthPageHeader'
import { AuthPasswordToggleButton } from '@/components/auth/AuthPasswordToggleButton'
import { PasswordStrengthIndicator } from '@/components/auth/PasswordStrength'
import { authSubmitButtonClassName } from '@/components/auth/constants'
import { GlobalInput } from '@/components/shared/Input'
import OauthButton from '@/components/shared/OauthButton'
import { Button } from '@/components/ui/button'
import AuthLayout from '@/components/layouts/AuthLayouts'
import { useAuthProviders } from '@/hooks/use-user'
import { Message, resolveActionError } from '@/lib/Message'
import { EvaluatePassword } from '@/lib/func/func'
import { ROUTES } from '@/lib/routes'
import { resolveSafeRedirectPath } from '@/lib/security/safe-redirect'
import { parseRegisterFormValues } from '@/lib/validator/auth'
import { useAuth } from '@/providers/auth-provider'

export default function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signUp, startGoogleOAuth, startDoscomSSO } = useAuth()
  const authProviders = useAuthProviders()
  const hasOAuth = authProviders.data?.google === true || authProviders.data?.doscom === true
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const passwordMismatch =
    confirmPassword.length > 0 && password !== confirmPassword
  const passwordStrongEnough = EvaluatePassword(password).metCount >= 5

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (passwordMismatch || !passwordStrongEnough || isSubmitting) return

    setIsSubmitting(true)
    try {
      const payload = parseRegisterFormValues(
        { name, email, password, confirmPassword },
        Message.common.validationFailed,
      )
      const result = await signUp(payload)
      const otpSent = result.otp_sent !== false
      const retryAfter = result.retry_after ?? 0

      if (otpSent) {
        toast.success('Pendaftaran berhasil! Silakan periksa email kamu untuk kode OTP verifikasi.')
      } else if (retryAfter > 0) {
        toast.error(
          `Kode OTP sebelumnya masih berlaku. Tunggu ${retryAfter} detik untuk meminta kode baru.`,
        )
      } else {
        toast.error(
          'Akun berhasil dibuat, tetapi kode OTP gagal dikirim. Silakan kirim ulang kode dari halaman verifikasi.',
        )
      }

      navigate(ROUTES.verifyOtp, {
        state: {
          email: payload.email,
          from: location.state?.from,
          otpSent,
          retryAfter,
        },
      })
    } catch (err) {
      toast.error(
        resolveActionError(
          err instanceof Error ? err : null,
          Message.auth.registerFailed,
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      heading="Buat akun baru"
      subheading="Daftar sekarang dan mulai perjalanan belajar Anda dengan DKelas."
    >
      <AuthFormPanel>
        <AuthPageHeader title="Daftar" displayTitle />

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <GlobalInput
              label="Nama lengkap"
              placeholder="Nama lengkap"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isSubmitting}
              required
              variant="auth"
            />
            <GlobalInput
              label="Email"
              placeholder="nama@email.com"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
              required
              variant="auth"
            />
          </div>

          <div className="space-y-3">
            <GlobalInput
              label="Password"
              placeholder="Buat password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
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
            <PasswordStrengthIndicator password={password} />
          </div>

          <div>
            <GlobalInput
              label="Konfirmasi password"
              placeholder="Ulangi password"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isSubmitting}
              required
              variant="auth"
              className="pr-12"
              rightIcon={
                <AuthPasswordToggleButton
                  visible={showConfirm}
                  disabled={isSubmitting}
                  onClick={() => setShowConfirm((prev) => !prev)}
                />
              }
            />
            {passwordMismatch ? (
              <p className="mt-2 text-xs font-medium text-destructive">
                Password tidak cocok
              </p>
            ) : null}
          </div>

          <p className="text-sm text-muted-foreground">
            Sudah punya akun?{' '}
            <Link
              to="/auth/login"
              state={location.state}
              className="font-semibold text-primary hover:underline"
            >
              Masuk
            </Link>
          </p>

          <Button
            type="submit"
            variant="neobrutalism"
            className={authSubmitButtonClassName}
            disabled={passwordMismatch || !passwordStrongEnough || isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Memproses...
              </>
            ) : (
              'Buat akun'
            )}
          </Button>

          {hasOAuth ? (
            <>
              <AuthDivider label="Atau daftar dengan" />

              <OauthButton
                isSubmitting={isSubmitting}
                providers={authProviders.data}
                onGoogleSignIn={() => {
                  const from = resolveSafeRedirectPath(location.state?.from, '')
                  if (from) sessionStorage.setItem('auth-redirect-path', from)
                  startGoogleOAuth()
                }}
                onDoscomSignIn={() => {
                  const from = resolveSafeRedirectPath(location.state?.from, '')
                  if (from) sessionStorage.setItem('auth-redirect-path', from)
                  startDoscomSSO()
                }}
              />
            </>
          ) : null}
        </form>
      </AuthFormPanel>
    </AuthLayout>
  )
}
