import { dashboardMenu } from '@/lib/routes'
import type { ICourseAssignmentRosterRow } from '@/lib/types/features/course-detail-assignments'

export type StaffAssignmentRole = 'admin' | 'mentor'

/**
 * Kunci baris roster untuk URL detail: submission UID bila sudah mengumpulkan,
 * enrollment UID (dengan prefix) bila belum — agar baris kosong tetap bisa dibuka.
 */
export function rosterRowKey(row: ICourseAssignmentRosterRow): string {
  return row.submission?.uid ?? `student-${row.student.enrollment_uid}`
}

export function buildAssignmentSubmissionsHref(
  _role: StaffAssignmentRole,
  courseUid: string,
  lessonUid: string,
): string {
  return dashboardMenu.assignmentSubmissions(courseUid, lessonUid)
}

export function buildAssignmentSubmissionDetailHref(
  _role: StaffAssignmentRole,
  courseUid: string,
  lessonUid: string,
  submissionUid: string,
): string {
  return dashboardMenu.assignmentSubmissionDetail(courseUid, lessonUid, submissionUid)
}

export function buildCourseDetailAssignmentsHref(
  _role: StaffAssignmentRole,
  courseUid: string,
): string {
  return `${dashboardMenu.courseDetail(courseUid)}?tab=assignments`
}
