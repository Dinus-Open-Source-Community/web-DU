import { isCoursePublished } from '@/lib/course-detail/publish-state'
import type { ICourseItem } from '@/lib/types/course'

export function isMentorAssignedCourse(course: ICourseItem, mentorUid: string): boolean {
  if (!mentorUid) return false
  return course.mentors?.some((mentor) => mentor.uid === mentorUid) ?? false
}

function isDraftCourse(course: ICourseItem): boolean {
  return (course.status ?? '').trim().toUpperCase() === 'DRAFT'
}

/**
 * Urutan daftar kursus mentor:
 * 1. Terbit dan diajar mentor
 * 2. Terbit lainnya
 * 3. Status lain (arsip)
 * 4. DRAFT paling akhir
 */
export function sortMentorCourses(
  courses: readonly ICourseItem[],
  mentorUid: string,
): ICourseItem[] {
  const rank = (course: ICourseItem) => {
    const published = isCoursePublished(course)
    const assigned = isMentorAssignedCourse(course, mentorUid)

    if (published && assigned) return 0
    if (published) return 1
    if (isDraftCourse(course)) return 3
    return 2
  }

  return [...courses].sort((left, right) => rank(left) - rank(right))
}
