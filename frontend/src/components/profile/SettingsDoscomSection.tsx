import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { useAuthProviders, useDoscomBindStatus, useGoogleBindStatus } from '@/hooks/use-user'
import { Message, resolveApiActionError } from '@/lib/Message'
import { settingsLayout } from '@/lib/profile/settings-layout'
import { cn } from '@/lib/utils'
import { startDoscomAccountBind, startGoogleAccountBind } from '@/services/auth'

type BindRowProps = {
  name: string
  description: string
  isBound: boolean
  isLoading: boolean
  isError: boolean
  isPending: boolean
  actionLabel: string
  onBind: () => void
  buttonTestId: string
}

/** Satu baris akun terhubung, mengikuti pola PersonalRow di Settings. */
function BindRow({
  name,
  description,
  isBound,
  isLoading,
  isError,
  isPending,
  actionLabel,
  onBind,
  buttonTestId,
}: BindRowProps) {
  const statusLabel = isLoading
    ? 'Memeriksa status…'
    : isBound
      ? 'Terhubung'
      : isError
        ? 'Status tidak dapat diperiksa'
        : 'Belum terhubung'

  return (
    <div className={settingsLayout.personalRow}>
      <div className={settingsLayout.personalRowCopy}>
        <p className={settingsLayout.personalRowLabel}>{name}</p>
        <p className={settingsLayout.personalRowHint}>{description}</p>
        <p className={cn(settingsLayout.meta, 'mt-1 text-xs')}>{statusLabel}</p>
      </div>

      <div className={settingsLayout.personalRowControl}>
        <div className="flex sm:justify-end">
          <Button
            type="button"
            onClick={onBind}
            disabled={isBound || isPending || isLoading}
            className={cn(settingsLayout.primaryButton, 'w-full sm:w-auto')}
            data-testid={buttonTestId}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {isPending ? 'Menghubungkan…' : isBound ? 'Sudah terhubung' : actionLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Section Settings untuk mengelola koneksi akun Google dan DOSCOM. */
export function SettingsDoscomSection() {
  const providers = useAuthProviders()
  const showGoogle = providers.data?.google === true
  const showDoscom = providers.data?.doscom === true
  const googleStatus = useGoogleBindStatus(showGoogle)
  const doscomStatus = useDoscomBindStatus(showDoscom)

  const [googlePending, setGooglePending] = useState(false)
  const [doscomPending, setDoscomPending] = useState(false)
  const [googleJustBound, setGoogleJustBound] = useState(false)
  const [doscomJustBound, setDoscomJustBound] = useState(false)

  const isGoogleBound = googleJustBound || googleStatus.data?.bound === true
  const isDoscomBound = doscomJustBound || doscomStatus.data?.bound === true

  const handleGoogleBind = async () => {
    if (googlePending || isGoogleBound) return

    setGooglePending(true)
    try {
      const result = await startGoogleAccountBind()
      if (result.bound) {
        setGoogleJustBound(true)
        toast.success(Message.profile.googleAlreadyBound)
        return
      }
      if (!result.url) {
        throw new Error('URL verifikasi Google tidak tersedia')
      }
      window.location.assign(result.url)
    } catch (error) {
      const source =
        error instanceof Error ? error : new Error(Message.profile.googleBindFailed)
      toast.error(resolveApiActionError(source, Message.profile.googleBindFailed))
    } finally {
      setGooglePending(false)
    }
  }

  const handleDoscomBind = async () => {
    if (doscomPending || isDoscomBound) return

    setDoscomPending(true)
    try {
      const result = await startDoscomAccountBind()
      if (result.bound) {
        setDoscomJustBound(true)
        toast.success(Message.profile.doscomAlreadyBound)
        return
      }
      if (!result.url) {
        throw new Error('URL verifikasi DOSCOM tidak tersedia')
      }
      window.location.assign(result.url)
    } catch (error) {
      const source =
        error instanceof Error ? error : new Error(Message.profile.doscomBindFailed)
      toast.error(resolveApiActionError(source, Message.profile.doscomBindFailed))
    } finally {
      setDoscomPending(false)
    }
  }

  if (!showGoogle && !showDoscom) return null

  const sectionDescription =
    showGoogle && showDoscom
      ? 'Hubungkan akun Google dan DOSCOM supaya satu akun bisa dipakai di seluruh layanan.'
      : showGoogle
        ? 'Hubungkan akun Google supaya satu akun bisa dipakai di seluruh layanan.'
        : 'Hubungkan akun DOSCOM supaya satu akun bisa dipakai di seluruh layanan.'

  return (
    <div className={settingsLayout.cardLg} data-testid="settings-doscom-section">
      <div className={settingsLayout.cardHeader}>
        <h2 className={settingsLayout.sectionTitle}>Akun terhubung</h2>
        <p className={settingsLayout.sectionDescription}>{sectionDescription}</p>
      </div>

      <div className={settingsLayout.personalRows}>
        {showGoogle ? (
          <BindRow
            name="Google"
            description="Masuk lebih cepat dan samakan identitas profil dengan akun Google."
            isBound={isGoogleBound}
            isLoading={googleStatus.isLoading}
            isError={googleStatus.isError}
            isPending={googlePending}
            actionLabel="Hubungkan Google"
            onBind={handleGoogleBind}
            buttonTestId="google-bind-button"
          />
        ) : null}

        {showDoscom ? (
          <BindRow
            name="DOSCOM"
            description="Pakai akun DOSCOM untuk masuk ke layanan DOSCOM lainnya."
            isBound={isDoscomBound}
            isLoading={doscomStatus.isLoading}
            isError={doscomStatus.isError}
            isPending={doscomPending}
            actionLabel="Hubungkan DOSCOM"
            onBind={handleDoscomBind}
            buttonTestId="doscom-bind-button"
          />
        ) : null}
      </div>
    </div>
  )
}
