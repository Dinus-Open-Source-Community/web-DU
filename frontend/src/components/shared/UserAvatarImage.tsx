import { useEffect, useState } from 'react'

import { useProtectedFile } from '@/hooks/files/use-protected-file'
import { normalizeAvatarDisplayUrl } from '@/lib/files/avatar-display-url'
import { getInitials, isUsableAvatarSrc } from '@/lib/user/initials'
import { cn } from '@/lib/utils'

type UserAvatarImageProps = {
  src?: string | null
  alt: string
  className?: string
  fallbackInitial?: string
  fallbackClassName?: string
  size?: number
}

function hasDisplayableSrc(src?: string | null) {
  return isUsableAvatarSrc(src)
}

export function UserAvatarImage({
  src,
  alt,
  className,
  fallbackInitial,
  fallbackClassName,
  size = 28,
}: UserAvatarImageProps) {
  const [hasError, setHasError] = useState(false)
  const normalizedSrc = normalizeAvatarDisplayUrl(src)
  const { displayUrl } = useProtectedFile(normalizedSrc)

  useEffect(() => {
    setHasError(false)
  }, [displayUrl, normalizedSrc])

  const showImage = hasDisplayableSrc(displayUrl) && !hasError

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-paper-paper text-ink-400',
        className,
      )}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        <img
          src={displayUrl!}
          alt={alt}
          width={size}
          height={size}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover object-center"
          onError={() => setHasError(true)}
        />
      ) : (
        <span className={cn('text-sm font-bold uppercase', fallbackClassName)} aria-hidden>
          {fallbackInitial || getInitials(alt)}
        </span>
      )}
    </div>
  )
}
