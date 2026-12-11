import { useMemo } from 'react'

import { useAuth } from '@/providers/auth-provider'
import { useAdminCourses } from '@/hooks/use-course'
import {
  isMentorAssignedCourse,
  sortMentorCourses,
} from '@/lib/mentor-courses/sort-mentor-courses'

export function useMentorCourses() {
  const { profile, isLoading: isProfileLoading } = useAuth()
  const mentorUid = profile?.uid ?? ''
  // Staff endpoint: mentor mendapat katalog ACTIVE + kursus yang diajar (incl. DRAFT).
  const coursesQuery = useAdminCourses(undefined, {
    enabled: Boolean(mentorUid),
    all: true,
  })

  const courses = useMemo(
    () => sortMentorCourses(coursesQuery.data?.courses ?? [], mentorUid),
    [coursesQuery.data?.courses, mentorUid],
  )

  const assignedCourseUids = useMemo(
    () =>
      new Set(
        courses
          .filter((course) => isMentorAssignedCourse(course, mentorUid))
          .map((course) => course.uid),
      ),
    [courses, mentorUid],
  )

  return {
    courses,
    assignedCourseUids,
    error: coursesQuery.error,
    isError: coursesQuery.isError,
    isLoading: isProfileLoading || coursesQuery.isLoading,
    refetch: coursesQuery.refetch,
  }
}
