import { useEffect, useMemo, useState } from 'react'
import { BarChart3, CheckCircle, UserPlus, Users } from 'lucide-react'
import type { IMentorCourseStudent } from '../../lib/types/course'
import { Initials } from '../../lib/func/func'
import { TablePaginationFooter } from './TablePaginationFooter'
import { DataEmptyState } from './DataEmptyState'
import { Button } from '../ui/button'
import { ProgressBar } from '../ui/bar'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { AdminParticipantStatusLabel } from '@/lib/admin/status-label'
import { manageDetailLayout } from '@/lib/course-detail/manage-detail-layout'
import { cn } from '@/lib/utils'
import { CourseParticipantStatusBadge } from '../ui/badge'
import { CourseDetailTabSectionIntro } from './course-detail-manage/CourseDetailTabSectionIntro'
import { useCourseStudents } from '@/hooks/use-course'
import { useRemoveCourseParticipant } from '@/hooks/use-course-mutations'
import { AddCourseParticipantDialog } from './AddCourseParticipantDialog'
import { ConfirmDialog } from './ConfirmDialog'
import { SearchInput } from './SearchInput'
import { useAuth } from '@/providers/auth-provider'
import { Skeleton } from '@/components/ui/skeleton'

type CourseParticipantsSectionProps = {
  courseUid: string
  studentsData?: IMentorCourseStudent[]
  adminStatusLabels?: boolean
  canManageParticipants?: boolean
  isCourseActive?: boolean
}

export function CourseParticipantsSection({
  courseUid,
  studentsData,
  adminStatusLabels = false,
  canManageParticipants = true,
  isCourseActive = true,
}: CourseParticipantsSectionProps) {
  const { role } = useAuth()
  const isAuthorizedRole =
    role === 'super_admin' || role === 'admin' || role === 'mentor'
  const isManageAllowed = Boolean(canManageParticipants && isAuthorizedRole)

  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [pendingRemoveParticipant, setPendingRemoveParticipant] =
    useState<IMentorCourseStudent | null>(null)
  const removeParticipant = useRemoveCourseParticipant()
  const canRemoveParticipants = isManageAllowed && isCourseActive

  const handleConfirmRemoveParticipant = () => {
    if (!pendingRemoveParticipant) return
    void removeParticipant
      .mutateAsync({
        courseUid,
        studentUid: pendingRemoveParticipant.student_uid,
      })
      .then(() => setPendingRemoveParticipant(null))
      .catch(() => {
        // Pesan kegagalan sudah ditampilkan oleh hook mutasi.
      })
  }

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

  const { data: studentsResponse, isLoading } = useCourseStudents(
    courseUid,
    { page: currentPage, per_page: pageSize, search: search || undefined },
  )

  const fallbackStudents = useMemo(() => {
    if (!studentsData || !search) return studentsData ?? []
    const keyword = search.toLowerCase()
    return studentsData.filter((student) =>
      student.student_name.toLowerCase().includes(keyword),
    )
  }, [search, studentsData])

  const studentsList: IMentorCourseStudent[] =
    studentsResponse?.enrollments ??
    (studentsResponse ? [] : fallbackStudents)

  const totalCount =
    studentsResponse?.meta?.total ?? fallbackStudents.length

  const totalPages =
    studentsResponse?.meta?.total_pages ??
    Math.max(1, Math.ceil(totalCount / pageSize))

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages)
  }, [currentPage, totalPages])

  return (
    <div className={cn(manageDetailLayout.sectionCard, manageDetailLayout.sectionPadding)}>
      <CourseDetailTabSectionIntro
        className="mb-4"
        icon={Users}
        title="Peserta Kursus"
        description="Lihat siswa yang terdaftar beserta status dan kemajuan belajar."
        aside={
          isManageAllowed ? (
            <div className="flex flex-col items-end gap-1.5">
              {isCourseActive ? (
                <AddCourseParticipantDialog courseUid={courseUid} />
              ) : (
                <>
                  <Button type="button" disabled>
                    <UserPlus className="size-4" aria-hidden />
                    Tambah Peserta
                  </Button>
                  <p className="text-xs text-ink-500">
                    Tambah peserta hanya bisa dilakukan saat kursus sudah aktif.
                  </p>
                </>
              )}
            </div>
          ) : null
        }
      />

      <SearchInput
        className="mb-4"
        value={searchInput}
        onChange={setSearchInput}
        placeholder="Cari nama atau email peserta..."
        ariaLabel="Cari peserta"
      />

      {isLoading && !studentsResponse ? (
        <div className="space-y-3" role="status" aria-label="Memuat data peserta">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 rounded-xl border border-line-light p-4">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-1/2" /></div>
              <Skeleton className="h-5 w-24" />
            </div>
          ))}
        </div>
      ) : studentsList.length === 0 ? (
        <DataEmptyState
          title={
            search
              ? 'Tidak ada peserta yang cocok dengan pencarian.'
              : 'Belum ada peserta terdaftar untuk kursus ini.'
          }
        />
      ) : (
        <>
          <div className={cn(manageDetailLayout.tableSurface, 'hidden md:block')}>
            <Table className="min-w-[760px] text-left text-sm">
              <TableHeader>
                <TableRow className={manageDetailLayout.tableHeaderRow}>
                  <TableHead className={cn('w-[38%] px-5 py-3', manageDetailLayout.tableHead)}>Nama siswa</TableHead>
                  <TableHead className={cn('w-[18%] px-5 py-3', manageDetailLayout.tableHead)}>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle className="size-3.5" aria-hidden />
                      Status pendaftaran
                    </span>
                  </TableHead>
                  <TableHead className={cn('w-[22%] px-5 py-3', manageDetailLayout.tableHead)}>
                    <span className="inline-flex items-center gap-1.5">
                      <BarChart3 className="size-3.5" aria-hidden />
                      Kemajuan belajar
                    </span>
                  </TableHead>
                  {canRemoveParticipants ? (
                    <TableHead className={cn('px-5 py-3 text-right', manageDetailLayout.tableHead)}>
                      Kelola
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {studentsList.map((student) => (
                  <TableRow key={student.student_uid} className={manageDetailLayout.tableBodyRow}>
                    <TableCell className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {student.student_avatar_url ? (
                          <img src={student.student_avatar_url} width={36} height={36} loading="lazy" alt={student.student_name} className="size-9 rounded-full object-cover ring-1 ring-border/50" />
                        ) : (
                          <span className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">{Initials(student.student_name)}</span>
                        )}
                        <div className="min-w-0">
                          <p className="font-medium text-foreground">{student.student_name}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-4 text-sm font-medium text-foreground">
                      {adminStatusLabels ? (
                        <AdminParticipantStatusLabel status={student.status} />
                      ) : (
                        <CourseParticipantStatusBadge status={student.status} className="max-w-36" />
                      )}
                    </TableCell>
                    <TableCell className="min-w-44 px-5 py-4">
                      <ProgressBar value={student.progress} />
                    </TableCell>
                    {canRemoveParticipants ? (
                      <TableCell className="px-5 py-4 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-xl border-line-light px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          disabled={removeParticipant.isPending}
                          onClick={() => setPendingRemoveParticipant(student)}
                        >
                          Hapus
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePaginationFooter
              page={currentPage}
              totalPages={totalPages}
              total={totalCount}
              totalLabel="peserta"
              pageSize={pageSize}
              pageSizeOptions={[5, 10, 25, 50]}
              onPageChange={setCurrentPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize)
                setCurrentPage(1)
              }}
            />
          </div>

          <div className="flex flex-col gap-3 md:hidden">
            <ul className="flex flex-col gap-3">
              {studentsList.map((student) => (
                <li key={student.student_uid} className={cn(manageDetailLayout.sectionCard, 'p-4 shadow-paper')}>
                  <div className="flex items-start gap-3">
                    {student.student_avatar_url ? (
                      <img src={student.student_avatar_url} width={40} height={40} loading="lazy" alt={student.student_name} className="size-10 rounded-full object-cover ring-1 ring-border/50" />
                    ) : (
                      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">{Initials(student.student_name)}</span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground">{student.student_name}</p>
                      <div className="mt-3 flex flex-col gap-1">
                        <p className={manageDetailLayout.tableHead}>Status pendaftaran</p>
                        {adminStatusLabels ? (
                          <AdminParticipantStatusLabel status={student.status} />
                        ) : (
                          <CourseParticipantStatusBadge status={student.status} className="max-w-36" />
                        )}
                      </div>
                      <div className="mt-3 flex flex-col gap-1">
                        <p className={manageDetailLayout.tableHead}>Kemajuan belajar</p>
                        <ProgressBar value={student.progress} />
                      </div>
                      {canRemoveParticipants ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-4 h-9 w-full rounded-xl border-line-light text-sm font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          disabled={removeParticipant.isPending}
                          onClick={() => setPendingRemoveParticipant(student)}
                        >
                          Hapus peserta
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className={cn(manageDetailLayout.tableSurface, 'overflow-hidden')}>
              <TablePaginationFooter
                page={currentPage}
                totalPages={totalPages}
                total={totalCount}
                totalLabel="peserta"
                pageSize={pageSize}
                pageSizeOptions={[5, 10, 25, 50]}
                onPageChange={setCurrentPage}
                onPageSizeChange={(newSize) => {
                  setPageSize(newSize)
                  setCurrentPage(1)
                }}
              />
            </div>
          </div>
        </>
      )}

      {pendingRemoveParticipant ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setPendingRemoveParticipant(null)
          }}
          title="Hapus peserta dari kursus?"
          description={`${pendingRemoveParticipant.student_name} akan dihapus dari kursus ini beserta riwayat progres belajarnya.`}
          confirmLabel={removeParticipant.isPending ? 'Menghapus...' : 'Hapus peserta'}
          cancelLabel="Batal"
          variant="destructive"
          onConfirm={handleConfirmRemoveParticipant}
          onCancel={() => setPendingRemoveParticipant(null)}
        />
      ) : null}
    </div>
  )
}
