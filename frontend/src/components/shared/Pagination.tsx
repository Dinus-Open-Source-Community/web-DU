import { ChevronLeft, ChevronRight } from 'lucide-react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { getPaginationItems } from '@/lib/pagination'
import { cn } from '@/lib/utils'

export interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  className?: string
  /** @deprecated Semua variant memakai token app shell (ink/paper). */
  variant?: 'default' | 'admin'
  /** Jika true, pagination tetap ditampilkan meskipun totalPages <= 1 */
  alwaysShow?: boolean
  size?: 'sm' | 'default'
}

export const Pagination = ({
  currentPage,
  totalPages,
  onPageChange,
  className,
  alwaysShow = false,
  size = 'default',
}: PaginationProps) => {
  const safeTotalPages = Math.max(1, totalPages)
  if (totalPages <= 1 && !alwaysShow) return null

  const safeCurrentPage = Math.min(Math.max(1, currentPage), safeTotalPages)
  const isSm = size === 'sm'
  const isFirstPage = safeCurrentPage <= 1
  const isLastPage = safeCurrentPage >= safeTotalPages

  const prevDisabled = isFirstPage
  const nextDisabled = isLastPage

  return (
    <div className={cn('flex items-center justify-center gap-2', className)}>
      {/* Mobile: pola ringkas tanpa scroll horizontal —
          Sebelumnya · indikator halaman aktif · Berikutnya (sentuh ≥ 40px). */}
      <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:hidden">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safeCurrentPage - 1))}
          disabled={prevDisabled}
          aria-label="Halaman sebelumnya"
          className={cn(
            'flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-lg border-2 border-ink-900/10 bg-paper-white px-2.5 text-xs font-semibold text-ink-600 transition-all hover:border-ink-900/20 hover:bg-paper-paper disabled:cursor-not-allowed disabled:opacity-50',
          )}
        >
          <ChevronLeft className="size-4 shrink-0" aria-hidden />
          Sebelumnya
        </button>

        <span
          aria-current="page"
          className="flex min-h-10 shrink-0 items-center gap-1 rounded-lg border-2 border-ink-900/10 bg-paper-paper px-3 text-xs tabular-nums text-ink-500"
        >
          <span className="font-bold text-brand-blue">{safeCurrentPage}</span>
          <span className="text-ink-300">/</span>
          <span className="font-semibold text-ink-900">{safeTotalPages}</span>
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(safeTotalPages, safeCurrentPage + 1))}
          disabled={nextDisabled}
          aria-label="Halaman berikutnya"
          className={cn(
            'flex min-h-10 min-w-10 items-center justify-center gap-1 rounded-lg border-2 border-ink-900/10 bg-paper-white px-2.5 text-xs font-semibold text-ink-600 transition-all hover:border-ink-900/20 hover:bg-paper-paper disabled:cursor-not-allowed disabled:opacity-50',
          )}
        >
          Berikutnya
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        </button>
      </div>

      {/* sm+: nomor halaman (pola lama) */}
      <div className="hidden items-center justify-center gap-2 sm:flex">
        <button
          onClick={() => onPageChange(Math.max(1, safeCurrentPage - 1))}
          disabled={safeCurrentPage <= 1}
          className={cn(
            'rounded-lg border-2 border-ink-900/10 bg-paper-white text-ink-600 transition-all hover:border-ink-900/20 hover:bg-paper-paper disabled:cursor-not-allowed disabled:opacity-50',
            isSm ? 'flex size-10 items-center justify-center' : 'p-2',
          )}
          aria-label="Halaman sebelumnya">
          <ChevronLeft className={isSm ? 'size-4' : 'h-5 w-5'} />
        </button>

        <div
          className={cn(
            'flex w-max max-w-full items-center gap-1 overflow-x-auto rounded-lg border-2 border-ink-900/10 bg-paper-paper [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            isSm ? 'p-1' : 'p-1.5',
          )}>
          {getPaginationItems(safeCurrentPage, safeTotalPages).map((item, index) => {
            if (item.type === 'ellipsis') {
              const firstHiddenPage = item.pages[0]
              const lastHiddenPage = item.pages[item.pages.length - 1]

              return (
                <Popover key={`ellipsis-${index}`}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Pilih halaman ${firstHiddenPage} sampai ${lastHiddenPage}`}
                      className={cn(
                        'flex shrink-0 cursor-pointer select-none items-center justify-center text-ink-400 transition-colors hover:bg-paper-white hover:text-ink-800',
                        isSm ? 'h-7 min-w-7 px-1 text-xs' : 'h-9 min-w-9 px-1 text-sm',
                      )}
                    >
                      …
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="center"
                    sideOffset={6}
                    className="w-auto max-w-[min(18rem,calc(100vw-2rem))] gap-0 rounded-xl border-2 border-ink-900/10 bg-paper-white p-2 shadow-paper"
                  >
                    <div className="grid max-h-56 grid-cols-5 gap-1 overflow-y-auto">
                      {item.pages.map((page) => (
                        <button
                          key={page}
                          type="button"
                          onClick={() => onPageChange(page)}
                          aria-label={`Halaman ${page}`}
                          className="flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-xs font-semibold text-ink-600 transition-colors hover:bg-paper-paper hover:text-ink-900"
                        >
                          {page}
                        </button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              )
            }

            const isActive = safeCurrentPage === item.page
            return (
              <button
                key={item.page}
                onClick={() => onPageChange(item.page)}
                aria-label={`Halaman ${item.page}`}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'shrink-0 items-center justify-center transition-colors',
                  isSm
                    ? 'flex h-7 min-w-7 rounded-md px-2 text-xs'
                    : 'flex h-9 min-w-9 rounded-lg px-2 text-sm',
                  isActive
                    ? 'bg-brand-blue font-bold text-white'
                    : 'font-semibold text-ink-500 hover:bg-paper-white hover:text-ink-800',
                )}
              >
                {item.page}
              </button>
            )
          })}
        </div>

        <button
          onClick={() => onPageChange(Math.min(safeTotalPages, safeCurrentPage + 1))}
          disabled={safeCurrentPage >= safeTotalPages}
          className={cn(
            'rounded-lg border-2 border-ink-900/10 bg-paper-white text-ink-600 transition-all hover:border-ink-900/20 hover:bg-paper-paper disabled:cursor-not-allowed disabled:opacity-50',
            isSm ? 'flex size-10 items-center justify-center' : 'p-2',
          )}
          aria-label="Halaman berikutnya">
          <ChevronRight className={isSm ? 'size-4' : 'h-5 w-5'} />
        </button>
      </div>
    </div>
  )
}
