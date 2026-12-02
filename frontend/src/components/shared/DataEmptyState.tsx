import type { ReactNode } from 'react'

import {
  PlayfulEmptyIllustration,
  type PlayfulEmptyVariant,
} from '@/components/playful/PublicLottieIllustration'
import { cn } from '@/lib/utils'

type DataEmptyStateProps = {
  title: string
  description?: string
  action?: ReactNode
  variant?: PlayfulEmptyVariant
  className?: string
}

/** Empty state standar untuk container/tabel data di dashboard semua role. */
export function DataEmptyState({
  title,
  description,
  action,
  variant = 'nothing',
  className,
}: DataEmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 py-10 text-center',
        className,
      )}
    >
      <PlayfulEmptyIllustration
        variant={variant}
        maxWidthClassName="max-w-[9rem] sm:max-w-[11rem]"
        className="mb-1"
      />
      <h3 className="text-xl font-bold text-ink-900">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-sm text-sm font-medium leading-relaxed text-ink-500">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
