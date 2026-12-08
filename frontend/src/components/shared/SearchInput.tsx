import { Search, X } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type SearchInputProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel?: string
  className?: string
}

/** Input pencarian inline untuk daftar kursus di dalam dashboard. */
export function SearchInput({
  value,
  onChange,
  placeholder = 'Cari...',
  ariaLabel = 'Cari',
  className,
}: SearchInputProps) {
  return (
    <div className={cn('relative w-full sm:max-w-md', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400"
        aria-hidden
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-10 rounded-sm border-ink-900/10 bg-paper-paper pl-10 pr-9 text-sm shadow-none focus-visible:border-brand-blue focus-visible:ring-brand-blue/30"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2.5 grid size-6 -translate-y-1/2 place-items-center rounded-full text-ink-400 transition-colors hover:bg-ink-900/10 hover:text-ink-900"
          aria-label="Hapus kata kunci pencarian"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  )
}
