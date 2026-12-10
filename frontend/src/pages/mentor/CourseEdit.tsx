import { useParams, useSearchParams } from 'react-router-dom'

import { CourseEditClient } from '@/components/courses/(authorized)/editCourse'
import { AppNavbarProvider } from '@/components/shared/Sidebar'
import { PageSkeleton } from '@/components/shared/PageSkeleton'
import { NotFoundContent } from '@/components/shared/Error'
import { useCourseEditController } from '@/hooks/use-course-edit-controller'
import { useRegisterCourseNavbarBreadcrumb } from '@/hooks/layout/use-register-course-navbar-breadcrumb'
import type { ICourseDetailItem } from '@/lib/types/course'
import { appPageContentClassName } from '@/lib/layout/page-layout'
import { useSidebarUser } from '@/hooks/use-sidebar-user'
import { useCourseEditModules } from '@/hooks/use-course'
import { useAuth } from '@/providers/auth-provider'

export default function MentorCourseEditPage() {
  const { courseUid } = useParams()
  const [searchParams] = useSearchParams()
  const moduleId = searchParams.get('moduleId') ?? undefined

  const { role } = useAuth()
  const shellRole = role === 'student' ? 'student' : 'mentor'
  const sidebarUser = useSidebarUser(shellRole)
  const { courseDetail, modules, isLoading } = useCourseEditModules(courseUid ?? '')

  if (isLoading) {
    return (
      <AppNavbarProvider role={shellRole} user={sidebarUser}>
        <PageSkeleton message="Memuat course..." />
      </AppNavbarProvider>
    )
  }

  if (!courseUid || !courseDetail.data) {
    return (
      <AppNavbarProvider role={shellRole} user={sidebarUser}>
        <NotFoundContent />
      </AppNavbarProvider>
    )
  }

  // Sidebar disembunyikan agar editor materi selebar halaman admin/super admin.
  return (
    <AppNavbarProvider
      role={shellRole}
      user={sidebarUser}
      contentClassName={`${appPageContentClassName} flex-1 gap-6 py-4 lg:py-6`}
    >
      <MentorCourseEditContent
        courseData={courseDetail.data as ICourseDetailItem}
        modules={modules}
        initialModuleId={moduleId}
      />
    </AppNavbarProvider>
  )
}

type MentorCourseEditContentProps = {
  courseData: ICourseDetailItem
  modules: ReturnType<typeof useCourseEditModules>['modules']
  initialModuleId?: string
}

function MentorCourseEditContent({
  courseData,
  modules,
  initialModuleId,
}: MentorCourseEditContentProps) {
  useRegisterCourseNavbarBreadcrumb(courseData.uid, courseData.title)

  const view = useCourseEditController({
    initialModuleId,
    role: 'mentor',
    courseData,
    modules,
  })

  return <CourseEditClient view={view} isAdmin={false} />
}
