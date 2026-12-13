import { format } from 'date-fns'
import { id } from 'date-fns/locale'
import { ArrowLeft, CheckCircle2, UserX } from 'lucide-react'
import { Link } from 'react-router-dom'

import { CourseAssignmentSubmissionStudentSidebar } from '@/components/shared/course-detail-manage/CourseAssignmentSubmissionStudentSidebar'
import { StaffSubmissionFeedbackSection } from '@/components/shared/course-detail-manage/StaffSubmissionFeedbackSection'
import { StaffSubmissionInlineGradePanel } from '@/components/shared/course-detail-manage/StaffSubmissionInlineGradePanel'
import { SubmissionDetailSection } from '@/components/shared/course-detail-manage/SubmissionDetailSection'
import { SubmissionContentView } from '@/components/shared/SubmissionContent'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { CourseAssignmentSubmissionDetailPageViewModel } from '@/lib/course-detail/course-assignment-submission-detail-view-model'
import { manageDetailLayout } from '@/lib/course-detail/manage-detail-layout'
import { Initials } from '@/lib/func/func'
import { getSubmissionLateness } from '@/lib/lesson-assignment/lateness'
import { AdminStatusLabel } from '@/lib/admin/status-label'
import { isAdminStaffRole } from '@/lib/admin/staff-shell'
import { cn } from '@/lib/utils'

type CourseAssignmentSubmissionDetailViewProps = {
  view: CourseAssignmentSubmissionDetailPageViewModel
}

function DetailGradingBadge({
  view,
}: {
  view: CourseAssignmentSubmissionDetailPageViewModel
}) {
  const submission = view.submission
  if (!submission) return null

  const adminLabels = isAdminStaffRole(view.role)

  if (submission.taskType === 'quiz') {
    if (!submission.isAutoGraded) {
      return (
        <span className="text-sm text-slate-500">Penilaian kuis otomatis</span>
      )
    }

    const label = `${submission.quizCorrectCount ?? 0}/${submission.quizQuestionCount ?? 0} benar`
    return adminLabels ? (
      <AdminStatusLabel tone="info">{label}</AdminStatusLabel>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-md border border-sky-200/80 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800">
        {label}
      </span>
    )
  }

  if (submission.gradingStatus !== 'graded') {
    return adminLabels ? (
      <AdminStatusLabel tone="warning">Menunggu penilaian</AdminStatusLabel>
    ) : (
      <span className="inline-flex items-center rounded-md border border-amber-200/80 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
        Menunggu penilaian
      </span>
    )
  }

  const score =
    submission.scorePercent !== null ? `${Math.round(submission.scorePercent)}%` : '-'
  const label = `${submission.passed ? 'Lulus' : 'Tidak lulus'} - ${score}`

  if (adminLabels) {
    return (
      <AdminStatusLabel tone={submission.passed ? 'success' : 'danger'}>
        {label}
      </AdminStatusLabel>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium',
        submission.passed
          ? 'border-emerald-200/80 bg-emerald-50 text-emerald-800'
          : 'border-rose-200/80 bg-rose-50 text-rose-800',
      )}
    >
      <CheckCircle2 className="size-3" aria-hidden />
      {label}
    </span>
  )
}

function SubmissionDetailMain({
  view,
}: {
  view: CourseAssignmentSubmissionDetailPageViewModel
}) {
  const {
    role,
    assignment,
    submission,
    lessonTitle,
    moduleTitle,
    isLoading,
    isError,
    errorMessage,
    activeRosterRow,
    activeSubmissionUid,
    staffViewer,
    onSubmitScore,
    onSubmitFeedback,
    isSavingScore,
    isSavingFeedback,
  } = view

  const adminStatusLabels = isAdminStaffRole(role)

  if (isLoading) {
    return (
      <div
        className={cn(
          manageDetailLayout.sectionCard,
          manageDetailLayout.sectionPadding,
          'space-y-4',
        )}
      >
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className={cn(manageDetailLayout.sectionCard, manageDetailLayout.sectionPadding)}>
        <p className={manageDetailLayout.flatError} role="alert">
          {errorMessage ?? 'Gagal memuat jawaban siswa.'}
        </p>
      </div>
    )
  }

  if (!submission || !assignment) {
    const student = activeRosterRow?.student
    // Baris siswa yang belum tampil di halaman sidebar yang sudah dimuat.
    const isUnsubmittedStudentRoute =
      activeSubmissionUid?.startsWith('student-') ?? false

    return (
      <div className={cn(manageDetailLayout.sectionCard, manageDetailLayout.sectionPadding)}>
        <header className="space-y-1 border-b border-line-light pb-5">
          <h1 className="text-xl font-semibold tracking-tight text-ink-900 sm:text-2xl">
            {assignment?.title ?? 'Tugas'}
          </h1>
          <p className="text-sm text-ink-500">
            {moduleTitle} - {lessonTitle}
          </p>
        </header>

        <div className="mt-6 rounded-xl border border-line-light bg-paper-paper/60 px-4 py-10 text-center">
          <UserX className="mx-auto size-8 text-ink-400" aria-hidden />
          <p className="mt-3 font-medium text-ink-800">
            {student
              ? `${student.student_name} belum mengumpulkan tugas ini.`
              : isUnsubmittedStudentRoute
                ? 'Siswa ini belum mengumpulkan tugas.'
                : 'Jawaban tidak ditemukan.'}
          </p>
          <p className="mt-1 text-sm text-ink-500">
            {student || isUnsubmittedStudentRoute
              ? 'Jawaban akan tampil di sini setelah siswa mengumpulkan tugas.'
              : 'Kiriman mungkin sudah dihapus atau tautan tidak valid.'}
          </p>
        </div>
      </div>
    )
  }

  const isTextAssignment = submission.taskType === 'text'
  const lateness = getSubmissionLateness(
    assignment.deadline_at,
    submission.submittedAt,
  )

  return (
    <div className={cn(manageDetailLayout.sectionCard, manageDetailLayout.sectionPadding)}>
      <header className="space-y-5 border-b border-line-light pb-5">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-ink-900 sm:text-2xl">
            {assignment.title}
          </h1>
          <p className="text-sm text-ink-500">
            {moduleTitle} - {lessonTitle}
          </p>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar size="lg">
              {submission.student.avatar_url ? (
                <AvatarImage
                  src={submission.student.avatar_url}
                  alt={submission.student.name}
                />
              ) : null}
              <AvatarFallback>{Initials(submission.student.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-ink-900">
                {submission.student.name}
              </p>
              <p className="mt-0.5 text-sm text-ink-500">
                Attempt {submission.attemptCount} -{' '}
                {format(new Date(submission.submittedAt), 'd MMM yyyy HH:mm', {
                  locale: id,
                })}
                {lateness.isLate && lateness.label ? (
                  <>
                    {' '}
                    <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                      {lateness.label}
                    </span>
                  </>
                ) : null}
              </p>
            </div>
          </div>

          <DetailGradingBadge view={view} />
        </div>
      </header>

      <SubmissionDetailSection title="Jawaban siswa" withTopDivider={false} className="mt-6">
        <div className={manageDetailLayout.submissionDetailBody}>
          <SubmissionContentView blocks={submission.contentBlocks} enableFilePreview />
        </div>
      </SubmissionDetailSection>

      {isTextAssignment ? (
        <>
          <StaffSubmissionInlineGradePanel
            submission={submission}
            onSubmit={onSubmitScore}
            isSubmitting={isSavingScore}
          />
          <StaffSubmissionFeedbackSection
            submission={submission}
            staffViewer={staffViewer}
            onSubmit={onSubmitFeedback}
            isSubmitting={isSavingFeedback}
            adminStatusLabels={adminStatusLabels}
          />
        </>
      ) : null}
    </div>
  )
}

export function CourseAssignmentSubmissionDetailView({
  view,
}: CourseAssignmentSubmissionDetailViewProps) {
  const {
    activeSubmissionUid,
    sidebarRows,
    sidebarSearchQuery,
    onSidebarSearchQueryChange,
    isSidebarLoading,
    sidebarHasMore,
    sidebarIsLoadingMore,
    onSidebarLoadMore,
    buildSubmissionDetailHref,
    backHref,
  } = view

  return (
    <div className={cn(manageDetailLayout.page, 'animate-in fade-in duration-500')}>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <aside
          className={cn(
            manageDetailLayout.sectionCard,
            'order-2 w-full shrink-0 overflow-hidden lg:order-1 lg:sticky lg:top-24 lg:flex lg:max-h-[calc(100dvh-7rem)] lg:w-80 lg:flex-col',
          )}
        >
          <CourseAssignmentSubmissionStudentSidebar
            rows={sidebarRows}
            activeSubmissionUid={activeSubmissionUid}
            searchQuery={sidebarSearchQuery}
            onSearchQueryChange={onSidebarSearchQueryChange}
            buildSubmissionDetailHref={buildSubmissionDetailHref}
            isLoading={isSidebarLoading}
            hasMore={sidebarHasMore}
            isLoadingMore={sidebarIsLoadingMore}
            onLoadMore={onSidebarLoadMore}
          />
        </aside>

        <main className="order-1 min-w-0 flex-1 lg:order-2">
          <Button
            asChild
            type="button"
            variant="ghost"
            className="mb-4 -ml-2 h-9 w-fit px-3 text-ink-600 hover:text-ink-900"
          >
            <Link to={backHref}>
              <ArrowLeft className="size-4" aria-hidden />
              Kembali ke daftar pengumpulan
            </Link>
          </Button>

          <SubmissionDetailMain view={view} />
        </main>
      </div>
    </div>
  )
}
