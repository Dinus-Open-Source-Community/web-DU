import { Link } from 'react-router-dom'

import { EditCourseDialog } from '@/components/shared/course-form/EditCourseDialog'
import { Button } from '@/components/ui/button'
import { useCourseDetailTab } from '@/hooks/course-detail/use-course-detail-tab'
import { useCourseMentorManagement } from '@/hooks/course-detail/use-course-mentor-management'
import { CourseDetailAssignmentsTabPanel } from '@/components/shared/course-detail-manage/CourseDetailAssignmentsTabPanel'
import { manageDetailLayout } from '@/lib/course-detail/manage-detail-layout'
import { ROUTES } from '@/lib/routes'
import type { CourseDetailShellProps } from '@/lib/course-detail/course-detail-manage-view-model'
import { cn } from '@/lib/utils'
import { Tabs, TabsContent } from '../ui/tabs'
import { ConfirmDialog } from './ConfirmDialog'
import { CourseParticipantsSection } from './CourseParticipation'
import { AssignCourseMentorDialog } from './AssignCourseMentorDialog'
import { CourseMentorTable } from './CourseMentorTable'
import { CourseReviewSection } from './CourseReviewSection'
import { CourseCurriculumTab } from './CourseCurriculumTab'
import { CourseDetailManageHeader } from './course-detail-manage/CourseDetailManageHeader'
import { CourseDetailMobileActions } from './course-detail-manage/CourseDetailMobileActions'
import {
  CourseDetailNavTabs,
} from './course-detail-manage/CourseDetailNavTabs'
import { CourseDetailOverviewTab } from './course-detail-manage/CourseDetailOverviewTab'
import { AdminPageShell } from '@/components/admin/AdminPageShell'
import { useInfiniteAdminReviews } from '@/hooks/use-admin-moderation'

export function DetailCourse({ view }: CourseDetailShellProps) {
  const {
    course,
    courseUid,
    isAdmin,
    isPublished,
    isArchived,
    onArchiveClick,
    editHref,
    previewHref,
    curriculumEditNavigationState,
    modules,
    dataStudents,
    editOpen,
    onEditOpenChange,
    isConfirmOpen,
    onConfirmOpenChange,
    onEditClick,
    confirmTitle,
    confirmDescription,
    confirmLabel,
    onConfirmPublish,
    onCancelPublish,
    isDeleteConfirmOpen,
    onDeleteConfirmOpenChange,
    onDeleteClick,
    onConfirmDelete,
    onReplyReview,
    submittingReviewUid,
    editDialogSubmitting,
    onEditCourseSubmit,
    formOptions,
    assignMentorDialog,
  } = view

  const { activeTab, setActiveTab } = useCourseDetailTab({ isAdmin })
  const reviewsQuery = useInfiniteAdminReviews(courseUid, activeTab === 'review')
  const paginatedReviews = reviewsQuery.data?.pages.flatMap((page) => page.reviews) ?? []
  const reviews = paginatedReviews.length > 0 ? paginatedReviews.map((review) => ({
    uid: review.uid,
    comment: review.comment,
    created_at: review.createdAt,
    rating: review.rating,
    user: { uid: review.studentUid ?? review.uid, name: review.studentName, avatar_url: review.studentAvatar },
    replies: review.reply ? [{
      uid: `${review.uid}-reply`,
      comment: review.reply.comment,
      created_at: review.reply.createdAt,
      user: { uid: `${review.uid}-reply-author`, name: review.reply.author, avatar_url: '' },
    }] : [],
  })) : course.reviews || []

  const mentorManagement = useCourseMentorManagement({
    courseUid,
    enabled: isAdmin,
  })

  return (
    <AdminPageShell
      className={cn(
        manageDetailLayout.page,
        manageDetailLayout.pageBottomMobile,
        'animate-in fade-in duration-500',
      )}
    >
      <CourseDetailManageHeader
        course={course}
        previewHref={previewHref}
        isAdmin={isAdmin}
        isArchived={isArchived}
        onArchiveClick={onArchiveClick}
        onEditClick={onEditClick}
        onDeleteClick={isAdmin ? onDeleteClick : undefined}
      />

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as typeof activeTab)}
        className="w-full gap-4 sm:gap-6"
      >
        <CourseDetailNavTabs isAdmin={isAdmin} value={activeTab} onChange={setActiveTab} />

        <div className="min-h-[18rem] sm:min-h-[24rem]">
          <TabsContent value="overview" className="mt-0 animate-in fade-in duration-300">
            <CourseDetailOverviewTab
              course={course}
              modules={modules}
              courseUid={courseUid}
              students={dataStudents}
              isAdmin={isAdmin}
              isPublished={isPublished}
              overviewDataEnabled={activeTab === 'overview' || activeTab === 'assignments'}
              onNavigateToTab={setActiveTab}
            />
          </TabsContent>

          <TabsContent value="kurikulum" className="mt-0 animate-in fade-in duration-300">
            <CourseCurriculumTab
              modules={modules}
              editHref={editHref}
              editNavigationState={curriculumEditNavigationState}
            />
          </TabsContent>

          <TabsContent value="peserta" className="mt-0 animate-in fade-in duration-300">
            <CourseParticipantsSection
              courseUid={courseUid}
              studentsData={dataStudents}
              adminStatusLabels
              isCourseActive={isPublished}
            />
          </TabsContent>

          <TabsContent value="assignments" className="mt-0 animate-in fade-in duration-300">
            <CourseDetailAssignmentsTabPanel
              active={activeTab === 'assignments'}
              courseUid={courseUid}
              role={isAdmin ? 'admin' : 'mentor'}
              students={dataStudents}
              actions={
                <Button
                  asChild
                  type="button"
                  variant="outline"
                  className="shrink-0 rounded-sm"
                >
                  <Link to={ROUTES.dashboardMenu.courseAssignmentHub(courseUid)}>
                    Halaman tugas
                  </Link>
                </Button>
              }
            />
          </TabsContent>

          <TabsContent value="review" className="mt-0 animate-in fade-in duration-300">
            <div className={cn(manageDetailLayout.sectionCard, manageDetailLayout.sectionPadding)}>
              <CourseReviewSection
                reviews={reviews}
                isAdmin={isAdmin}
                staffShellChrome
                onReply={onReplyReview}
                submittingReviewUid={submittingReviewUid}
                hasNextPage={reviewsQuery.hasNextPage}
                isFetchingNextPage={reviewsQuery.isFetchingNextPage}
                onLoadMore={() => void reviewsQuery.fetchNextPage()}
              />
            </div>
          </TabsContent>

          {isAdmin && assignMentorDialog ? (
            <TabsContent value="mentor" className="mt-0 animate-in fade-in duration-300">
              <div className={cn(manageDetailLayout.sectionCard, manageDetailLayout.sectionPadding)}>
              <CourseMentorTable
                courseUid={courseUid}
                mentors={course.mentors || []}
                isAdmin={isAdmin}
                assignAction={<AssignCourseMentorDialog {...assignMentorDialog} />}
                pendingUnassignMentor={mentorManagement.pendingUnassignMentor}
                onRequestUnassignMentor={mentorManagement.onRequestUnassignMentor}
                onCancelUnassignMentor={mentorManagement.onCancelUnassignMentor}
                onConfirmUnassignMentor={mentorManagement.onConfirmUnassignMentor}
                unassigningMentorUid={mentorManagement.unassigningMentorUid}
              />
              </div>
            </TabsContent>
          ) : null}
        </div>
      </Tabs>

      <CourseDetailMobileActions
        previewHref={previewHref}
        isAdmin={isAdmin}
        isArchived={isArchived}
        onArchiveClick={onArchiveClick}
        onEditClick={onEditClick}
        onDeleteClick={isAdmin ? onDeleteClick : undefined}
      />

      {isAdmin ? (
        <EditCourseDialog
          open={editOpen}
          onOpenChange={onEditOpenChange}
          course={course}
          submitting={editDialogSubmitting}
          onSubmitEdit={onEditCourseSubmit}
          categories={formOptions.categories}
          courseTypes={formOptions.courseTypes}
          optionsLoading={formOptions.optionsLoading}
        />
      ) : null}

      {isConfirmOpen ? (
        <ConfirmDialog
          title={confirmTitle}
          description={confirmDescription}
          confirmLabel={confirmLabel}
          onOpenChange={onConfirmOpenChange}
          open={isConfirmOpen}
          onConfirm={onConfirmPublish}
          onCancel={onCancelPublish}
        />
      ) : null}

      {isAdmin && isDeleteConfirmOpen ? (
        <ConfirmDialog
          title="Hapus kursus?"
          description={`Kursus "${course.title}" akan dinonaktifkan (status TIDAK ACTIVE) dan tidak lagi terbit. Data kurikulum tetap tersimpan.`}
          confirmLabel="Hapus kursus"
          cancelLabel="Batal"
          variant="destructive"
          onOpenChange={onDeleteConfirmOpenChange}
          open={isDeleteConfirmOpen}
          onConfirm={onConfirmDelete}
          onCancel={() => onDeleteConfirmOpenChange(false)}
        />
      ) : null}
    </AdminPageShell>
  )
}
