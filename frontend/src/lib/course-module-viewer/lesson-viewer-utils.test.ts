import { describe, expect, it } from 'vitest'

import type { IModulesDetail, LessonDetailItem } from '@/lib/types/course'
import type { LessonDetailAssignment } from '@/lib/types/lesson'

import { isModuleComplete, moduleProgress } from './lesson-viewer-utils'

const moduleFixture = {
  uid: 'module-1',
  title: 'Modul 1',
  lessons: [{ uid: 'lesson-1' }, { uid: 'lesson-2' }] as LessonDetailItem[],
} as unknown as IModulesDetail

const assignments = new Map<string, LessonDetailAssignment>([
  ['lesson-1', { uid: 'assignment-1' } as LessonDetailAssignment],
  ['lesson-2', { uid: 'assignment-2' } as LessonDetailAssignment],
])

describe('moduleProgress', () => {
  it('does not count unpublished work as complete', () => {
    const progress = moduleProgress(
      moduleFixture,
      new Set(['lesson-1']),
      assignments,
      new Set(),
    )

    expect(progress).toEqual({ completedCount: 1, totalCount: 4 })
    expect(isModuleComplete(moduleFixture, new Set(['lesson-1']), assignments, new Set())).toBe(false)
  })

  it('counts an assignment after its menu is opened or it is submitted', () => {
    const progress = moduleProgress(
      moduleFixture,
      new Set(['lesson-1']),
      assignments,
      new Set(['assignment-1']),
    )

    expect(progress).toEqual({ completedCount: 2, totalCount: 4 })
  })

  it('marks the module complete when every lesson is read and every task submitted', () => {
    const progress = moduleProgress(
      moduleFixture,
      new Set(['lesson-1', 'lesson-2']),
      assignments,
      new Set(['assignment-1', 'assignment-2']),
    )

    expect(progress).toEqual({ completedCount: 4, totalCount: 4 })
    expect(
      isModuleComplete(
        moduleFixture,
        new Set(['lesson-1', 'lesson-2']),
        assignments,
        new Set(['assignment-1', 'assignment-2']),
      ),
    ).toBe(true)
  })
})
