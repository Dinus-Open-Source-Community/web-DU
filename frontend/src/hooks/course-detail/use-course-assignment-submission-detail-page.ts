import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { lessonAssignmentKeys } from '@/hooks/query-keys'
import { useInfiniteCourseStudents } from '@/hooks/use-course'
import { useAuth } from '@/providers/auth-provider'
import { useGradeLessonSubmission } from '@/hooks/use-lesson-submission-grade'
import {
  buildAssignmentSubmissionDetailHref,
  buildAssignmentSubmissionsHref,
  rosterRowKey,
  type StaffAssignmentRole,
} from '@/lib/course-detail/course-assignment-navigation'
import { buildAssignmentRoster } from '@/lib/course-detail/course-assignment-roster-presenter'
import type { CourseAssignmentSubmissionDetailPageViewModel } from '@/lib/course-detail/course-assignment-submission-detail-view-model'
import {
  buildGradeDraftFromSubmission,
  buildGradePayloadFromSubmission,
  type StaffSubmissionGradeDraft,
} from '@/lib/course-detail/staff-submission-grade-presenter'
import type { StaffGraderDirectoryEntry } from '@/lib/course-detail/staff-grader-directory'
import type { StaffSubmissionViewer } from '@/lib/course-detail/staff-submission-grader-presenter'
import type { IModulesData } from '@/lib/types/course'
import { normalizeAvatarDisplayUrl } from '@/lib/files/avatar-display-url'
import { deriveLessonsFromModules } from '@/lib/course-detail/derive-lessons-from-modules'
import { resolveActionError } from '@/lib/Message'
import { fetchLessonAssignment } from '@/services/lesson-assignment-admin'
import { fetchLessonAssignmentSubmissions } from '@/services/lesson-assignment-submission'

const SIDEBAR_STUDENT_PAGE_SIZE = 20
const SIDEBAR_SEARCH_DEBOUNCE_MS = 300

type UseCourseAssignmentSubmissionDetailPageOptions = {
  courseUid: string
  lessonUid: string
  submissionUid: string
  role: StaffAssignmentRole
  courseTitle: string
  modules: IModulesData[]
  staffDirectory?: StaffGraderDirectoryEntry[]
}

export function useCourseAssignmentSubmissionDetailPage({
  courseUid,
  lessonUid,
  submissionUid,
  role,
  courseTitle,
  modules,
  staffDirectory: staffDirectoryInput,
}: UseCourseAssignmentSubmissionDetailPageOptions): CourseAssignmentSubmissionDetailPageViewModel {
  const { user } = useAuth()
  const [sidebarSearchQuery, setSidebarSearchQuery] = useState('')
  const [debouncedSidebarSearchQuery, setDebouncedSidebarSearchQuery] = useState('')
  const [savingIntent, setSavingIntent] = useState<'score' | 'feedback' | null>(null)

  // Pencarian nama siswa diproses di server; tunda agar tidak request tiap ketuk.
  useEffect(() => {
    const timeoutId = window.setTimeout(
      () => setDebouncedSidebarSearchQuery(sidebarSearchQuery.trim()),
      SIDEBAR_SEARCH_DEBOUNCE_MS,
    )
    return () => window.clearTimeout(timeoutId)
  }, [sidebarSearchQuery])

  const staffViewer = useMemo<StaffSubmissionViewer | null>(() => {
    if (!user) return null

    return {
      uid: user.uid,
      name: user.name,
      avatar_url: normalizeAvatarDisplayUrl(user.avatar_url) ?? '',
      role: user.role,
    }
  }, [user])

  const staffDirectory = useMemo(
    () => staffDirectoryInput ?? [],
    [staffDirectoryInput],
  )

  const lessonRef = useMemo(() => {
    const lessons = deriveLessonsFromModules(modules)
    return lessons.find((lesson) => lesson.uid === lessonUid) ?? null
  }, [lessonUid, modules])

  const assignmentQuery = useQuery({
    queryKey: lessonAssignmentKeys.detail(lessonUid),
    queryFn: () => fetchLessonAssignment(lessonUid),
    enabled: Boolean(lessonUid),
    staleTime: 30_000,
    retry: false,
  })

  const submissionsQuery = useQuery({
    queryKey: lessonAssignmentKeys.staffSubmissions(lessonUid),
    queryFn: () =>
      fetchLessonAssignmentSubmissions(lessonUid, {
        lessonTitle: lessonRef?.title ?? 'Lesson',
        moduleTitle: lessonRef?.moduleTitle ?? 'Modul',
        assignment: assignmentQuery.data!,
      }),
    enabled: Boolean(lessonUid && assignmentQuery.data),
    staleTime: 30_000,
    retry: false,
  })

  // Sidebar memuat peserta per halaman (20) dan menambah saat scroll mentok.
  const sidebarStudentsQuery = useInfiniteCourseStudents(courseUid, {
    search: debouncedSidebarSearchQuery,
    perPage: SIDEBAR_STUDENT_PAGE_SIZE,
    enabled: Boolean(courseUid),
  })

  const rosterRows = useMemo(() => {
    const listedStudentUids = new Set(
      sidebarStudentsQuery.enrollments.map((student) => student.student_uid),
    )
    const listedSubmissions = (submissionsQuery.data ?? []).filter(
      (item) => item.student.uid && listedStudentUids.has(item.student.uid),
    )

    return buildAssignmentRoster(sidebarStudentsQuery.enrollments, listedSubmissions, {
      sort: false,
      includeUnlistedSubmissions: false,
    })
  }, [sidebarStudentsQuery.enrollments, submissionsQuery.data])

  const {
    hasNextPage: sidebarHasMore,
    isFetchingNextPage: sidebarIsLoadingMore,
    fetchNextPage: fetchNextSidebarPage,
  } = sidebarStudentsQuery

  const onSidebarLoadMore = useCallback(() => {
    if (!sidebarHasMore || sidebarIsLoadingMore) return
    void fetchNextSidebarPage()
  }, [fetchNextSidebarPage, sidebarHasMore, sidebarIsLoadingMore])

  const sidebarRows = rosterRows

  const submission = useMemo(
    () => submissionsQuery.data?.find((item) => item.uid === submissionUid) ?? null,
    [submissionUid, submissionsQuery.data],
  )

  const activeRosterRow = useMemo(
    () => rosterRows.find((row) => rosterRowKey(row) === submissionUid) ?? null,
    [rosterRows, submissionUid],
  )

  const gradeMutation = useGradeLessonSubmission()

  const buildSubmissionDetailHref = useCallback(
    (targetSubmissionUid: string) =>
      buildAssignmentSubmissionDetailHref(role, courseUid, lessonUid, targetSubmissionUid),
    [courseUid, lessonUid, role],
  )

  const persistGrade = useCallback(
    async (
      draft: StaffSubmissionGradeDraft,
      feedback: string | undefined,
      intent: 'score' | 'feedback',
    ) => {
      if (!submission || !assignmentQuery.data) return

      setSavingIntent(intent)
      try {
        await gradeMutation.mutateAsync({
          lessonUid,
          submissionUid: submission.uid,
          payload: buildGradePayloadFromSubmission(submission, draft, feedback),
          context: {
            lessonTitle: lessonRef?.title ?? submission.lessonTitle,
            moduleTitle: lessonRef?.moduleTitle ?? submission.moduleTitle,
            assignment: assignmentQuery.data,
          },
          successMessage:
            intent === 'score' ? 'Nilai berhasil disimpan' : 'Feedback berhasil disimpan',
        })
      } finally {
        setSavingIntent(null)
      }
    },
    [assignmentQuery.data, gradeMutation, lessonRef, lessonUid, submission],
  )

  const handleSubmitScore = useCallback(
    async (draft: StaffSubmissionGradeDraft) => {
      if (!submission) return
      await persistGrade(draft, submission.feedback ?? undefined, 'score')
    },
    [persistGrade, submission],
  )

  const handleSubmitFeedback = useCallback(
    async (feedback: string) => {
      if (!submission) return
      const draft = buildGradeDraftFromSubmission(submission)
      await persistGrade(draft, feedback, 'feedback')
    },
    [persistGrade, submission],
  )

  return {
    role,
    courseUid,
    courseTitle,
    lessonUid,
    lessonTitle: lessonRef?.title ?? submission?.lessonTitle ?? 'Lesson',
    moduleTitle: lessonRef?.moduleTitle ?? submission?.moduleTitle ?? 'Modul',
    assignment: assignmentQuery.data ?? null,
    submission,
    staffViewer,
    staffDirectory,
    activeSubmissionUid: submissionUid,
    activeRosterRow,
    sidebarRows,
    sidebarSearchQuery,
    onSidebarSearchQueryChange: setSidebarSearchQuery,
    isSidebarLoading: sidebarStudentsQuery.isLoading || submissionsQuery.isLoading,
    sidebarHasMore: Boolean(sidebarHasMore),
    sidebarIsLoadingMore,
    onSidebarLoadMore,
    buildSubmissionDetailHref,
    isLoading: assignmentQuery.isLoading || submissionsQuery.isLoading,
    isError: assignmentQuery.isError || submissionsQuery.isError,
    errorMessage:
      assignmentQuery.error || submissionsQuery.error
        ? resolveActionError(
            assignmentQuery.error ?? submissionsQuery.error,
            'Gagal memuat data tugas.',
          )
        : null,
    backHref: buildAssignmentSubmissionsHref(role, courseUid, lessonUid),
    onSubmitScore: handleSubmitScore,
    onSubmitFeedback: handleSubmitFeedback,
    isSavingScore: gradeMutation.isPending && savingIntent === 'score',
    isSavingFeedback: gradeMutation.isPending && savingIntent === 'feedback',
  }
}
