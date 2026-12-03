import { CheckCircle2, ChevronDown, Circle, ClipboardList } from 'lucide-react'
import { Link } from 'react-router-dom'

import { cn } from '@/lib/utils'
import type { IModulesDetail } from '@/lib/types/course'
import type { LessonDetailAssignment } from '@/lib/types/lesson'
import type { CourseViewerPane } from '@/lib/lesson-assignment/types'
import { formatLearningProgress } from '@/lib/learning/progress'
import { ROUTES } from '@/lib/routes'

import { getLessonIcon, isModuleComplete, type LessonThemeMode, moduleProgress } from '@/lib/course-module-viewer/lesson-viewer-utils'

type LessonSidebarPanelProps = {
  modules: IModulesDetail[]
  courseUid: string
  courseTitle: string
  activeModuleId?: string
  activeLessonId: string | null
  activePane?: CourseViewerPane
  assignmentByLessonUid?: ReadonlyMap<string, LessonDetailAssignment>
  readLessonIds: ReadonlySet<string>
  submittedAssignmentIds?: ReadonlySet<string>
  completedAssignmentIds?: ReadonlySet<string>
  progressPercent: number
  expandedModules: Set<string>
  theme: LessonThemeMode
  onToggleModule: (moduleId: string) => void
  onSelectLesson: (lessonId: string, moduleId: string) => void
  onSelectAssignment?: (lessonId: string, moduleId: string) => void
}

export function LessonSidebarPanel({
  modules,
  courseUid,
  courseTitle,
  activeModuleId,
  activeLessonId,
  activePane,
  assignmentByLessonUid,
  readLessonIds,
  submittedAssignmentIds,
  completedAssignmentIds,
  progressPercent,
  expandedModules,
  theme,
  onToggleModule,
  onSelectLesson,
  onSelectAssignment,
}: LessonSidebarPanelProps) {
  const isDark = theme === 'dark'
  const isAssignmentPane = activePane === 'assignment' || activePane === 'assignment-detail' || activePane === 'assignment-work'

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn('border-b px-4 py-4 sm:px-5 sm:py-5', isDark ? 'border-zinc-800' : 'border-line-light')}>
        <h2 className={cn('truncate text-base font-semibold', isDark ? 'text-zinc-50' : 'text-ink-900')}>
          <Link
            to={ROUTES.courseLessons(courseUid)}
            title="Lihat daftar semua materi"
            className={cn('transition', isDark ? 'hover:text-white' : 'hover:text-primary')}
          >
            {courseTitle}
          </Link>
        </h2>
      </div>

      <div className={cn('border-b px-4 py-3 sm:px-5 sm:py-4', isDark ? 'border-zinc-800' : 'border-line-light')}>
        <div className="flex items-center justify-between gap-3">
          <p className={cn('text-sm font-medium', isDark ? 'text-zinc-300' : 'text-ink-600')}>Progress belajar</p>
          <span className="text-sm font-semibold text-primary tabular-nums">{formatLearningProgress(progressPercent)}%</span>
        </div>
        <div className={cn('mt-3 h-1.5 overflow-hidden rounded-full', isDark ? 'bg-zinc-800' : 'bg-muted')}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>

      <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-2 py-2 sm:px-3 sm:py-3">
        {modules.map((mod) => {
          const isExpanded = expandedModules.has(mod.uid)
          const progress = moduleProgress(
            mod,
            readLessonIds,
            assignmentByLessonUid,
            completedAssignmentIds,
          )
          const moduleDone = isModuleComplete(
            mod,
            readLessonIds,
            assignmentByLessonUid,
            completedAssignmentIds,
          )
          const isCurrentModule = activeModuleId === mod.uid

          return (
            <section
              key={mod.uid}
              className={cn(
                'border-b py-2 last:border-b-0 transition-colors duration-200 ease-in-out',
                isDark ? 'border-zinc-800' : 'border-line-light',
                isCurrentModule && (isDark ? 'bg-zinc-800/60' : 'bg-paper-paper'),
              )}>
              <button
                type="button"
                onClick={() => onToggleModule(mod.uid)}
                aria-expanded={isExpanded}
                className={cn(
                  'flex w-full items-start gap-3 rounded-md px-3 py-3 text-left transition-colors duration-200 ease-in-out',
                  isDark ? 'hover:bg-zinc-800' : 'hover:bg-paper-paper',
                )}>
                <ChevronDown
                  aria-hidden
                  className={cn(
                    'mt-1 h-4 w-4 shrink-0 transition-transform duration-200 ease-in-out',
                    isExpanded
                      ? cn('rotate-0', isDark ? 'text-zinc-200' : 'text-ink-700')
                      : cn('-rotate-90', isDark ? 'text-zinc-400' : 'text-ink-400'),
                  )}
                />
                <span className="flex min-w-0 flex-1 items-start gap-2">
                  <span className={cn('min-w-0 text-sm font-semibold leading-6', isDark ? 'text-zinc-100' : 'text-ink-900')}>
                    {mod.title}
                  </span>
                </span>
                <span
                  className={cn(
                    'shrink-0 text-xs font-medium tabular-nums',
                    moduleDone ? 'font-semibold text-primary' : isDark ? 'text-zinc-400' : 'text-ink-500',
                  )}
                  aria-label={
                    moduleDone
                      ? `Modul selesai, ${progress.completedCount} dari ${progress.totalCount} materi & tugas`
                      : `${progress.completedCount} dari ${progress.totalCount} materi & tugas selesai`
                  }>
                  {progress.completedCount}/{progress.totalCount}
                </span>
              </button>

              <div
                className={cn(
                  'grid transition-all duration-300 ease-in-out',
                  isExpanded
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] pointer-events-none opacity-0',
                )}
              >
                <div className="overflow-hidden">
                  <div className={cn('ml-6 border-l pb-2 pl-4', isDark ? 'border-zinc-700' : 'border-line-light')}>
                    {(mod.lessons ?? []).map((lesson, lessonIndex) => {
                      const isLessonActive = lesson.uid === activeLessonId && !isAssignmentPane
                      const isDone = readLessonIds.has(lesson.uid)
                      const LessonIcon = getLessonIcon(lesson.content_type)
                      const assignment = assignmentByLessonUid?.get(lesson.uid)
                      const isAssignmentActive = Boolean(assignment) && lesson.uid === activeLessonId && isAssignmentPane
                      const isAssignmentSubmitted = Boolean(
                        assignment && (
                          submittedAssignmentIds?.has(assignment.uid) ||
                          submittedAssignmentIds?.has(lesson.uid)
                        )
                      )

                      return (
                        <div key={lesson.uid}>
                          <button
                            type="button"
                            onClick={() => onSelectLesson(lesson.uid, mod.uid)}
                            className={cn(
                              'relative flex w-full items-start gap-3 px-3 py-2 text-left text-sm leading-6 transition',
                              isLessonActive
                                ? isDark
                                  ? 'bg-zinc-800 font-semibold text-zinc-50'
                                  : 'bg-paper-paper font-semibold text-ink-900'
                                : isDark
                                  ? 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                                  : 'text-ink-500 hover:bg-paper-paper hover:text-ink-900',
                            )}>
                            <span
                              className={cn(
                                'absolute -left-[23px] top-3 flex h-3.5 w-3.5 items-center justify-center',
                                isDark ? (isCurrentModule ? 'bg-zinc-800' : 'bg-zinc-900') : isCurrentModule ? 'bg-paper-paper' : 'bg-paper-white',
                              )}>
                              {isDone ? (
                                <CheckCircle2 aria-hidden className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <Circle
                                  aria-hidden
                                  className={cn('h-2.5 w-2.5', isDark ? 'fill-muted-foreground text-muted-foreground' : 'fill-ink-400 text-ink-400')}
                                />
                              )}
                            </span>
                            <LessonIcon
                              aria-hidden
                              className={cn('mt-1 h-4 w-4 shrink-0', isLessonActive ? 'text-primary' : isDark ? 'text-zinc-500' : 'text-ink-400')}
                            />
                            <span className="min-w-0 flex-1">{lesson.title}</span>
                            <span className="sr-only">Lesson {lessonIndex + 1}</span>
                          </button>
                          {assignment ? (
                            <button
                              type="button"
                              onClick={() => onSelectAssignment?.(lesson.uid, mod.uid)}
                              aria-current={isAssignmentActive ? 'page' : undefined}
                              className={cn(
                                'relative flex w-full items-start gap-3 px-3 py-2 text-left text-sm leading-6 transition',
                                isAssignmentActive
                                  ? isDark
                                    ? 'bg-zinc-800 font-semibold text-zinc-50'
                                    : 'bg-paper-paper font-semibold text-ink-900'
                                  : isDark
                                    ? 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                                    : 'text-ink-500 hover:bg-paper-paper hover:text-ink-900',
                              )}>
                              <span
                                className={cn(
                                  'absolute -left-[23px] top-3 flex h-3.5 w-3.5 items-center justify-center',
                                  isDark ? (isCurrentModule ? 'bg-zinc-800' : 'bg-zinc-900') : isCurrentModule ? 'bg-paper-paper' : 'bg-paper-white',
                                )}>
                                {isAssignmentSubmitted ? (
                                  <CheckCircle2 aria-hidden className="h-3.5 w-3.5 text-primary" />
                                ) : (
                                  <Circle
                                    aria-hidden
                                    className={cn('h-2.5 w-2.5', isDark ? 'fill-muted-foreground text-muted-foreground' : 'fill-ink-400 text-ink-400')}
                                  />
                                )}
                              </span>
                              <ClipboardList
                                aria-hidden
                                className={cn('mt-1 h-4 w-4 shrink-0', isAssignmentActive ? 'text-primary' : isDark ? 'text-zinc-500' : 'text-ink-400')}
                              />
                              <span className="min-w-0 flex-1">{assignment.title}</span>
                              <span className="sr-only">Tugas {lesson.title}</span>
                            </button>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
