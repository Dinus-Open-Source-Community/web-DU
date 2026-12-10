import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { Message, resolveActionError } from '@/lib/Message'
import { courseKeys } from './query-keys'
import type { AssignMentorsToCoursePayload } from '@/lib/course-mentor/types'
import type {
  CreateCourseReviewPayload,
  CreateCourseReviewReplyPayload,
} from '@/lib/course-review/types'
import {
  addCourseParticipants,
  assignMentorsToCourse,
  unassignMentorsFromCourse,
  createCourse,
  createCourseReview,
  deleteCourse,
  removeCourseParticipant,
  replyToCourseReview,
  updateCourse,
  updateCourseStatus,
  archiveCourse,
  type AddCourseParticipantsPayload,
  type CreateCoursePayload,
  type UpdateCoursePayload,
  type UpdateCourseStatusRequest,
} from '@/services/course'

export function useCreateCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateCoursePayload) => createCourse(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      toast.success(Message.course.createdDraft)
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, Message.course.createFailed))
    },
  })
}

export function useUpdateCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ uid, payload }: { uid: string; payload: UpdateCoursePayload }) =>
      updateCourse(uid, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      void queryClient.invalidateQueries({ queryKey: courseKeys.detail(variables.uid) })
      toast.success(Message.course.updated)
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, Message.course.updateFailed))
    },
  })
}

export function useUpdateCourseStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (request: UpdateCourseStatusRequest) => updateCourseStatus(request),
    onSuccess: (_data, { courseUid }) => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      void queryClient.invalidateQueries({ queryKey: courseKeys.detail(courseUid) })
      toast.success(Message.course.published)
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, Message.course.publishFailed))
    },
  })
}

export function useArchiveCourse() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (uid: string) => archiveCourse(uid),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      toast.success('Kursus berhasil diarsipkan.')
    },
    onError: (error: Error) => toast.error(resolveActionError(error, 'Kursus gagal diarsipkan.')),
  })
}

export function useCreateCourseReview() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseUid,
      payload,
    }: {
      courseUid: string
      payload: CreateCourseReviewPayload
    }) => createCourseReview(courseUid, payload),
    onSuccess: (_data, { courseUid }) => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.detail(courseUid) })
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      toast.success(Message.review.created)
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, Message.review.createFailed))
    },
  })
}

export function useReplyCourseReview() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseUid,
      reviewUid,
      payload,
    }: {
      courseUid: string
      reviewUid: string
      payload: CreateCourseReviewReplyPayload
    }) => replyToCourseReview(courseUid, reviewUid, payload),
    onSuccess: (_data, { courseUid }) => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.detail(courseUid) })
      toast.success(Message.review.replySent)
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, Message.review.replyFailed))
    },
  })
}

export function useAssignMentorsToCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseUid,
      payload,
    }: {
      courseUid: string
      payload: AssignMentorsToCoursePayload
    }) => assignMentorsToCourse(courseUid, payload),
    onSuccess: (_data, { courseUid }) => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      void queryClient.invalidateQueries({ queryKey: courseKeys.detail(courseUid) })
      void queryClient.invalidateQueries({ queryKey: ['course-mentors', courseUid] })
      toast.success(Message.course.mentorAssigned)
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, Message.course.mentorAssignFailed))
    },
  })
}

export function useDeleteCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (uid: string) => deleteCourse(uid),
    onSuccess: (_data, uid) => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      void queryClient.removeQueries({ queryKey: courseKeys.detail(uid) })
      toast.success(Message.course.deactivated)
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, Message.course.deactivateFailed))
    },
  })
}

export function useUnassignMentorsFromCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseUid,
      payload,
    }: {
      courseUid: string
      payload: AssignMentorsToCoursePayload
    }) => unassignMentorsFromCourse(courseUid, payload),
    onSuccess: (_data, { courseUid }) => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      void queryClient.invalidateQueries({ queryKey: courseKeys.detail(courseUid) })
      void queryClient.invalidateQueries({ queryKey: ['course-mentors', courseUid] })
      toast.success(Message.course.mentorUnassigned)
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, Message.course.mentorUnassignFailed))
    },
  })
}

export function useAddCourseParticipants() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseUid,
      payload,
    }: {
      courseUid: string
      payload: AddCourseParticipantsPayload
    }) => addCourseParticipants(courseUid, payload),
    onSuccess: (data, { courseUid }) => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      void queryClient.invalidateQueries({ queryKey: courseKeys.detail(courseUid) })
      void queryClient.invalidateQueries({ queryKey: ['course-students', courseUid] })
      void queryClient.invalidateQueries({ queryKey: courseKeys.candidateStudents(courseUid) })
      toast.success(data?.added_count ? `Berhasil menambahkan ${data.added_count} peserta ke kursus` : 'Peserta berhasil ditambahkan ke kursus')
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, 'Gagal menambahkan peserta ke kursus'))
    },
  })
}

export function useRemoveCourseParticipant() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseUid,
      studentUid,
    }: {
      courseUid: string
      studentUid: string
    }) => removeCourseParticipant(courseUid, studentUid),
    onSuccess: (_data, { courseUid }) => {
      void queryClient.invalidateQueries({ queryKey: courseKeys.all })
      void queryClient.invalidateQueries({ queryKey: courseKeys.detail(courseUid) })
      void queryClient.invalidateQueries({ queryKey: ['course-students', courseUid] })
      void queryClient.invalidateQueries({ queryKey: courseKeys.candidateStudents(courseUid) })
      toast.success(Message.course.participantRemoved)
    },
    onError: (error: Error) => {
      toast.error(resolveActionError(error, Message.course.participantRemoveFailed))
    },
  })
}
