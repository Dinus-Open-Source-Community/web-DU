import { useParams } from 'react-router-dom'

import { CourseAssignmentSubmissionDetailView } from '@/components/shared/course-detail-manage/CourseAssignmentSubmissionDetailView'
import { AppSidebarProvider } from '@/components/shared/Sidebar'
import { NotFoundContent } from '@/components/shared/Error'
import { PageSkeleton } from '@/components/shared/PageSkeleton'
import { useCourseAssignmentSubmissionDetailPage } from '@/hooks/course-detail/use-course-assignment-submission-detail-page'
import { useRegisterCourseNavbarBreadcrumb } from '@/hooks/layout/use-register-course-navbar-breadcrumb'
import { useCourseDetailAdminAndMentor } from '@/hooks/use-course'
import { useAdminAppSidebar } from '@/hooks/use-sidebar-user'
import type { IModulesData, IMentorCourseStudent } from '@/lib/types/course'

export default function AdminAssignmentSubmissionDetailPage() {
  const { courseUid, lessonUid, submissionUid } = useParams()
  const { role: shellRole, user: sidebarUser } = useAdminAppSidebar()
  const { courseDetail, moduleCourse, userCourse, isLoading } = useCourseDetailAdminAndMentor(
    courseUid ?? '',
  )

  if (isLoading) {
    return (
      <AppSidebarProvider role={shellRole} user={sidebarUser}>
        <PageSkeleton message="Memuat jawaban siswa" />
      </AppSidebarProvider>
    )
  }

  if (!courseUid || !lessonUid || !submissionUid || !courseDetail.data) {
    return (
      <AppSidebarProvider role={shellRole} user={sidebarUser}>
        <NotFoundContent
          description="Halaman jawaban siswa tidak ditemukan"
          showBackButton={false}
          title="Data tidak ditemukan"
        />
      </AppSidebarProvider>
    )
  }

  return (
    <AppSidebarProvider role={shellRole} user={sidebarUser}>
      <AdminAssignmentSubmissionDetailContent
        courseUid={courseUid}
        lessonUid={lessonUid}
        submissionUid={submissionUid}
        courseTitle={courseDetail.data.title}
        modules={(moduleCourse.data?.modules as IModulesData[]) ?? []}
        students={userCourse.data?.enrollments ?? []}
      />
    </AppSidebarProvider>
  )
}

type AdminAssignmentSubmissionDetailContentProps = {
  courseUid: string
  lessonUid: string
  submissionUid: string
  courseTitle: string
  modules: IModulesData[]
  students: IMentorCourseStudent[]
}

function AdminAssignmentSubmissionDetailContent({
  courseUid,
  lessonUid,
  submissionUid,
  courseTitle,
  modules,
  students,
}: AdminAssignmentSubmissionDetailContentProps) {
  useRegisterCourseNavbarBreadcrumb(courseUid, courseTitle)

  const view = useCourseAssignmentSubmissionDetailPage({
    courseUid,
    lessonUid,
    submissionUid,
    role: 'admin',
    courseTitle,
    modules,
    students,
  })

  return <CourseAssignmentSubmissionDetailView view={view} />
}
