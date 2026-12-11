import { useMemo } from 'react'
import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query'
import type { IQueryParamsPayload } from '@/services/api-path'
import type { ICourseItem, IMentorCourseStudent, LessonDetailItem } from '@/lib/types/course'
import {
  applyResolvedImagesToCourseDetail,
  applyResolvedImagesToCourseItem,
  applyResolvedImagesToCourseMentors,
  applyResolvedImagesToCourseStudents,
  collectCourseDetailImageReferences,
  collectCourseListImageReferences,
  collectCourseMentorsImageReferences,
  collectCourseStudentsImageReferences,
  collectManagedUsersListImageReferences,
} from '@/lib/files'
import { useProtectedFileMap } from '@/hooks/files/use-protected-file-map'
import { normalizeAvatarDisplayUrl } from '@/lib/files/avatar-display-url'
import {
  fetchAdminCourses,
  fetchAllAdminCourses,
  fetchAdminCourseByUid,
  fetchCourseByUid,
  fetchCourseCandidateStudents,
  fetchCourseCategories,
  fetchCourseCategoryByUid,
  fetchCourses,
  fetchCourseProgress,
  fetchCourseStudents,
  fetchAllCourseStudents,
  fetchCourseMentors,
  fetchCourseTypes,
  stripLessonsFromModules,
} from '@/services/course'
import { fetchLessonsByModuleUid } from '@/services/lessons'
import { courseKeys, lessonKeys } from './query-keys'
import { useModulesByCourse } from './use-modules'

type UseCoursesOptions = {
  enabled?: boolean
  /** Ambil seluruh halaman list, bukan hanya halaman pertama. */
  all?: boolean
}

export function useCourses(
  params?: IQueryParamsPayload,
  options: UseCoursesOptions = {},
) {
  const query = useQuery({
    queryKey: courseKeys.list(params),
    queryFn: () => fetchCourses(params),
    enabled: options.enabled,
  })

  const imageReferences = useMemo(
    () => collectCourseListImageReferences(query.data?.courses),
    [query.data?.courses],
  )

  const fileMap = useProtectedFileMap(imageReferences, {
    enabled: query.isSuccess && imageReferences.length > 0,
  })
  const data = useMemo(() => {
    if (!query.data) return undefined
    return {
      ...query.data,
      courses: query.data.courses.map((course) =>
        applyResolvedImagesToCourseItem(course, fileMap.getDisplayUrl),
      ),
    }
  }, [fileMap, query.data])

  return {
    ...query,
    data,
    isResolvingImages: fileMap.isLoading || fileMap.isFetching,
  }
}

/** Staff course list (admin: all statuses incl. DRAFT; mentor: catalog + assigned). */
export function useAdminCourses(
  params?: IQueryParamsPayload,
  options: UseCoursesOptions = {},
) {
  const query = useQuery({
    queryKey: courseKeys.adminList(options.all ? { ...params, all: true } : params),
    queryFn: () =>
      options.all ? fetchAllAdminCourses(params) : fetchAdminCourses(params),
    enabled: options.enabled,
  })

  const imageReferences = useMemo(
    () => collectCourseListImageReferences(query.data?.courses),
    [query.data?.courses],
  )

  const fileMap = useProtectedFileMap(imageReferences, {
    enabled: query.isSuccess && imageReferences.length > 0,
  })
  const data = useMemo(() => {
    if (!query.data) return undefined
    return {
      ...query.data,
      courses: query.data.courses.map((course) =>
        applyResolvedImagesToCourseItem(course, fileMap.getDisplayUrl),
      ),
    }
  }, [fileMap, query.data])

  return {
    ...query,
    data,
    isResolvingImages: fileMap.isLoading || fileMap.isFetching,
  }
}

export function useInfiniteCourses(
  params?: IQueryParamsPayload,
  options: UseCoursesOptions = {},
) {
  const query = useInfiniteQuery({
    queryKey: courseKeys.infiniteList(params),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchCourses({ ...params, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.total_pages
        ? lastPage.meta.current_page + 1
        : undefined,
    enabled: options.enabled,
  })

  const courses = useMemo(() => {
    const seen = new Set<string>()
    const list: ICourseItem[] = []
    for (const page of query.data?.pages ?? []) {
      for (const course of page.courses ?? []) {
        if (seen.has(course.uid)) continue
        seen.add(course.uid)
        list.push(course)
      }
    }
    return list
  }, [query.data?.pages])

  const imageReferences = useMemo(
    () => collectCourseListImageReferences(courses),
    [courses],
  )

  const fileMap = useProtectedFileMap(imageReferences, {
    enabled: query.isSuccess && imageReferences.length > 0,
  })

  const resolvedCourses = useMemo(
    () => courses.map((course) => applyResolvedImagesToCourseItem(course, fileMap.getDisplayUrl)),
    [courses, fileMap.getDisplayUrl],
  )

  return {
    ...query,
    courses: resolvedCourses,
    isResolvingImages: fileMap.isLoading || fileMap.isFetching,
  }
}

export function useCourseDetail(
  uid: string,
  options: { enabled?: boolean; staff?: boolean } = {},
) {
  const staff = options.staff ?? false
  const query = useQuery({
    queryKey: staff ? courseKeys.staffDetail(uid) : courseKeys.detail(uid),
    enabled: options.enabled ?? !!uid,
    queryFn: () => (staff ? fetchAdminCourseByUid(uid) : fetchCourseByUid(uid)),
  })

  const imageReferences = useMemo(
    () => collectCourseDetailImageReferences(query.data),
    [query.data],
  )

  const fileMap = useProtectedFileMap(imageReferences, {
    enabled: query.isSuccess && imageReferences.length > 0,
  })

  const data = useMemo(() => {
    if (!query.data) return undefined
    return applyResolvedImagesToCourseDetail(query.data, fileMap.getDisplayUrl)
  }, [fileMap.getDisplayUrl, query.data])

  return {
    ...query,
    data,
    isResolvingImages: fileMap.isLoading || fileMap.isFetching,
  }
}

export function useCourseCategories(params?: IQueryParamsPayload, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: courseKeys.categories(params),
    queryFn: () => fetchCourseCategories(params),
    enabled: options.enabled ?? true,
  })
}

export function useCourseCategory(uid: string) {
  return useQuery({
    queryKey: courseKeys.category(uid),
    enabled: Boolean(uid),
    queryFn: () => fetchCourseCategoryByUid(uid),
  })
}

export function useCourseTypes(params?: IQueryParamsPayload, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: courseKeys.types(params),
    queryFn: () => fetchCourseTypes(params),
    enabled: options.enabled ?? true,
  })
}

export function useCourseStudents(
  courseUid: string,
  params?: IQueryParamsPayload,
  options: { enabled?: boolean; all?: boolean } = {},
) {
  const query = useQuery({
    queryKey: options.all
      ? courseKeys.allStudents(courseUid)
      : courseKeys.students(courseUid, params),
    enabled: !!courseUid && (options.enabled ?? true),
    queryFn: () =>
      options.all
        ? fetchAllCourseStudents(courseUid)
        : fetchCourseStudents(courseUid, params),
  })

  const imageReferences = useMemo(
    () => collectCourseStudentsImageReferences(query.data),
    [query.data],
  )

  const fileMap = useProtectedFileMap(imageReferences, {
    enabled: query.isSuccess && imageReferences.length > 0,
  })

  const data = useMemo(() => {
    if (!query.data) return undefined
    return applyResolvedImagesToCourseStudents(query.data, fileMap.getDisplayUrl)
  }, [fileMap.getDisplayUrl, query.data])

  return {
    ...query,
    data,
    isResolvingImages: fileMap.isLoading || fileMap.isFetching,
  }
}

/**
 * Peserta kursus bertahap (infinite) untuk daftar panjang seperti sidebar
 * pengumpulan. Backend `/courses/:id/students` mendukung `page`/`per_page`
 * (maks 100) dan `search` (nama/email).
 */
export function useInfiniteCourseStudents(
  courseUid: string,
  options: { search?: string; perPage?: number; enabled?: boolean } = {},
) {
  const perPage = options.perPage ?? 20
  const search = options.search?.trim() ?? ''
  const fallbackMeta = {
    current_page: 1,
    per_page: perPage,
    total: 0,
    total_pages: 1,
  }
  const query = useInfiniteQuery({
    queryKey: courseKeys.infiniteStudents(courseUid, {
      search: search || undefined,
      per_page: perPage,
    }),
    enabled: Boolean(courseUid) && (options.enabled ?? true),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchCourseStudents(courseUid, {
        page: pageParam,
        per_page: perPage,
        ...(search ? { search } : {}),
      }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.total_pages
        ? lastPage.meta.current_page + 1
        : undefined,
  })

  const enrollments = useMemo(() => {
    const seen = new Set<string>()
    const list: IMentorCourseStudent[] = []
    for (const page of query.data?.pages ?? []) {
      for (const student of page.enrollments ?? []) {
        if (seen.has(student.enrollment_uid)) continue
        seen.add(student.enrollment_uid)
        list.push(student)
      }
    }
    return list
  }, [query.data?.pages])

  const meta = query.data?.pages[0]?.meta ?? fallbackMeta

  const imageReferences = useMemo(
    () => collectCourseStudentsImageReferences({ enrollments, meta }),
    [enrollments, meta],
  )

  const fileMap = useProtectedFileMap(imageReferences, {
    enabled: query.isSuccess && imageReferences.length > 0,
  })

  const resolvedEnrollments = useMemo(
    () =>
      applyResolvedImagesToCourseStudents(
        { enrollments, meta },
        fileMap.getDisplayUrl,
      ).enrollments ?? [],
    [enrollments, fileMap.getDisplayUrl, meta],
  )

  return {
    ...query,
    enrollments: resolvedEnrollments,
    total: meta.total,
  }
}

export function useCourseCandidateStudents(courseUid: string, params: IQueryParamsPayload = {}, options: { enabled?: boolean } = {}) {
  const query = useQuery({
    queryKey: courseKeys.candidateStudents(courseUid, params),
    enabled: !!courseUid && (options.enabled ?? true),
    queryFn: () => fetchCourseCandidateStudents(courseUid, params),
  })

  const imageReferences = useMemo(
    () => collectManagedUsersListImageReferences(query.data?.users),
    [query.data?.users],
  )

  const fileMap = useProtectedFileMap(imageReferences, {
    enabled: query.isSuccess && imageReferences.length > 0,
  })

  const data = useMemo(() => {
    if (!query.data) return undefined
    return {
      ...query.data,
      users: query.data.users.map((user) => ({
        ...user,
        avatar_url:
          (user.avatar_url
            ? fileMap.getDisplayUrl(normalizeAvatarDisplayUrl(user.avatar_url))
            : undefined) || user.avatar_url,
      })),
    }
  }, [fileMap, query.data])

  return {
    ...query,
    data,
    isResolvingImages: fileMap.isLoading || fileMap.isFetching,
  }
}

export function useCourseMentors(courseUid: string, params?: IQueryParamsPayload) {
  const query = useQuery({
    queryKey: courseKeys.mentors(courseUid, params),
    enabled: !!courseUid,
    queryFn: () => fetchCourseMentors(courseUid, params),
  })

  const imageReferences = useMemo(
    () => collectCourseMentorsImageReferences(query.data),
    [query.data],
  )

  const fileMap = useProtectedFileMap(imageReferences, {
    enabled: query.isSuccess && imageReferences.length > 0,
  })

  const data = useMemo(() => {
    if (!query.data) return undefined
    return applyResolvedImagesToCourseMentors(query.data, fileMap.getDisplayUrl)
  }, [fileMap.getDisplayUrl, query.data])

  return {
    ...query,
    data,
    isResolvingImages: fileMap.isLoading || fileMap.isFetching,
  }
}

export function useCourseProgress(courseUid: string, enabled = true) {
  return useQuery({
    queryKey: courseKeys.progress(courseUid),
    enabled: !!courseUid && enabled,
    queryFn: () => fetchCourseProgress(courseUid),
  })
}

export function useCourseDetailWithCategories(uid: string) {
  const courseDetail = useCourseDetail(uid)
  const courseCategories = useCourseCategory(courseDetail.data?.category.uid ?? '')
  const categoryUid = courseDetail.data?.category.uid
  const popularCourses = useCourses({
    course_category_id: categoryUid,
    per_page: 5,
    status: 'ACTIVE',
  })

  const isLoading =
    courseDetail.isLoading || courseCategories.isLoading || popularCourses.isLoading
  const error = courseDetail.error || courseCategories.error || popularCourses.error

  return {
    courseDetail,
    courseCategories,
    popularCourses,
    isLoading,
    error,
  }
}

export function useCourseDetailAdminAndMentor(
  uid: string,
  options: { includeStudents?: boolean } = {},
) {
  const includeStudents = options.includeStudents ?? true
  const courseDetail = useQuery({
    queryKey: courseKeys.detail(uid),
    enabled: !!uid,
    queryFn: () => fetchAdminCourseByUid(uid),
  })
  const userCourse = useCourseStudents(uid, undefined, {
    enabled: includeStudents,
  })
  // Satu sumber modul untuk seluruh halaman detail (Ringkasan, Kurikulum,
  // Tugas). Diambil lengkap supaya KPI dan daftar lesson tidak terpotong, lalu
  // dipakai bersama lewat query key yang sama agar tidak ada request ganda.
  const moduleCourse = useModulesByCourse(uid, { page: 1, per_page: 100 })

  const isLoading =
    courseDetail.isLoading ||
    (includeStudents && userCourse.isLoading) ||
    moduleCourse.isLoading
  const error = courseDetail.error || userCourse.error || moduleCourse.error

  return {
    courseDetail,
    userCourse,
    moduleCourse,
    isLoading,
    error,
  }
}

export function useCombinedCourseCategoriesAndTypes(params?: IQueryParamsPayload) {
  const courseCategoriesQuery = useCourseCategories(params)
  const courseTypesQuery = useCourseTypes(params)
  const courseList = useCourses(params)

  const isLoading =
    courseCategoriesQuery.isLoading ||
    courseTypesQuery.isLoading ||
    courseList.isLoading
  const error =
    courseCategoriesQuery.error || courseTypesQuery.error || courseList.error

  return {
    courseCategories: courseCategoriesQuery.data,
    courseTypes: courseTypesQuery.data,
    courses: courseList.data,
    isLoading,
    error,
  }
}

export function useCourseEditModules(courseUid: string) {
  const courseDetail = useQuery({
    queryKey: courseKeys.detail(courseUid),
    enabled: !!courseUid,
    queryFn: () => fetchAdminCourseByUid(courseUid),
  })
  const modulesQuery = useModulesByCourse(courseUid, { per_page: 100 })

  const modules = useMemo(
    () => modulesQuery.data?.modules ?? [],
    [modulesQuery.data?.modules],
  )

  const isLoading = courseDetail.isLoading || modulesQuery.isLoading
  const error = courseDetail.error || modulesQuery.error

  return {
    courseDetail,
    modules,
    isLoading,
    error,
  }
}

export function useCourseEditData(courseUid: string, options: { loadLessons?: boolean } = {}) {
  const courseDetail = useCourseDetail(courseUid)
  const modulesQuery = useModulesByCourse(courseUid, { per_page: 100 })
  const loadLessons = options.loadLessons ?? true

  const moduleList = useMemo(() => modulesQuery.data?.modules ?? [], [modulesQuery.data?.modules])
  const moduleUids = useMemo(
    () => moduleList.map((module) => module.uid).filter(Boolean),
    [moduleList],
  )

  const lessonQueries = useQueries({
    queries: moduleUids.map((moduleUid) => ({
      queryKey: lessonKeys.byModule(moduleUid, { per_page: 100 }),
      queryFn: () => fetchLessonsByModuleUid(moduleUid, { per_page: 100 }),
      enabled: loadLessons && Boolean(courseUid) && modulesQuery.isSuccess && !!moduleUid,
    })),
  })

  const lessonsByModule = useMemo(() => {
    const result: Record<string, LessonDetailItem[]> = {}
    moduleUids.forEach((moduleUid, index) => {
      result[moduleUid] = lessonQueries[index]?.data?.lessons ?? []
    })
    return result
  }, [moduleUids, lessonQueries])

  const modules = useMemo(() => stripLessonsFromModules(moduleList), [moduleList])

  const isLoadingLessons = lessonQueries.some((query) => query.isLoading)
  const isLoading =
    courseDetail.isLoading || modulesQuery.isLoading || (loadLessons && isLoadingLessons)
  const error =
    courseDetail.error ||
    modulesQuery.error ||
    lessonQueries.find((query) => query.error)?.error

  return {
    courseDetail,
    modules,
    lessonsByModule,
    isLoading,
    error,
  }
}

export function useCourseWithModules(courseUid: string) {
  const editData = useCourseEditData(courseUid)

  const modulesWithLessons = useMemo(
    () =>
      editData.modules.map((module) => ({
        ...module,
        lessons: editData.lessonsByModule[module.uid] ?? [],
      })),
    [editData.modules, editData.lessonsByModule],
  )

  const modulesData = useMemo(() => {
    if (editData.isLoading) return undefined
    return {
      modules: modulesWithLessons,
      meta: {
        current_page: 1,
        per_page: Math.max(modulesWithLessons.length, 1),
        total: modulesWithLessons.length,
        total_pages: 1,
      },
    }
  }, [editData.isLoading, modulesWithLessons])

  return {
    courseDetail: editData.courseDetail,
    modules: {
      data: modulesData,
      isLoading: editData.isLoading,
      error: editData.error,
      isSuccess:
        editData.courseDetail.isSuccess && !editData.isLoading && !editData.error,
    },
    lessonsByModule: editData.lessonsByModule,
    isLoading: editData.isLoading,
    error: editData.error,
  }
}

export function useCreateOrEditModuleAndLesson(uid: string, moduleId: string) {
  const courseDetail = useCourseDetail(uid)
  const modules = useModulesByCourse(uid, { per_page: 100 })
  const lessons = useQueries({
    queries: [
      {
        queryKey: ['lessons', 'module', moduleId, { per_page: 100 }],
        queryFn: () => fetchLessonsByModuleUid(moduleId, { per_page: 100 }),
        enabled: !!moduleId,
      },
    ],
  })[0]

  const isLoading =
    courseDetail.isLoading || modules.isLoading || lessons.isLoading
  const error = courseDetail.error || modules.error || lessons.error

  return {
    courseDetail,
    modules,
    lesson: lessons,
    isLoading,
    error,
  }
}
