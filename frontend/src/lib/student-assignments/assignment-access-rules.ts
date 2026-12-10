import type { StudentAssignmentRow } from './assignment-row-model'

export function canOpenStudentAssignment(row: StudentAssignmentRow): boolean {
  if (row.rowKind === 'pending_review') return false

  // Tugas yang lewat tenggat tetap bisa dibuka untuk dikumpulkan terlambat.
  if (row.assignment.status === 'closed') {
    if (row.rowKind === 'graded') return true
    if (row.rowKind === 'returned' && row.assignment.allowResubmit) return true
    return false
  }

  return true
}

export function getStudentAssignmentAccessDeniedReason(row: StudentAssignmentRow): string {
  if (row.rowKind === 'pending_review') {
    return 'Kiriman Anda sedang ditinjau mentor. Halaman pengumpulan tidak dapat dibuka untuk sementara.'
  }

  if (row.assignment.status === 'closed') {
    return 'Tugas sudah ditutup.'
  }

  return 'Halaman tugas tidak tersedia untuk status ini.'
}
