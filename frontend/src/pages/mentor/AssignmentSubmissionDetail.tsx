import { useParams } from 'react-router-dom'

import { CourseAssignmentSubmissionDetailView } from '@/components/shared/course-detail-manage/CourseAssignmentSubmissionDetailView'
import { AppSidebarProvider } from '@/components/shared/Sidebar'
import { NotFoundContent } from '@/components/shared/Error'
import { PageSkeleton } from '@/components/shared/PageSkeleton'
import { useCourseAssignmentSubmissionDetailPage } from '@/hooks/course-detail/use-course-assignment-submission-detail-page'
import { useRegisterCourseNavbarBreadcrumb } from '@/hooks/layout/use-register-course-navbar-breadcrumb'
import { useCourseDetailAdminAndMentor } from '@/hooks/use-course'
import { useSidebarUser } from '@/hooks/use-sidebar-user'
import type { IModulesData } from '@/lib/types/course'

export default function MentorAssignmentSubmissionDetailPage() {
  const { courseUid, lessonUid, submissionUid } = useParams()
  const sidebarUser = useSidebarUser('mentor')
  const { courseDetail, moduleCourse, isLoading } = useCourseDetailAdminAndMentor(
    courseUid ?? '',
    { includeStudents: false },
  )

  if (isLoading) {
    return (
      <AppSidebarProvider role="mentor" user={sidebarUser}>
        <PageSkeleton message="Memuat jawaban siswa" />
      </AppSidebarProvider>
    )
  }

  if (!courseUid || !lessonUid || !submissionUid || !courseDetail.data) {
    return (
      <AppSidebarProvider role="mentor" user={sidebarUser}>
        <NotFoundContent
          description="Halaman jawaban siswa tidak ditemukan"
          showBackButton={false}
          title="Data tidak ditemukan"
        />
      </AppSidebarProvider>
    )
  }

  return (
    <AppSidebarProvider role="mentor" user={sidebarUser}>
      <MentorAssignmentSubmissionDetailContent
        courseUid={courseUid}
        lessonUid={lessonUid}
        submissionUid={submissionUid}
        courseTitle={courseDetail.data.title}
        modules={(moduleCourse.data?.modules as IModulesData[]) ?? []}
      />
    </AppSidebarProvider>
  )
}

type MentorAssignmentSubmissionDetailContentProps = {
  courseUid: string
  lessonUid: string
  submissionUid: string
  courseTitle: string
  modules: IModulesData[]
}

function MentorAssignmentSubmissionDetailContent({
  courseUid,
  lessonUid,
  submissionUid,
  courseTitle,
  modules,
}: MentorAssignmentSubmissionDetailContentProps) {
  const view = useCourseAssignmentSubmissionDetailPage({
    courseUid,
    lessonUid,
    submissionUid,
    role: 'mentor',
    courseTitle,
    modules,
  })

  useRegisterCourseNavbarBreadcrumb(courseUid, courseTitle, view.assignment?.title)

  return <CourseAssignmentSubmissionDetailView view={view} />
}
