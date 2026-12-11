import { useEffect, useState } from 'react'

import { CourseAssignmentHub } from '@/components/shared/course-detail-manage/CourseAssignmentHub'
import type { StaffAssignmentRole } from '@/lib/course-detail/course-assignment-navigation'
import type { IModulesData, IMentorCourseStudent } from '@/lib/types/course'

type CourseDetailAssignmentsTabPanelProps = {
  active: boolean
  courseUid: string
  role: StaffAssignmentRole
  students: IMentorCourseStudent[]
  totalStudents: number
  modules: IModulesData[]
}

export function CourseDetailAssignmentsTabPanel({
  active,
  courseUid,
  role,
  students,
  totalStudents,
  modules,
}: CourseDetailAssignmentsTabPanelProps) {
  const [hasVisited, setHasVisited] = useState(active)

  useEffect(() => {
    if (active) setHasVisited(true)
  }, [active])

  if (!hasVisited) return null

  return (
    <CourseAssignmentHub
      courseUid={courseUid}
      role={role}
      modules={modules}
      students={students}
      totalStudents={totalStudents}
      enabled={active}
    />
  )
}
