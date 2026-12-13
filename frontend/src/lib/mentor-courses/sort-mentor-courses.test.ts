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
  it('menaruh kursus terbit yang diajar paling awal, DRAFT yang diajar sebelum DRAFT lain, dan DRAFT lain paling akhir', () => {
    const otherPublished = course('other', {
      mentors: [{ uid: 'mentor-2' } as CourseMentor],
    })
    const ownDraft = course('draft-own', {
      status: 'DRAFT',
      is_published: false,
      mentors: [{ uid: MENTOR_UID } as CourseMentor],
    })
    const otherDraft = course('draft-other', {
      status: 'DRAFT',
      is_published: false,
      mentors: [{ uid: 'mentor-2' } as CourseMentor],
    })
    const ownPublished = course('own', {
      mentors: [{ uid: MENTOR_UID } as CourseMentor],
    })

    const sorted = sortMentorCourses(
      [otherDraft, ownDraft, otherPublished, ownPublished],
      MENTOR_UID,
    )

    expect(sorted.map((item) => item.uid)).toEqual([
      'own',
      'other',
      'draft-own',
      'draft-other',
    ])
  })
})
