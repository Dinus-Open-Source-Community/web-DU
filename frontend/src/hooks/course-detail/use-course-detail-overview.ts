import { useQuery } from '@tanstack/react-query'

import { courseKeys } from '@/hooks/query-keys'
import { fetchAllCourseAssignments } from '@/services/course-assignments'

const OVERVIEW_ASSIGNMENTS_PARAMS = { page: 1, per_page: 100, scope: 'all' } as const

export function useCourseDetailOverviewAssignments(courseUid: string, enabled: boolean) {
  const query = useQuery({
    queryKey: courseKeys.assignments(courseUid, OVERVIEW_ASSIGNMENTS_PARAMS),
    queryFn: () => fetchAllCourseAssignments(courseUid),
    enabled: enabled && Boolean(courseUid),
    staleTime: 60_000,
    retry: false,
  })

  return {
    assignments: query.data?.assignments ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
  }
}
