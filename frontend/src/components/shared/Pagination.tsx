import { useId, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'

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
  const jumpInputId = useId()
  const [isJumpOpen, setIsJumpOpen] = useState(false)
  const [jumpValue, setJumpValue] = useState('')

  if (totalPages <= 1 && !alwaysShow) return null

  const safeCurrentPage = Math.min(Math.max(1, currentPage), safeTotalPages)
  const isSm = size === 'sm'
  const isFirstPage = safeCurrentPage <= 1
  const isLastPage = safeCurrentPage >= safeTotalPages

  const prevDisabled = isFirstPage
  const nextDisabled = isLastPage

  const handleJump = () => {
    const parsed = Number.parseInt(jumpValue, 10)
    if (Number.isNaN(parsed)) return

    const nextPage = Math.min(Math.max(1, parsed), safeTotalPages)
    onPageChange(nextPage)
    setIsJumpOpen(false)
  }

  return (
    <div
      className={cn(
        'flex w-full max-w-full min-w-0 items-center justify-center gap-1 sm:w-auto sm:gap-2',
        className,
      )}
    >
      <button
        onClick={() => onPageChange(Math.max(1, safeCurrentPage - 1))}
        disabled={safeCurrentPage <= 1}
        className={cn(
          'rounded-lg border-2 border-ink-900/10 bg-paper-white text-ink-600 transition-all hover:border-ink-900/20 hover:bg-paper-paper disabled:cursor-not-allowed disabled:opacity-50',
          isSm ? 'flex size-11 items-center justify-center sm:size-[38px]' : 'p-2',
        )}
        aria-label="Halaman sebelumnya">
        <ChevronLeft className={isSm ? 'size-4' : 'h-5 w-5'} />
      </button>

      <Popover
        open={isJumpOpen}
        onOpenChange={(open) => {
          setIsJumpOpen(open)
          if (open) setJumpValue(String(safeCurrentPage))
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Lompat ke halaman, halaman ${safeCurrentPage} dari ${safeTotalPages}`}
            className="flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg border-2 border-ink-900/10 bg-paper-white px-3 text-xs font-bold text-ink-800 transition-colors hover:border-ink-900/20 hover:bg-paper-paper sm:hidden"
          >
            <span className="truncate">Hal {safeCurrentPage}</span>
            <ChevronDown className="size-3.5 shrink-0" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="center"
          sideOffset={6}
          className="w-[min(18rem,calc(100vw-2rem))] gap-0 rounded-xl border-2 border-ink-900/10 bg-paper-white p-3 shadow-paper"
        >
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              handleJump()
            }}
          >
            <label
              htmlFor={jumpInputId}
              className="mb-2 block text-xs font-bold uppercase tracking-wide text-ink-500"
            >
              Lompat ke halaman
            </label>
            <div className="flex items-center gap-2">
              <input
                id={jumpInputId}
                type="number"
                inputMode="numeric"
                min={1}
                max={safeTotalPages}
                value={jumpValue}
                onChange={(event) => setJumpValue(event.target.value)}
                aria-label="Nomor halaman"
                autoFocus
                className="h-11 w-full min-w-0 rounded-lg border-2 border-ink-900/10 bg-paper-paper px-3 text-sm font-semibold text-ink-900 outline-none focus-visible:border-brand-blue focus-visible:ring-2 focus-visible:ring-brand-blue/30"
              />
              <button
                type="submit"
                className="h-11 shrink-0 rounded-lg border-2 border-ink-900/10 bg-brand-blue px-4 text-xs font-bold text-white transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand-blue/40 focus-visible:outline-none"
              >
                Pergi
              </button>
            </div>
            <p className="mt-2 text-xs font-medium text-ink-500">
              dari {safeTotalPages} halaman
            </p>
          </form>
        </PopoverContent>
      </Popover>

      <div
        className={cn(
          'hidden w-max max-w-full min-w-0 items-center gap-1 overflow-x-auto rounded-lg border-2 border-ink-900/10 bg-paper-paper [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex',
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
                      isSm
                        ? 'h-11 min-w-11 px-1 text-xs sm:h-7 sm:min-w-7'
                        : 'h-9 min-w-9 px-1 text-sm',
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
                        className="flex h-11 min-w-11 items-center justify-center rounded-md px-2 text-xs font-semibold text-ink-600 transition-colors hover:bg-paper-paper hover:text-ink-900 sm:h-8 sm:min-w-8"
                      >
                        {page}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            )
          })}
        </div>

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
                  ? 'flex h-11 min-w-11 rounded-md px-2 text-xs sm:h-7 sm:min-w-7'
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
          isSm ? 'flex size-11 items-center justify-center sm:size-[38px]' : 'p-2',
        )}
        aria-label="Halaman berikutnya">
        <ChevronRight className={isSm ? 'size-4' : 'h-5 w-5'} />
      </button>
    </div>
  )
}
