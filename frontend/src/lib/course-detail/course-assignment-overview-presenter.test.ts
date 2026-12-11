import { describe, expect, it } from 'vitest'

import type { CourseAssignmentOverviewSource } from './assignment-overview-types'
import { toAssignmentOverviewItems } from './course-assignment-overview-presenter'

const source: CourseAssignmentOverviewSource = {
  lessonUid: 'lesson-1',
  lessonTitle: 'Lesson',
  moduleTitle: 'Modul',
  moduleOrderIndex: 0,
  lessonOrderIndex: 0,
  assignmentUid: 'assignment-1',
  assignmentTitle: 'Tugas',
  taskType: 'text',
  submissionCount: 3,
  submissions: [],
  isSubmissionsLoading: false,
}

describe('toAssignmentOverviewItems', () => {
  it('memakai total peserta eksplisit, bukan jumlah halaman peserta yang dimuat', () => {
    const [item] = toAssignmentOverviewItems([source], 'admin', 'course-1', [], 42)

    expect(item?.totalStudents).toBe(42)
  })
})
