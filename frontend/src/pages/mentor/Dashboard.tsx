import CalendarView from '@/components/shared/Calendar/View'
import { TimelineAreaChart } from '@/components/shared/AreaChart'
import { ChartCard } from '@/components/shared/ChartCard'
import { PageHeader } from '@/components/shared/Header'
import { MentorAppPageShell } from '@/components/mentor/MentorAppPageShell'
import { DashboardError } from '@/components/Admin/Dashboard/DashboardError'
import { MentorKpiGrid } from '@/components/mentor/dashboard/MentorKpiGrid'
import {
  CalendarContentSkeleton,
  ScheduleChartAreaSkeleton,
} from '@/components/mentor/dashboard/MentorDashboardSkeletons'
import { useCallback } from 'react'
import { useMentorDashboard } from '@/hooks/use-mentor-dashboard'
import { useSidebarUser } from '@/hooks/use-sidebar-user'
import { mentorDashboardLayout } from '@/lib/layout/mentor-dashboard-layout'
import { resolveActionError } from '@/lib/Message'
import type { TimelineSeries } from '@/lib/types/utils'

const SCHEDULE_CHART_SERIES: TimelineSeries[] = [
  { dataKey: 'sessions', label: 'Sesi', color: '#0A84DC' },
  { dataKey: 'students', label: 'Peserta', color: '#10B981' },
]

export default function MentorDashboardPage() {
  const sidebarUser = useSidebarUser('mentor')
  const { kpis, schedules, scheduleTimeline, setCalendarRange } = useMentorDashboard()
  const handleCalendarRangeChange = useCallback(
    (from: string, to: string) => {
      setCalendarRange((current) => {
        if (current.from === from && current.to === to) return current
        return { ...current, from, to }
      })
    },
    [setCalendarRange],
  )

  return (
    <MentorAppPageShell user={sidebarUser}>
      <PageHeader
        className={mentorDashboardLayout.pageHeader}
        title="Dasbor"
        subtitle={`Halo, ${sidebarUser.name}! Ringkasan aktivitas mentoring, jadwal, dan tugas yang perlu ditindaklanjuti.`}
      />

      {kpis.isError ? (
        <DashboardError
          message={resolveActionError(kpis.error, 'Terjadi kesalahan saat memuat statistik')}
          onRetry={() => kpis.refetch()}
        />
      ) : (
        <MentorKpiGrid stats={kpis.data} isLoading={kpis.isLoading} />
      )}

      <ChartCard title="Beban Jadwal Mentor" subtitle="Jumlah sesi dan peserta terjadwal per hari">
        {schedules.isError ? (
          <DashboardError
            message={resolveActionError(schedules.error, 'Terjadi kesalahan saat memuat grafik jadwal')}
            onRetry={() => schedules.refetch()}
          />
        ) : schedules.isLoading ? (
          <ScheduleChartAreaSkeleton />
        ) : (
          <TimelineAreaChart data={scheduleTimeline} series={SCHEDULE_CHART_SERIES} height={280} />
        )}
      </ChartCard>

      <ChartCard
        title="Kalender Mengajar"
        subtitle="Jadwal sesi dan timeline sesi mendatang"
        className="overflow-visible"
        contentClassName="px-5 py-4"
      >
        {schedules.isError && !schedules.data ? (
          <DashboardError
            message={resolveActionError(schedules.error, 'Terjadi kesalahan saat memuat jadwal')}
            onRetry={() => schedules.refetch()}
          />
        ) : (
          <>
            {schedules.isError ? (
              <p className="mb-3 text-xs font-medium text-amber-700">
                Gagal memperbarui jadwal terbaru; menampilkan data terakhir.
              </p>
            ) : null}
            {schedules.isLoading ? (
              <CalendarContentSkeleton />
            ) : (
              <CalendarView
                schedules={schedules.data ?? []}
                onVisibleRangeChange={handleCalendarRangeChange}
              />
            )}
          </>
        )}
      </ChartCard>
    </MentorAppPageShell>
  )
}
