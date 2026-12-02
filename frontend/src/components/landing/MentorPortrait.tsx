import { useEffect, useState } from 'react'

import { getInitials, isUsableAvatarSrc } from '@/lib/user/initials'
import { cn } from '@/lib/utils'

type MentorPortraitProps = {
  name: string
  photo?: string | null
  className?: string
  initialsClassName?: string
}

/** Foto mentor dengan fallback inisial nama, bukan logo default. */
export function MentorPortrait({
  name,
  photo,
  className,
  initialsClassName,
}: MentorPortraitProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [photo])

  const showPhoto = isUsableAvatarSrc(photo) && !failed

  return (
    <div className={cn('flex h-full w-full items-center justify-center', className)}>
      {showPhoto ? (
        <img
          src={photo!}
          alt={name}
          loading="lazy"
          className="h-full w-full object-cover object-[center_25%]"
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          aria-hidden
          className={cn(
            'select-none font-display text-4xl font-bold uppercase tracking-wide text-ink-900/70 sm:text-5xl',
            initialsClassName,
          )}
        >
          {getInitials(name)}
        </span>
      )}
    </div>
  )
}
