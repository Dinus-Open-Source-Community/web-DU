import { MentorAppPageShell } from '@/components/mentor/MentorAppPageShell'
import { DashboardError } from '@/components/Admin/Dashboard/DashboardError'
import ManageCourseSection from '@/components/shared/ManageCourse'
import { useMentorCourses } from '@/hooks/mentor-courses/use-mentor-courses'
import { useSidebarUser } from '@/hooks/use-sidebar-user'
import { resolveActionError } from '@/lib/Message'

export default function MentorCoursesPage() {
  const sidebarUser = useSidebarUser('mentor')
  const { courses, assignedCourseUids, error, isError, isLoading, refetch } = useMentorCourses()

  return (
    <MentorAppPageShell layout="content" user={sidebarUser}>
      {isError ? (
        <DashboardError
          message={resolveActionError(error, 'Terjadi kesalahan saat memuat kursus mentor')}
          onRetry={() => void refetch()}
        />
      ) : (
        <ManageCourseSection
          role="mentor"
          data={courses}
          assignedCourseUids={assignedCourseUids}
          isLoading={isLoading}
        />
      )}
    </MentorAppPageShell>
  )
}
