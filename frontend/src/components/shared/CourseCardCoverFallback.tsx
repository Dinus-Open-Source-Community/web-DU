import { getCourseInitial } from '@/lib/course-cover'
import { cn } from '@/lib/utils'

type CourseCardCoverFallbackProps = {
  /** Nama kursus — huruf pertamanya dipakai sebagai fallback cover. */
  name?: string | null
  className?: string
  letterClassName?: string
}

/** Fallback cover kursus saat gambar belum ada atau gagal dimuat. */
export function CourseCardCoverFallback({
  name,
  className,
  letterClassName,
}: CourseCardCoverFallbackProps) {
  return (
    <div
      className={cn(
        'flex h-full w-full items-center justify-center rounded-t-xl rounded-b-none bg-paper-paper',
        className,
      )}
      aria-hidden
    >
      <span
        className={cn(
          'font-display text-3xl font-bold leading-none text-ink-400 select-none',
          letterClassName,
        )}
      >
        {getCourseInitial(name)}
      </span>
    </div>
  )
}
