import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { GraduationCap, ShieldCheck } from 'lucide-react'
import type { ICourseMentorItem } from '@/lib/types/user'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'
import { AdminMetaLabel } from '@/lib/admin/status-label'
import { formatRoleLabel, getInitials, isUsableAvatarSrc } from '@/lib/user/initials'
import { Button } from '../ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { ConfirmDialog } from './ConfirmDialog'
import { DataEmptyState } from './DataEmptyState'
import { SearchInput } from './SearchInput'
import { TablePaginationFooter } from './TablePaginationFooter'
import { CourseDetailTabSectionIntro } from '@/components/shared/course-detail-manage/CourseDetailTabSectionIntro'
import { manageDetailLayout } from '@/lib/course-detail/manage-detail-layout'
import { cn } from '@/lib/utils'
import { useCourseMentors } from '@/hooks/use-course'
import { Skeleton } from '@/components/ui/skeleton'

interface CourseMentorTableProps {
  courseUid?: string
  mentors: ICourseMentorItem[]
  isAdmin?: boolean
  assignAction?: ReactNode
  pendingUnassignMentor?: ICourseMentorItem | null
  onRequestUnassignMentor?: (mentor: ICourseMentorItem) => void
  onCancelUnassignMentor?: () => void
  onConfirmUnassignMentor?: () => void | Promise<void>
  unassigningMentorUid?: string | null
}

function MentorIdentity({ mentor, size = 'default' }: { mentor: ICourseMentorItem; size?: 'default' | 'compact' }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar className={size === 'compact' ? 'size-10' : 'size-11'}>
        {isUsableAvatarSrc(mentor.avatar_url) ? (
          <AvatarImage src={mentor.avatar_url} alt={mentor.name} />
        ) : null}
        <AvatarFallback className="bg-note-yellow text-xs font-bold uppercase text-ink-900">
          {getInitials(mentor.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-sm font-semibold leading-5 text-foreground">{mentor.name}</p>
          {mentor.is_verified ? <ShieldCheck className="size-4 shrink-0 text-emerald-600" aria-label="Mentor terverifikasi" /> : null}
        </div>
        <p className="mt-0.5 truncate text-xs leading-5 text-muted-foreground">{mentor.email}</p>
      </div>
    </div>
  )
}

function UnassignMentorButton({
  mentor,
  onRequestUnassignMentor,
  unassigningMentorUid,
  className,
}: {
  mentor: ICourseMentorItem
  onRequestUnassignMentor: (mentor: ICourseMentorItem) => void
  unassigningMentorUid?: string | null
  className?: string
}) {
  const isUnassigning = unassigningMentorUid === mentor.uid

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className}
      onClick={() => onRequestUnassignMentor(mentor)}
      disabled={Boolean(unassigningMentorUid)}
      aria-busy={isUnassigning}
    >
      {isUnassigning ? 'Melepas...' : 'Lepas'}
    </Button>
  )
}

export function CourseMentorTable({
  courseUid,
  mentors,
  isAdmin,
  assignAction,
  pendingUnassignMentor,
  onRequestUnassignMentor,
  onCancelUnassignMentor,
  onConfirmUnassignMentor,
  unassigningMentorUid,
}: CourseMentorTableProps) {
  const canUnassign = isAdmin && Boolean(onRequestUnassignMentor)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    setCurrentPage(1)
    setSearchInput('')
    setSearch('')
  }, [courseUid])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => window.clearTimeout(timeoutId)
  }, [searchInput])

  useEffect(() => {
    setCurrentPage(1)
  }, [search])

  const { data: mentorsResponse, isLoading } = useCourseMentors(
    courseUid ?? '',
    courseUid
      ? { page: currentPage, per_page: pageSize, search: search || undefined }
      : undefined,
  )

  // Kursus non-aktif tidak punya respons daftar mentor dari BE; pakai mentors
  // dari detail kursus agar hasil assign tetap tampil.
  const fallbackMentors = useMemo(() => {
    if (!search) return mentors
    const keyword = search.toLowerCase()
    return mentors.filter((mentor) =>
      [mentor.name, mentor.email].join(' ').toLowerCase().includes(keyword),
    )
  }, [mentors, search])

  const displayedMentors: ICourseMentorItem[] =
    mentorsResponse?.mentors ?? fallbackMentors

  const totalCount =
    mentorsResponse?.meta?.total ?? fallbackMentors.length

  const totalPages =
    mentorsResponse?.meta?.total_pages ??
    Math.max(1, Math.ceil(totalCount / pageSize))

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages)
  }, [currentPage, totalPages])

  return (
    <>
      <CourseDetailTabSectionIntro
        className="mb-5"
        icon={GraduationCap}
        title="Tim mentor"
        description="Lihat mentor yang ditugaskan untuk mengajar kursus ini."
        aside={
            isAdmin && assignAction ? assignAction : null
        }
      />

      <SearchInput
        className="mb-4"
        value={searchInput}
        onChange={setSearchInput}
        placeholder="Cari nama atau email mentor..."
        ariaLabel="Cari mentor"
      />

      <section className={manageDetailLayout.tableSurface}>
      {isLoading && !mentorsResponse && courseUid ? (
        <div className="space-y-3 p-4" role="status" aria-label="Memuat data mentor">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 border-b border-line-light pb-4 last:border-0">
              <Skeleton className="size-11 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-1/2" /></div>
              <Skeleton className="h-8 w-16" />
            </div>
          ))}
        </div>
      ) : displayedMentors.length === 0 ? (
        <DataEmptyState
          title={search ? 'Tidak ada mentor yang cocok dengan pencarian' : 'Belum ada mentor'}
          description={
            search
              ? 'Coba kata kunci nama atau email lain.'
              : 'Tugaskan mentor agar peserta tahu siapa pengajar kursus ini.'
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className={manageDetailLayout.tableHeaderRow}>
                  <TableHead className={cn('px-5 py-3', manageDetailLayout.tableHead)}>Nama mentor</TableHead>
                  <TableHead className={cn('px-5 py-3', manageDetailLayout.tableHead)}>Peran di kursus</TableHead>
                  {canUnassign ? (
                    <TableHead className={cn('px-5 py-3 text-right', manageDetailLayout.tableHead)}>Kelola</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayedMentors.map((mentor) => (
                  <TableRow key={mentor.uid} className={manageDetailLayout.tableBodyRow}>
                    <TableCell className="max-w-72 px-5 py-4">
                      <MentorIdentity mentor={mentor} />
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <AdminMetaLabel>{formatRoleLabel(mentor.role) || 'Mentor'}</AdminMetaLabel>
                    </TableCell>
                    {canUnassign ? (
                      <TableCell className="px-5 py-4 text-right">
                        <UnassignMentorButton
                          mentor={mentor}
                          onRequestUnassignMentor={onRequestUnassignMentor!}
                          unassigningMentorUid={unassigningMentorUid}
                          className="h-8 rounded-xl border-line-light px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        />
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="divide-y divide-border md:hidden">
            {displayedMentors.map((mentor) => (
              <article key={mentor.uid} className="px-4 py-4">
                <MentorIdentity mentor={mentor} size="compact" />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <AdminMetaLabel>{formatRoleLabel(mentor.role) || 'Mentor'}</AdminMetaLabel>
                  {mentor.is_verified ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <ShieldCheck className="size-3.5" />
                      Terverifikasi
                    </span>
                  ) : null}
                </div>
                {canUnassign ? (
                  <UnassignMentorButton
                    mentor={mentor}
                    onRequestUnassignMentor={onRequestUnassignMentor!}
                    unassigningMentorUid={unassigningMentorUid}
                    className="mt-4 h-9 w-full rounded-xl border-line-light text-sm font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  />
                ) : null}
              </article>
            ))}
          </div>

          <TablePaginationFooter
            page={currentPage}
            totalPages={totalPages}
            total={totalCount}
            totalLabel="mentor"
            pageSize={pageSize}
            pageSizeOptions={[5, 10, 25, 50]}
            onPageChange={setCurrentPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize)
              setCurrentPage(1)
            }}
          />
        </>
      )}
      </section>

      {pendingUnassignMentor ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) onCancelUnassignMentor?.()
          }}
          title="Lepas mentor dari kursus?"
          description={`${pendingUnassignMentor.name} tidak lagi ditugaskan untuk kursus ini.`}
          confirmLabel="Lepas mentor"
          cancelLabel="Batal"
          variant="destructive"
          onConfirm={() => void onConfirmUnassignMentor?.()}
          onCancel={() => onCancelUnassignMentor?.()}
        />
      ) : null}
    </>
  )
}
