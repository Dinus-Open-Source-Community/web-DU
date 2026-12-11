import type { StaffAssignmentRole } from '@/lib/course-detail/course-assignment-navigation'
import type { ICourseAssignmentRosterRow, ICourseStaffSubmission } from '@/lib/types/features/course-detail-assignments'
import type { ILessonDetailAssignment } from '@/lib/types/lesson'

import type { StaffSubmissionGradeDraft } from './staff-submission-grade-presenter'
import type { StaffGraderDirectoryEntry } from './staff-grader-directory'
import type { StaffSubmissionViewer } from './staff-submission-grader-presenter'

export type CourseAssignmentSubmissionDetailPageViewModel = {
  role: StaffAssignmentRole
  courseUid: string
  courseTitle: string
  lessonUid: string
  lessonTitle: string
  moduleTitle: string
  assignment: ILessonDetailAssignment | null
  submission: ICourseStaffSubmission | null
  staffViewer: StaffSubmissionViewer | null
  staffDirectory: StaffGraderDirectoryEntry[]
  activeSubmissionUid: string | null
  /** Baris siswa yang sedang dibuka, termasuk yang belum mengumpulkan. */
  activeRosterRow: ICourseAssignmentRosterRow | null
  sidebarRows: ICourseAssignmentRosterRow[]
  sidebarSearchQuery: string
  onSidebarSearchQueryChange: (query: string) => void
  /** Initial load sidebar (siswa + status kiriman). */
  isSidebarLoading: boolean
  /** Masih ada halaman siswa berikutnya di server. */
  sidebarHasMore: boolean
  sidebarIsLoadingMore: boolean
  onSidebarLoadMore: () => void
  buildSubmissionDetailHref: (submissionUid: string) => string
  isLoading: boolean
  isError: boolean
  errorMessage: string | null
  backHref: string
  onSubmitScore: (draft: StaffSubmissionGradeDraft) => Promise<void>
  onSubmitFeedback: (feedback: string) => Promise<void>
  isSavingScore: boolean
  isSavingFeedback: boolean
}
