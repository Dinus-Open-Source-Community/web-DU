import '@/styles/tiptap-editor.css'

import { LessonAssignmentDetailPage } from '../module-viewer/assignment/LessonAssignmentDetailPage'
import { LessonAssignmentOverview } from '../module-viewer/assignment/LessonAssignmentOverview'
import { LessonAssignmentWork } from '../module-viewer/assignment/LessonAssignmentWork'
import { LessonContent } from '../module-viewer/LessonContent'
import { LessonFooter } from '../module-viewer/LessonFooter'
import { LessonSearchDialog } from '../module-viewer/LessonSearchDialog'
import { LessonSidebar } from '../module-viewer/LessonSidebar'
import { LessonViewerHeader } from '../module-viewer/LessonViewerHeader'
import { LessonAssignmentSkeleton } from '../module-viewer/LessonViewerSkeleton'
import { lessonViewerSurfaceClassName } from '@/lib/course-module-viewer/lesson-viewer-surface'
import { cn } from '@/lib/utils'
import type { CourseModuleViewerShellProps } from '@/lib/course-module-viewer/course-module-viewer-view-model'

export type { CourseModulePreviewVariant } from '@/lib/course-module-viewer/navigation'

export function CourseModulePreview({ view }: CourseModuleViewerShellProps) {
  const {
    backHref,
    courseUid,
    courseTitle,
    theme,
    modulesState,
    effectiveActiveLessonId,
    activeEntry,
    displayedLesson,
    isLessonLoading,
    isAssignmentLoading,
    readLessonIds,
    submittedAssignmentIds,
    completedAssignmentIds,
    progressPercent,
    effectiveExpandedModules,
    isRightSidebarOpen,
    isMobileSidebarOpen,
    isLocalSearchOpen,
    searchQuery,
    filteredSearchItems,
    localSearchInputRef,
    assignmentState,
    assignmentByLessonUid,
    isAssignmentReadOnly,
    viewerPane,
    footerActiveTitle,
    footerPreviousAction,
    footerNextAction,
    isContentShifted,
    showFooter,
    showLessonContent,
    showAssignmentOverview,
    showAssignmentDetail,
    showAssignmentWork,
    onOpenSearch,
    onOpenModules,
    onToggleSidebar,
    onMobileSidebarOpenChange,
    onToggleModule,
    onSelectLesson,
    onSelectAssignment,
    onSearchQueryChange,
    onCloseSearch,
    onViewerPaneChange,
    onSubmitAssignment,
  } = view

  return (
    <section
      className={cn(
        lessonViewerSurfaceClassName,
        'relative min-h-dvh overflow-hidden bg-background text-foreground',
      )}
      data-lesson-theme={theme}
    >
      <LessonViewerHeader
        backHref={backHref}
        theme={theme}
        onOpenSearch={onOpenSearch}
        onOpenModules={onOpenModules}
      />

      <div
        className={cn(
          'transition-[margin-left] duration-300 ease-in-out',
          isContentShifted && 'lg:ml-[348px]',
        )}>
        {showLessonContent ? (
          <LessonContent
            lesson={displayedLesson}
            theme={theme}
            isLoading={isLessonLoading}
            loadingType={activeEntry?.lesson.content_type}
          />
        ) : null}

        {isAssignmentLoading ? (
          <LessonAssignmentSkeleton
            theme={theme}
            pane={viewerPane as 'assignment' | 'assignment-detail' | 'assignment-work'}
            taskType={displayedLesson?.assignment?.task_type}
          />
        ) : null}

        {showAssignmentOverview && assignmentState.assignment && displayedLesson ? (
          <LessonAssignmentOverview
            lesson={displayedLesson}
            assignment={assignmentState.assignment}
            submission={assignmentState.submission}
            submissionAttempts={assignmentState.submissionAttempts}
            submissionMaxAttempts={assignmentState.submissionMaxAttempts}
            canStart={assignmentState.canStart}
            submissionBlockReason={assignmentState.submissionBlockReason}
            theme={theme}
            readOnly={isAssignmentReadOnly}
            onStart={() => onViewerPaneChange('assignment-work')}
            onViewDetail={() => onViewerPaneChange('assignment-detail')}
          />
        ) : null}

        {showAssignmentDetail &&
        assignmentState.assignment &&
        assignmentState.submission &&
        displayedLesson ? (
          <LessonAssignmentDetailPage
            assignment={assignmentState.assignment}
            submission={assignmentState.submission}
            phase={assignmentState.phase}
            quizReview={assignmentState.quizReview}
            theme={theme}
            onBack={() => onViewerPaneChange('assignment')}
          />
        ) : null}

        {showAssignmentWork && assignmentState.assignment && displayedLesson ? (
          <LessonAssignmentWork
            lesson={displayedLesson}
            assignment={assignmentState.assignment}
            submission={assignmentState.submission}
            quiz={assignmentState.quiz}
            theme={theme}
            isSubmitting={assignmentState.isSubmitting}
            onCancel={() => onViewerPaneChange('assignment')}
            onSubmit={onSubmitAssignment}
          />
        ) : null}
      </div>

      {showFooter ? (
        <LessonFooter
          activeTitle={footerActiveTitle}
          previousAction={footerPreviousAction}
          nextAction={footerNextAction}
          theme={theme}
        />
      ) : null}

      <LessonSidebar
        modules={modulesState}
        courseUid={courseUid}
        courseTitle={courseTitle}
        activeModuleId={activeEntry?.module.uid}
        activeLessonId={effectiveActiveLessonId}
        activePane={viewerPane}
        assignmentByLessonUid={assignmentByLessonUid}
        readLessonIds={readLessonIds}
        submittedAssignmentIds={submittedAssignmentIds}
        completedAssignmentIds={completedAssignmentIds}
        progressPercent={progressPercent}
        expandedModules={effectiveExpandedModules}
        isOpen={isRightSidebarOpen}
        isMobileOpen={isMobileSidebarOpen}
        theme={theme}
        onToggleSidebar={onToggleSidebar}
        onMobileOpenChange={onMobileSidebarOpenChange}
        onToggleModule={onToggleModule}
        onSelectLesson={onSelectLesson}
        onSelectAssignment={onSelectAssignment}
      />

      <LessonSearchDialog
        open={isLocalSearchOpen}
        query={searchQuery}
        items={filteredSearchItems}
        inputRef={localSearchInputRef}
        theme={theme}
        onQueryChange={onSearchQueryChange}
        onClose={onCloseSearch}
      />

    </section>
  )
}
