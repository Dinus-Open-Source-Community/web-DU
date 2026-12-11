import { describe, expect, it } from 'vitest'

import {
  buildDashboardBreadcrumbs,
  type DashboardBreadcrumbContext,
} from './dashboard-breadcrumbs'
import type { NavItem } from '@/lib/types/components/navigation'
import { ROUTES } from '@/lib/routes'

const COURSE_UID = '87e4ca88-a09a-4de5-aa28-b64c08797eab'
const LESSON_UID = 'b72d2ddf-f13a-454e-9090-b34482d6e34a'

const NAV_ITEMS: NavItem[] = [
  { name: 'Dasbor', path: ROUTES.dashboard },
  { name: 'Kursus', path: ROUTES.dashboardMenu.courses },
]

const CONTEXT: DashboardBreadcrumbContext = {
  courseDetailLabel: 'DevOps Essentials',
}

function labels(pathname: string, search = '', context = CONTEXT) {
  return buildDashboardBreadcrumbs(pathname, NAV_ITEMS, context, search).map(
    (crumb) => crumb.label,
  )
}

describe('buildDashboardBreadcrumbs course detail', () => {
  it('shows the active detail tab', () => {
    expect(
      labels(`${ROUTES.dashboardMenu.courses}/${COURSE_UID}`, '?tab=kurikulum'),
    ).toEqual(['Dasbor', 'Kursus', 'DevOps Essentials', 'Kurikulum'])
  })

  it('falls back to Ringkasan for an unknown tab', () => {
    expect(
      labels(`${ROUTES.dashboardMenu.courses}/${COURSE_UID}`, '?tab=unknown'),
    ).toEqual(['Dasbor', 'Kursus', 'DevOps Essentials', 'Ringkasan'])
  })

  it('shows the assignment title on the submission roster page', () => {
    expect(
      labels(
        `${ROUTES.dashboardMenu.courses}/${COURSE_UID}/assignments/${LESSON_UID}`,
        '',
        {
          ...CONTEXT,
          assignmentDetailLabel: 'Tugas Docker Fundamentals - Lesson 1',
        },
      ),
    ).toEqual([
      'Dasbor',
      'Kursus',
      'DevOps Essentials',
      'Tugas',
      'Tugas Docker Fundamentals - Lesson 1',
    ])
  })
})
