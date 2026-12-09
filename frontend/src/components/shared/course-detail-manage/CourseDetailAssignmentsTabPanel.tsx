import { useEffect, useState, type ReactNode } from 'react'
import { Pencil } from 'lucide-react'
import { Link } from 'react-router-dom'

import { useCourseDetailAssignmentsView } from '@/hooks/course-detail/use-course-detail-assignments-view'
import { CourseDetailAssignmentsTab } from '@/components/shared/course-detail-manage/CourseDetailAssignmentsTab'
import { Button } from '@/components/ui/button'
import type { StaffAssignmentRole } from '@/lib/course-detail/course-assignment-navigation'
import { dashboardMenu } from '@/lib/routes'
import type { IMentorCourseStudent } from '@/lib/types/course'

type CourseDetailAssignmentsTabPanelProps = {
  active: boolean
  courseUid: string
  role: StaffAssignmentRole
  students: IMentorCourseStudent[]
  /** Aksi tingkat halaman (mis. tautan Halaman tugas) di samping judul. */
  actions?: ReactNode
}

export function CourseDetailAssignmentsTabPanel({
  active,
  courseUid,
  role,
  students,
  actions,
}: CourseDetailAssignmentsTabPanelProps) {
  const [hasVisited, setHasVisited] = useState(active)

  useEffect(() => {
    if (active) setHasVisited(true)
  }, [active])

  if (!hasVisited) return null

  return (
    <CourseDetailAssignmentsTabContent
      courseUid={courseUid}
      role={role}
      students={students}
      enabled={active}
      actions={actions}
    />
  )
}

type CourseDetailAssignmentsTabContentProps = {
  courseUid: string
  role: StaffAssignmentRole
  students: IMentorCourseStudent[]
  enabled: boolean
  actions?: ReactNode
}

function CourseDetailAssignmentsTabContent({
  courseUid,
  role,
  students,
  enabled,
  actions,
}: CourseDetailAssignmentsTabContentProps) {
  const view = useCourseDetailAssignmentsView({
    courseUid,
    role,
    students,
    enabled,
  })

  return (
    <CourseDetailAssignmentsTab
      view={view}
      actions={actions}
      renderRowActions={(item) => (
        <Button asChild size="sm" variant="outline" className="h-9 shrink-0 rounded-sm">
          <Link
            to={`${dashboardMenu.courseEdit(courseUid)}?tab=homework`}
            aria-label={`Edit tugas ${item.assignmentTitle}`}
            title="Edit tugas"
          >
            <Pencil className="size-4" aria-hidden />
            Edit tugas
          </Link>
        </Button>
      )}
    />
  )
}
