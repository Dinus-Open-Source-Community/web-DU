import { dashboardMenu } from '@/lib/routes'

export type CourseModulePreviewVariant =
  | 'student'
  | 'mentor'
  | 'admin'
  | 'super_admin'

export function getCourseModuleViewerBackHref(
  variant: CourseModulePreviewVariant,
  courseUid: string,
  pathname?: string,
  canManageCourse = true,
): string {
  const isStaffRoute = pathname ? pathname.startsWith('/course/') : false
  const isStaffRole =
    variant === 'mentor' || variant === 'admin' || variant === 'super_admin'

  if (isStaffRoute || isStaffRole) {
    const canOpenManage =
      variant === 'admin' || variant === 'super_admin' || canManageCourse
    if (!courseUid || !canOpenManage) return dashboardMenu.courses
    return dashboardMenu.courseDetail(courseUid)
  }
  return dashboardMenu.learning
}

