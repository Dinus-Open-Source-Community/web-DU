import type { TopCourse } from '@/services/admin-dashboard-analytics'
import { GraduationCap } from 'lucide-react'
import { TopCoursesCardSkeleton } from './DashboardSkeletons'
import { DataEmptyState } from '@/components/shared/DataEmptyState'
import { appCardClassName } from '@/lib/design/app-shell-tokens'
import { cn } from '@/lib/utils'

interface TopCoursesProps {
  courses?: TopCourse[]
  isLoading?: boolean
}

const SCROLL_THRESHOLD = 10
const SCROLL_CLASS = 'max-h-[420px] overflow-y-auto overscroll-y-contain'

export function TopCoursesCard({ courses, isLoading }: TopCoursesProps) {
  if (isLoading) {
    return <TopCoursesCardSkeleton />
  }

  const shouldScroll = (courses?.length ?? 0) >= SCROLL_THRESHOLD

  return (
    <div className={cn(appCardClassName, 'p-4 sm:p-6')}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
            <GraduationCap className="size-4 text-ink-400" aria-hidden="true" />
            Kursus Top Enrollment
          </div>
          <p className="text-xs font-medium text-ink-500 mt-1 leading-relaxed">
            Kursus dengan jumlah siswa terbanyak dan tingkat penyelesaian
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
                <th className="h-9 text-left align-middle whitespace-nowrap w-[46%] px-4 py-2 text-xs font-medium text-ink-500">
                  Kursus
                </th>
                <th className="h-9 text-right align-middle whitespace-nowrap w-[18%] px-4 py-2 text-xs font-medium text-ink-500">
                  Siswa
                </th>
                <th className="h-9 text-right align-middle whitespace-nowrap w-[18%] px-4 py-2 text-xs font-medium text-ink-500">
                  Selesai
                </th>
                <th className="h-9 text-right align-middle whitespace-nowrap w-[18%] px-4 py-2 text-xs font-medium text-ink-500">
                  Tingkat selesai
                </th>
              </tr>
            </thead>
            <tbody className="[&_tr:last-child]:border-0">
              {!courses || courses.length === 0 ? (
                <tr className="border-b border-line-light">
                  <td colSpan={4} className="px-5 py-6">
                    <DataEmptyState title="Tidak ada data kursus" className="py-2" />
                  </td>
                </tr>
              ) : (
                courses.map((course, idx) => (
                  <tr key={idx} className="border-b border-line-light transition-colors hover:bg-paper-paper/40">
                    <td className="px-4 py-3 align-middle">
                      <p className="font-medium text-ink-900 truncate max-w-[260px]">{course.course_name}</p>
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-xs font-medium tabular-nums text-ink-600">
                      {course.students}
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-xs font-medium tabular-nums text-ink-600">
                      {course.completed}
                    </td>
                    <td className="px-4 py-3 align-middle text-right">
                      <span className="text-xs font-semibold tabular-nums text-ink-900">
                        {course.completion_rate}%
                      </span>
                    </td>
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
        {!courses || courses.length === 0 ? (
          <li className="py-2">
            <DataEmptyState title="Tidak ada data kursus" className="py-2" />
          </li>
        ) : (
          courses.map((course, idx) => (
            <li key={idx} className="py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-900">{course.course_name}</p>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-ink-500">Siswa:</span>{' '}
                    <span className="font-medium tabular-nums text-ink-700">{course.students}</span>
                  </div>
                  <div>
                    <span className="text-ink-500">Selesai:</span>{' '}
                    <span className="font-medium tabular-nums text-ink-700">{course.completed}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-ink-500">Selesai:</span>{' '}
                    <span className="font-semibold tabular-nums text-ink-900">{course.completion_rate}%</span>
                  </div>
                </div>
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
