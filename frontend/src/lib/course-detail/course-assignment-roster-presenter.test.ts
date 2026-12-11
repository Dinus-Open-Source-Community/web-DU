import { describe, expect, it } from 'vitest'

import { buildAssignmentRoster } from './course-assignment-roster-presenter'
import type { IMentorCourseStudent } from '@/lib/types/course'
import type { ICourseStaffSubmission as StaffSubmission } from '@/lib/types/features/course-detail-assignments'

const student = (uid: string, name: string): IMentorCourseStudent => ({
  enrollment_uid: `enrollment-${uid}`,
  student_uid: uid,
  student_name: name,
  student_avatar_url: '',
  enrolled_at: '',
  progress: 0,
  status: 'Aktif',
})

const submission = (uid: string, name: string): StaffSubmission => ({
  uid: `submission-${uid}`,
  lessonUid: 'lesson-1',
  lessonTitle: 'Lesson 1',
  moduleTitle: 'Modul 1',
  assignmentUid: 'assignment-1',
  assignmentTitle: 'Tugas 1',
  taskType: 'text',
  student: { uid, name, avatar_url: '' },
  submittedAt: '2026-12-02T00:00:00Z',
  attemptCount: 1,
  scorePercent: null,
  passed: null,
  feedback: null,
  gradedAt: null,
  gradedByUid: null,
  isAutoGraded: false,
  quizCorrectCount: null,
  quizQuestionCount: null,
  contentBlocks: [],
  gradingStatus: 'pending',
})

describe('buildAssignmentRoster', () => {
  it('menandai siswa yang mengumpulkan sebagai submitted', () => {
    const rows = buildAssignmentRoster(
      [student('uid-1', 'Budi')],
      [submission('uid-1', 'Budi')],
    )

    expect(rows).toHaveLength(1)
    expect(rows[0]?.status).toBe('submitted')
  })

  it('tetap menampilkan kiriman siswa yang tidak ada di daftar peserta', () => {
    const rows = buildAssignmentRoster([], [submission('uid-9', 'Siti')])

    expect(rows).toHaveLength(1)
    expect(rows[0]?.status).toBe('submitted')
    expect(rows[0]?.student.student_name).toBe('Siti')
  })

  it('mempertahankan urutan masukan saat sort dimatikan (daftar bertahap)', () => {
    const rows = buildAssignmentRoster(
      [student('uid-1', 'Zaki'), student('uid-2', 'Ani')],
      [],
      { sort: false },
    )

    expect(rows.map((row) => row.student.student_name)).toEqual(['Zaki', 'Ani'])
  })

  it('tidak menambahkan kiriman siswa di luar daftar saat diminta', () => {
    const rows = buildAssignmentRoster(
      [student('uid-1', 'Budi')],
      [submission('uid-9', 'Siti')],
      { includeUnlistedSubmissions: false },
    )

    expect(rows).toHaveLength(1)
    expect(rows[0]?.student.student_name).toBe('Budi')
  })
})
