import { useState, type FormEvent } from 'react'
import { MailCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { AuthFormPanel } from '@/components/auth/AuthFormPanel'
import { AuthPageHeader } from '@/components/auth/AuthPageHeader'
import { authSubmitButtonClassName } from '@/components/auth/constants'
import { GlobalInput } from '@/components/shared/Input'
import { Button } from '@/components/ui/button'
import AuthLayout from '@/components/layouts/AuthLayouts'
import { Message, resolveActionError } from '@/lib/Message'
import { parseForgotPasswordForm } from '@/lib/validator/auth'
import { requestPasswordReset } from '@/services/auth'

export function ForgotPasswordPages() {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSubmitting) return

    setIsSubmitting(true)
    try {
      const payload = parseForgotPasswordForm({ email })
      await requestPasswordReset(payload)
      setSentTo(payload.email)
      toast.success(Message.auth.resetPasswordEmailSent)
    } catch (err) {
      toast.error(
        resolveActionError(
          err instanceof Error ? err : null,
          Message.auth.resetPasswordSentFailed,
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (sentTo) {
    return (
      <AuthLayout
        heading="Cek email kamu"
        subheading="Tautan atur ulang kata sandi sudah kami kirim."
      >
        <AuthFormPanel>
          <div className="flex flex-col items-center gap-6 py-2 text-center">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-emerald-50">
              <MailCheck className="size-8 text-emerald-600" aria-hidden />
            </div>
            <AuthPageHeader
              title="Tautan sudah dikirim"
              description={`Kami mengirim tautan atur ulang kata sandi ke ${sentTo}. Tautan berlaku 30 menit.`}
            />
            <div className="flex w-full flex-col items-center gap-4">
              <Button asChild variant="neobrutalism" className={authSubmitButtonClassName}>
                <Link to="/auth/login">Kembali ke login</Link>
              </Button>
              <button
                type="button"
                onClick={() => setSentTo(null)}
                className="text-sm font-semibold text-primary underline underline-offset-4"
              >
                Kirim ulang tautan
              </button>
            </div>
          </div>
        </AuthFormPanel>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      heading="Lupa password?"
      subheading="Jangan khawatir. Kami akan mengirimkan tautan reset password ke email kamu."
    >
      <AuthFormPanel>
        <AuthPageHeader
          title="Atur ulang password"
          description="Masukkan email yang terdaftar. Kami akan mengirim tautan untuk membuat password baru."
          backHref="/auth/login"
          backLabel="Kembali ke login"
        />

        <form onSubmit={handleSubmit} className="space-y-5">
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

          <Button
            type="submit"
            variant="neobrutalism"
            className={authSubmitButtonClassName}
            disabled={!email.trim() || isSubmitting}
            aria-busy={isSubmitting}
          >
            Kirim link reset
          </Button>
        </form>
      </AuthFormPanel>
    </AuthLayout>
  )
}
