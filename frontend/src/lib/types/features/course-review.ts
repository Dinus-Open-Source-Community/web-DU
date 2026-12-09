import type { ICourseReviewUser } from '../data/course'

export interface ICreateCourseReviewPayload {
  rating: number
  comment: string
}

export interface ICreateCourseReviewReplyPayload {
  comment: string
}

export interface ICourseReviewReplyApiItem {
  uid: string
  comment: string
  created_at: string
  course_review_uid?: string
  replier_uid?: string
  replier?: ICourseReviewUser | null
}

export type ICreateCourseReviewReplyResponse = ICourseReviewReplyApiItem

export interface ICourseReviewApiItem {
  uid: string
  rating: number
  comment: string
  created_at: string
  user_uid?: string
  course_uid?: string
}

/** Alias backward-compat. */
export type CreateCourseReviewPayload = ICreateCourseReviewPayload
export type CreateCourseReviewResponse = ICourseReviewApiItem
export type CreateCourseReviewReplyPayload = ICreateCourseReviewReplyPayload
export type CourseReviewReplyApiItem = ICourseReviewReplyApiItem
export type CreateCourseReviewReplyResponse = ICreateCourseReviewReplyResponse
