import { describe, expect, it } from 'vitest'

import { dashboardMenu } from '@/lib/routes'
import { getCourseModuleViewerBackHref } from './navigation'

const COURSE_UID = 'course-1'

describe('getCourseModuleViewerBackHref', () => {
  it('mentor yang tidak mengajar kembali ke daftar kursus', () => {
    expect(
      getCourseModuleViewerBackHref('mentor', COURSE_UID, '/course/x/view', false),
    ).toBe(dashboardMenu.courses)
  })

  it('mentor yang mengajar kembali ke kelola kursus', () => {
    expect(
      getCourseModuleViewerBackHref('mentor', COURSE_UID, '/course/x/view', true),
    ).toBe(dashboardMenu.courseDetail(COURSE_UID))
  })

  it('admin tetap kembali ke kelola kursus', () => {
    expect(
      getCourseModuleViewerBackHref('admin', COURSE_UID, '/course/x/view', false),
    ).toBe(dashboardMenu.courseDetail(COURSE_UID))
  })
})
