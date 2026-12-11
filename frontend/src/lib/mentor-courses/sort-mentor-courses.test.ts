import { describe, expect, it } from 'vitest'

import type { ICourseItem } from '@/lib/types/course'
import { sortMentorCourses } from './sort-mentor-courses'

const MENTOR_UID = 'mentor-1'

type CourseMentor = NonNullable<ICourseItem['mentors']>[number]

function course(uid: string, input: Partial<ICourseItem>): ICourseItem {
  return {
    uid,
    title: uid,
    status: 'ACTIVE',
    is_published: true,
    ...input,
  } as ICourseItem
}

describe('sortMentorCourses', () => {
  it('menaruh kursus terbit yang diajar paling awal dan DRAFT paling akhir', () => {
    const otherPublished = course('other', {
      mentors: [{ uid: 'mentor-2' } as CourseMentor],
    })
    const ownDraft = course('draft', {
      status: 'DRAFT',
      is_published: false,
      mentors: [{ uid: MENTOR_UID } as CourseMentor],
    })
    const ownPublished = course('own', {
      mentors: [{ uid: MENTOR_UID } as CourseMentor],
    })

    const sorted = sortMentorCourses([otherPublished, ownDraft, ownPublished], MENTOR_UID)

    expect(sorted.map((item) => item.uid)).toEqual(['own', 'other', 'draft'])
  })
})
