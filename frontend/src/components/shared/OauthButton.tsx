import { authOAuthButtonClassName } from '@/components/auth/constants'
import type { IAuthProviders } from '@/lib/types/auth'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { GoogleIcon } from './icon'

type OauthButtonProps = {
  isSubmitting: boolean
  providers?: IAuthProviders
  onGoogleSignIn: () => void
  onDoscomSignIn: () => void
}

const OauthButton = ({
  isSubmitting,
  providers,
  onGoogleSignIn,
  onDoscomSignIn,
}: OauthButtonProps) => {
  const showGoogle = providers?.google === true
  const showDoscom = providers?.doscom === true

  if (!showGoogle && !showDoscom) return null

  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-3',
        showGoogle && showDoscom && 'sm:grid-cols-2',
      )}
    >
      {showGoogle ? (
        <Button
          type="button"
          variant="neobrutalism"
          className={authOAuthButtonClassName}
          disabled={isSubmitting}
          onClick={onGoogleSignIn}
        >
          <GoogleIcon className="size-5" aria-hidden />
          Google
        </Button>
      ) : null}
      {showDoscom ? (
        <Button
          type="button"
          variant="neobrutalism"
          className={authOAuthButtonClassName}
          disabled={isSubmitting}
          onClick={onDoscomSignIn}
        >
          <img src="/Logo.svg" alt="" className="size-5 object-contain" />
          Doscom
        </Button>
      ) : null}
    </div>
  )
}

export default OauthButton
