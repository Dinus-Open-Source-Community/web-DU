import { useParams } from 'react-router-dom'

import { CourseAssignmentRosterView } from '@/components/shared/course-detail-manage/CourseAssignmentRosterView'
import { AppSidebarProvider } from '@/components/shared/Sidebar'
import { NotFoundContent } from '@/components/shared/Error'
import { PageSkeleton } from '@/components/shared/PageSkeleton'
import { useCourseAssignmentRosterPage } from '@/hooks/course-detail/use-course-assignment-roster-page'
import { useRegisterCourseNavbarBreadcrumb } from '@/hooks/layout/use-register-course-navbar-breadcrumb'
import { useCourseDetailAdminAndMentor, useCourseStudents } from '@/hooks/use-course'
import { useAdminAppSidebar } from '@/hooks/use-sidebar-user'
import type { IModulesData, IMentorCourseStudent } from '@/lib/types/course'

export default function AdminAssignmentSubmissionsPage() {
  const { courseUid, lessonUid } = useParams()
  const { role: shellRole, user: sidebarUser } = useAdminAppSidebar()
  const { courseDetail, moduleCourse, isLoading: isCourseLoading } =
    useCourseDetailAdminAndMentor(courseUid ?? '', { includeStudents: false })
  const studentsQuery = useCourseStudents(courseUid ?? '', undefined, { all: true })
  const isLoading = isCourseLoading || studentsQuery.isLoading

  if (isLoading) {
    return <PageSkeleton message="Memuat pengumpulan tugas" />
  }

  if (!courseUid || !lessonUid || !courseDetail.data) {
    return (
      <NotFoundContent
        description="Halaman pengumpulan tugas tidak ditemukan"
        showBackButton={false}
        title="Data tidak ditemukan"
      />
    )
  }

  return (
    <AppSidebarProvider
      role={shellRole}
      user={sidebarUser}
    >
      <div className="relative z-[1]">
        <AdminAssignmentSubmissionsContent
          courseUid={courseUid}
          lessonUid={lessonUid}
          courseTitle={courseDetail.data.title}
          modules={(moduleCourse.data?.modules as IModulesData[]) ?? []}
          students={studentsQuery.data?.enrollments ?? []}
        />
      </div>
    </AppSidebarProvider>
  )
}

type AdminAssignmentSubmissionsContentProps = {
  courseUid: string
  lessonUid: string
  courseTitle: string
  modules: IModulesData[]
  students: IMentorCourseStudent[]
}

function AdminAssignmentSubmissionsContent({
  courseUid,
  lessonUid,
  courseTitle,
  modules,
  students,
}: AdminAssignmentSubmissionsContentProps) {
  const view = useCourseAssignmentRosterPage({
    courseUid,
    lessonUid,
    role: 'admin',
    courseTitle,
    modules,
    students,
  })

  useRegisterCourseNavbarBreadcrumb(courseUid, courseTitle, view.assignment?.title)

  return <CourseAssignmentRosterView view={view} />
}
