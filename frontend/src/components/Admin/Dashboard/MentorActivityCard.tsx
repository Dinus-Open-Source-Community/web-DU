import type { MentorActivity } from '@/services/admin-dashboard-analytics'
import { ChevronRight, UserCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MentorActivityCardSkeleton } from './DashboardSkeletons'
import { DataEmptyState } from '@/components/shared/DataEmptyState'
import { Button } from '@/components/ui/button'
import { appCardClassName } from '@/lib/design/app-shell-tokens'
import { ROUTES } from '@/lib/routes'
import { cn } from '@/lib/utils'

interface MentorActivityProps {
  mentors?: MentorActivity[]
  isLoading?: boolean
  showUserDetailAction?: boolean
}

const SCROLL_THRESHOLD = 10
const SCROLL_CLASS = 'max-h-[420px] overflow-y-auto overscroll-y-contain'

function MentorDetailAction({ mentor }: { mentor: MentorActivity }) {
  if (!mentor.mentor_uid) {
    return <span className="text-xs text-ink-400">-</span>
  }

  return (
    <Button asChild variant="ghost" size="icon-xs" className="text-ink-500 hover:text-ink-900">
      <Link
        to={ROUTES.admin.users.mentorDetail(mentor.mentor_uid)}
        aria-label={`Lihat detail ${mentor.mentor_name}`}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </Button>
  )
}

export function MentorActivityCard({ mentors, isLoading, showUserDetailAction = false }: MentorActivityProps) {
  if (isLoading) {
    return <MentorActivityCardSkeleton />
  }

  const shouldScroll = (mentors?.length ?? 0) >= SCROLL_THRESHOLD

  return (
    <div className={cn(appCardClassName, 'p-4 sm:p-6')}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <UserCheck className="size-4 text-ink-400" aria-hidden="true" />
            Mentor Paling Aktif
          </div>
          <p className="text-xs font-medium text-ink-500 mt-1 leading-relaxed">
            Top mentors berdasarkan jumlah kursus yang dibimbing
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
                <th className={cn('h-9 text-left align-middle whitespace-nowrap px-4 py-2 text-xs font-medium text-ink-500', showUserDetailAction ? 'w-[46%]' : 'w-[58%]')}>
                  Mentor
                </th>
                <th className={cn('h-9 text-right align-middle whitespace-nowrap px-4 py-2 text-xs font-medium text-ink-500', showUserDetailAction ? 'w-[18%]' : 'w-[21%]')}>
                  Siswa
                </th>
                <th className={cn('h-9 text-right align-middle whitespace-nowrap px-4 py-2 text-xs font-medium text-ink-500', showUserDetailAction ? 'w-[18%]' : 'w-[21%]')}>
                  Kursus
                </th>
                {showUserDetailAction ? (
                  <th className="h-9 text-right align-middle whitespace-nowrap w-[18%] px-4 py-2 text-xs font-medium text-ink-500">
                    Aksi
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="[&_tr:last-child]:border-0">
              {!mentors || mentors.length === 0 ? (
                <tr className="border-b border-line-light">
                  <td colSpan={showUserDetailAction ? 4 : 3} className="px-5 py-6">
                    <DataEmptyState title="Tidak ada data mentor" className="py-2" />
                  </td>
                </tr>
              ) : (
                mentors.map((mentor, idx) => (
                  <tr
                    key={mentor.mentor_uid ?? idx}
                    className="border-b border-line-light transition-colors hover:bg-paper-paper/40"
                  >
                    <td className="px-4 py-3 align-middle">
                      <p className="font-medium text-ink-900 truncate max-w-[260px]">
                        {mentor.mentor_name}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-xs font-medium tabular-nums text-ink-600">
                      {mentor.students}
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-xs font-medium tabular-nums text-ink-600">
                      {mentor.courses}
                    </td>
                    {showUserDetailAction ? (
                      <td className="px-4 py-3 align-middle text-right">
                        <MentorDetailAction mentor={mentor} />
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
        {!mentors || mentors.length === 0 ? (
          <li className="py-2">
            <DataEmptyState title="Tidak ada data mentor" className="py-2" />
          </li>
        ) : (
          mentors.map((mentor, idx) => (
            <li key={mentor.mentor_uid ?? idx} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink-900 truncate">
                    {mentor.mentor_name}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-500">
                    <span>
                      <span>Siswa:</span>{' '}
                      <span className="font-medium tabular-nums text-ink-700">
                        {mentor.students}
                      </span>
                    </span>
                    <span>
                      <span>Kursus:</span>{' '}
                      <span className="font-medium tabular-nums text-ink-700">
                        {mentor.courses}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {showUserDetailAction ? <MentorDetailAction mentor={mentor} /> : null}
                </div>
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
