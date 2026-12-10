import { useState, useEffect, useRef, type FormEvent, type KeyboardEvent, type ClipboardEvent } from 'react'
import { Loader2, Mail, RefreshCw, ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { AuthFormPanel } from '@/components/auth/AuthFormPanel'
import { AuthPageHeader } from '@/components/auth/AuthPageHeader'
import { authSubmitButtonClassName } from '@/components/auth/constants'
import { GlobalInput } from '@/components/shared/Input'
import { Button } from '@/components/ui/button'
import { RequiredMark } from '@/components/ui/label'
import AuthLayout from '@/components/layouts/AuthLayouts'
import {
  getOtpRetryAfter,
  OTP_RESEND_COOLDOWN_SECONDS,
  parseResendCooldownSeconds,
} from '@/lib/auth/otp-cooldown'
import { ROUTES } from '@/lib/routes'
import { resolveSafeRedirectPath } from '@/lib/security/safe-redirect'
import { emailSchema } from '@/lib/validator/common'
import { resendOtp } from '@/services/auth'
import { getApiErrorMessage, resolveAppErrorSource } from '@/services/api-error'
import { useAuth } from '@/providers/auth-provider'

export default function VerifyOtpPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { verifyOtp } = useAuth()

  // Ambil email dari location.state atau query parameter ?email=...
  const searchParams = new URLSearchParams(location.search)
  const initialEmail = (
    (location.state?.email as string) || searchParams.get('email') || ''
  )
    .trim()
    .toLowerCase()
  const initialOtpSent = location.state?.otpSent !== false
  const initialRetryAfter = Number(location.state?.retryAfter) || 0

  const [savedEmail, setSavedEmail] = useState(initialEmail)
  const [email, setEmail] = useState(initialEmail)
  const [isEditingEmail, setIsEditingEmail] = useState(!initialEmail)
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', ''])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [isSavingEmail, setIsSavingEmail] = useState(false)
  const [countdown, setCountdown] = useState(() => {
    if (initialRetryAfter > 0) return initialRetryAfter
    return initialOtpSent ? OTP_RESEND_COOLDOWN_SECONDS : 0
  })
  const [resendAvailableAt, setResendAvailableAt] = useState(() => {
    const seconds = initialRetryAfter > 0 ? initialRetryAfter : initialOtpSent ? OTP_RESEND_COOLDOWN_SECONDS : 0
    return seconds > 0 ? Date.now() + seconds * 1000 : 0
  })

  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  // Countdown berbasis deadline supaya tidak melar karena interval melambat.
  useEffect(() => {
    if (resendAvailableAt <= 0) {
      setCountdown(0)
      return
    }

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((resendAvailableAt - Date.now()) / 1000))
      setCountdown(remaining)
      if (remaining === 0) setResendAvailableAt(0)
    }

    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [resendAvailableAt])

  const startResendCooldown = (seconds: number) => {
    setResendAvailableAt(Date.now() + seconds * 1000)
  }

  // Auto-focus pada kotak pertama saat dimuat
  useEffect(() => {
    if (!isEditingEmail) {
      inputRefs.current[0]?.focus()
    }
  }, [isEditingEmail])

  const otpCode = digits.join('')
  const isComplete = otpCode.length === 6 && digits.every((d) => d !== '')

  const handleDigitChange = (index: number, value: string) => {
    // Hanya izinkan angka
    const char = value.replace(/\D/g, '').slice(-1)
    const nextDigits = [...digits]
    nextDigits[index] = char
    setDigits(nextDigits)

    // Jika karakter diinput dan bukan kotak terakhir, pindah ke kotak berikutnya
    if (char && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        // Jika kotak saat ini sudah kosong, hapus kotak sebelumnya dan fokus ke sana
        const nextDigits = [...digits]
        nextDigits[index - 1] = ''
        setDigits(nextDigits)
        inputRefs.current[index - 1]?.focus()
      } else {
        const nextDigits = [...digits]
        nextDigits[index] = ''
        setDigits(nextDigits)
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return

    const nextDigits = [...digits]
    for (let i = 0; i < 6; i++) {
      nextDigits[i] = pasted[i] || ''
    }
    setDigits(nextDigits)

    const nextFocusIndex = Math.min(pasted.length, 5)
    inputRefs.current[nextFocusIndex]?.focus()
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!isComplete || isSubmitting) return

    if (!savedEmail) {
      toast.error('Masukkan alamat email kamu terlebih dahulu.')
      setIsEditingEmail(true)
      return
    }

    setIsSubmitting(true)
    try {
      const { redirectPath } = await verifyOtp({
        email: savedEmail,
        otp: otpCode,
      })
      toast.success('Akun kamu berhasil diverifikasi! Selamat belajar.')
      navigate(
        resolveSafeRedirectPath(location.state?.from, redirectPath || ROUTES.dashboard),
        { replace: true },
      )
    } catch (err) {
      const appErr = resolveAppErrorSource(err instanceof Error ? err : null)
      const errorMsg = appErr
        ? getApiErrorMessage(appErr, 'Verifikasi OTP gagal. Silakan coba lagi.')
        : 'Verifikasi OTP gagal.'
      toast.error(errorMsg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const showResendError = (err: unknown, fallback: string) => {
    const appErr = resolveAppErrorSource(err instanceof Error ? err : null)
    const errorMsg = appErr ? getApiErrorMessage(appErr, fallback) : fallback
    toast.error(errorMsg)

    const retryAfter = getOtpRetryAfter(err) ?? parseResendCooldownSeconds(errorMsg)
    if (retryAfter) startResendCooldown(retryAfter)
  }

  const handleEmailSave = async () => {
    if (isSavingEmail || isResending) return

    const parsedEmail = emailSchema.safeParse(email)
    if (!parsedEmail.success) {
      toast.error(parsedEmail.error.issues[0]?.message ?? 'Format email tidak valid.')
      return
    }

    const nextEmail = parsedEmail.data
    if (nextEmail === savedEmail) {
      setEmail(savedEmail)
      setIsEditingEmail(false)
      return
    }

    setIsSavingEmail(true)
    try {
      await resendOtp({ email: nextEmail })
      setSavedEmail(nextEmail)
      setEmail(nextEmail)
      setIsEditingEmail(false)
      setDigits(['', '', '', '', '', ''])
      startResendCooldown(OTP_RESEND_COOLDOWN_SECONDS)
      inputRefs.current[0]?.focus()
      toast.success('Kode OTP baru telah dikirim ke email kamu.')
    } catch (err) {
      showResendError(err, 'Gagal mengirim kode OTP ke email baru.')
    } finally {
      setIsSavingEmail(false)
    }
  }

  const handleResend = async () => {
    if (countdown > 0 || isResending || isSavingEmail) return
    if (!savedEmail) {
      toast.error('Masukkan alamat email kamu terlebih dahulu.')
      setIsEditingEmail(true)
      return
    }

    setIsResending(true)
    try {
      await resendOtp({ email: savedEmail })
      toast.success('Kode OTP baru telah dikirim ke email kamu.')
      startResendCooldown(OTP_RESEND_COOLDOWN_SECONDS)
      setDigits(['', '', '', '', '', ''])
      inputRefs.current[0]?.focus()
    } catch (err) {
      showResendError(err, 'Gagal mengirim ulang kode OTP.')
    } finally {
      setIsResending(false)
    }
  }

  return (
    <AuthLayout
      heading="Verifikasi Akun Kamu"
      subheading="Masukkan kode OTP 6 digit yang dikirimkan ke email untuk mengaktifkan akun DKelas."
    >
      <AuthFormPanel>
        <AuthPageHeader
          title="Verifikasi OTP"
          description="Masukkan 6-digit kode OTP untuk memastikan kepemilikan email."
          backHref="/auth/login"
          backLabel="Kembali ke masuk"
        />

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Tampilan / Edit Email */}
          <div className="rounded-xl border border-line-light bg-paper-paper p-3.5">
            {isEditingEmail ? (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-ink-600">
                  Alamat Email
                  <RequiredMark />
                </label>
                <div className="flex items-center gap-2">
                  <GlobalInput
                    type="email"
                    value={email}
                    placeholder="nama@email.com"
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void handleEmailSave()
                      }
                    }}
                    variant="auth"
                    className="flex-1 text-sm"
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleEmailSave()}
                    disabled={isSavingEmail || isResending || !email.trim()}
                    className="border-line-medium text-xs font-semibold"
                  >
                    {isSavingEmail ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                        Mengirim...
                      </>
                    ) : (
                      'Simpan & kirim kode'
                    )}
                  </Button>
                </div>
                <p className="text-xs leading-relaxed text-ink-500">
                  Mengganti email akan mengirim kode OTP baru ke alamat tersebut.
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                    <Mail className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-ink-500">Kode dikirim ke</p>
                    <p className="truncate text-sm font-semibold text-ink-900">{savedEmail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(savedEmail)
                    setIsEditingEmail(true)
                  }}
                  className="shrink-0 text-xs font-semibold text-primary hover:underline"
                >
                  Ubah
                </button>
              </div>
            )}
          </div>

          {/* Input 6 Kotak Digit OTP */}
          <div className="space-y-3">
            <label className="block text-center text-xs font-bold uppercase tracking-wider text-ink-500">
              Kode OTP 6 Digit
              <RequiredMark />
            </label>
            <div className="flex items-center justify-center gap-2 sm:gap-3" onPaste={handlePaste}>
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputRefs.current[index] = el
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]*"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  disabled={isSubmitting}
                  className="h-14 w-11 sm:h-16 sm:w-13 rounded-xl border-2 border-ink-900/15 bg-paper-white text-center font-mono text-2xl font-extrabold text-ink-900 shadow-none transition-all hover:border-ink-900/30 focus:border-brand-blue focus:shadow-none focus:outline-none disabled:opacity-50"
                  aria-label={`Digit ke ${index + 1}`}
                />
              ))}
            </div>
          </div>

          {/* Action Button */}
          <Button
            type="submit"
            variant="neobrutalism"
            className={authSubmitButtonClassName}
            disabled={!isComplete || isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Memverifikasi...
              </>
            ) : (
              'Verifikasi & Masuk'
            )}
          </Button>

          {/* Resend Cooldown Section */}
          <div
            className="flex flex-col items-center justify-center gap-1.5 text-center text-xs text-ink-500"
            aria-live="polite"
          >
            {countdown > 0 ? (
              <p>
                Tidak menerima kode? Kirim ulang dalam{' '}
                <span className="font-bold text-brand-ink">{countdown}s</span>
              </p>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={isResending || isSavingEmail}
                className="inline-flex items-center gap-1.5 font-bold text-primary hover:underline disabled:opacity-50"
              >
                {isResending ? (
                  <>
                    <RefreshCw className="size-3.5 animate-spin" />
                    Mengirim ulang...
                  </>
                ) : (
                  <>
                    <RefreshCw className="size-3.5" />
                    Kirim ulang kode OTP
                  </>
                )}
              </button>
            )}
          </div>

          <div className="border-t border-line-light pt-4 text-center">
            <Link
              to={ROUTES.login}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-ink-900 transition-colors"
            >
              <ArrowLeft className="size-3.5" />
              Kembali ke halaman masuk
            </Link>
          </div>
        </form>
      </AuthFormPanel>
    </AuthLayout>
  )
}
