import type { RecentEnrollment } from '@/services/admin-dashboard-analytics'
import { ChevronRight, UserPlus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { RecentEnrollmentsCardSkeleton } from './DashboardSkeletons'
import { DataEmptyState } from '@/components/shared/DataEmptyState'
import { Button } from '@/components/ui/button'
import { format, parseISO, isValid } from 'date-fns'
import { id } from 'date-fns/locale'
import { appCardClassName } from '@/lib/design/app-shell-tokens'
import { ROUTES } from '@/lib/routes'
import { cn } from '@/lib/utils'

function formatEnrollDate(rawDate?: string) {
  if (!rawDate) return '-'
  try {
    const d = parseISO(rawDate)
    if (!isValid(d)) return rawDate
    return format(d, 'd MMM yyyy', { locale: id })
  } catch {
    return rawDate
  }
}

interface RecentEnrollmentsProps {
  enrollments?: RecentEnrollment[]
  isLoading?: boolean
  showUserDetailAction?: boolean
}

const SCROLL_THRESHOLD = 10
const SCROLL_CLASS = 'max-h-[420px] overflow-y-auto overscroll-y-contain'

function StudentDetailAction({ enrollment }: { enrollment: RecentEnrollment }) {
  if (!enrollment.student_uid) {
    return <span className="text-xs text-ink-400">-</span>
  }

  return (
    <Button asChild variant="ghost" size="icon-xs" className="text-ink-500 hover:text-ink-900">
      <Link
        to={ROUTES.admin.users.studentDetail(enrollment.student_uid)}
        aria-label={`Lihat detail ${enrollment.student_name}`}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </Button>
  )
}

export function RecentEnrollmentsCard({ enrollments, isLoading, showUserDetailAction = false }: RecentEnrollmentsProps) {
  if (isLoading) {
    return <RecentEnrollmentsCardSkeleton />
  }

  const shouldScroll = (enrollments?.length ?? 0) >= SCROLL_THRESHOLD

  return (
    <div className={cn(appCardClassName, 'p-4 sm:p-6')}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <UserPlus className="size-4 text-ink-400" aria-hidden="true" />
            Pendaftaran Terbaru
          </div>
          <p className="text-xs font-medium text-ink-500 mt-1 leading-relaxed">
            Siswa yang baru saja mendaftar kursus di platform
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-line-light bg-paper-white hidden md:block">
        <div
          data-lenis-prevent={shouldScroll ? '' : undefined}
          className={cn('relative w-full overflow-x-auto', shouldScroll && SCROLL_CLASS)}
        >
          <table className="w-full caption-bottom min-w-[540px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-paper-white">
              <tr className="border-b border-line-light text-ink-500">
                <th className={cn('h-9 text-left align-middle whitespace-nowrap px-4 py-2 text-xs font-medium text-ink-500', showUserDetailAction ? 'w-[32%]' : 'w-[38%]')}>
                  Siswa
                </th>
                <th className={cn('h-9 text-left align-middle whitespace-nowrap px-4 py-2 text-xs font-medium text-ink-500', showUserDetailAction ? 'w-[38%]' : 'w-[44%]')}>
                  Kursus
                </th>
                <th className="h-9 text-right align-middle whitespace-nowrap w-[18%] px-4 py-2 text-xs font-medium text-ink-500">
                  Tanggal
                </th>
                {showUserDetailAction ? (
                  <th className="h-9 text-right align-middle whitespace-nowrap w-[12%] px-4 py-2 text-xs font-medium text-ink-500">
                    Aksi
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="[&_tr:last-child]:border-0">
              {!enrollments || enrollments.length === 0 ? (
                <tr className="border-b border-line-light">
                  <td colSpan={showUserDetailAction ? 4 : 3} className="px-5 py-6">
                    <DataEmptyState title="Tidak ada pendaftaran terbaru" className="py-2" />
                  </td>
                </tr>
              ) : (
                enrollments.map((enroll, idx) => (
                  <tr
                    key={enroll.student_uid ? `${enroll.student_uid}-${idx}` : idx}
                    className="border-b border-line-light transition-colors hover:bg-paper-paper/40"
                  >
                    <td className="px-4 py-3 align-middle">
                      <p className="font-medium text-ink-900">{enroll.student_name}</p>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <p className="text-xs text-ink-700 truncate max-w-[240px]">{enroll.course_name}</p>
                    </td>
                    <td className="px-4 py-3 align-middle text-right">
                      <p className="text-xs text-ink-500 tabular-nums">{formatEnrollDate(enroll.enrolled_at)}</p>
                    </td>
                    {showUserDetailAction ? (
                      <td className="px-4 py-3 align-middle text-right">
                        <StudentDetailAction enrollment={enroll} />
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile view */}
      <ul
        data-lenis-prevent={shouldScroll ? '' : undefined}
        className={cn(
          'flex flex-col divide-y divide-line-light md:hidden',
          shouldScroll && SCROLL_CLASS,
        )}
      >
        {!enrollments || enrollments.length === 0 ? (
          <li className="py-2">
            <DataEmptyState title="Tidak ada pendaftaran terbaru" className="py-2" />
          </li>
        ) : (
          enrollments.map((enroll, idx) => (
            <li key={enroll.student_uid ? `${enroll.student_uid}-${idx}` : idx} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink-900 truncate">{enroll.student_name}</p>
                  <p className="text-xs text-ink-500 truncate">{enroll.course_name}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-ink-500 tabular-nums">
                    {formatEnrollDate(enroll.enrolled_at)}
                  </span>
                  {showUserDetailAction ? <StudentDetailAction enrollment={enroll} /> : null}
                </div>
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
