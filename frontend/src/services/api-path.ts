type Uid = string;

export interface IQueryParamsPayload {
  page?: number;
  per_page?: number;
  mentor_id?: string;
  title?: string;
  course_category_id?: string;
  course_type_id?: string;
  class_type_id?: string;
  status?: string;
  sort_by?: string;
  sort_order?: "asc" | "desc" | string;
  [key: string]: string | number | boolean | undefined;
}

const compactCourseQueryParams = (params: IQueryParamsPayload) =>
  Object.entries(params).filter(
    ([, value]) =>
      value !== undefined &&
      value !== null &&
      (typeof value !== "string" || value.trim() !== ""),
  );

export const normalizeCourseQueryParams = (params?: IQueryParamsPayload) => {
  if (!params) return {};

  return Object.fromEntries(
    compactCourseQueryParams(params),
  ) as Partial<IQueryParamsPayload>;
};

const withQuery = (path: string, params?: IQueryParamsPayload) => {
  if (!params) return path;

  const query = new URLSearchParams(
    Object.entries(normalizeCourseQueryParams(params)).map(([key, value]) => [
      key,
      String(value),
    ]),
  );
  const qs = query.toString();

  return qs ? `${path}?${qs}` : path;
};

export const API_ROUTES = {
  auth: {
    providers: `/auth/providers`,
    login: `/login`,
    register: `/register`,
    verifyOtp: `/verify-otp`,
    resendOtp: `/resend-otp`,
    forgotPassword: `/forgot-password`,
    resetPassword: `/reset-password`,
    oauth: {
      googleLogin: `/oauth/google`,
      googleCallback: `/oauth/google/callback`,
      googleBind: `/oauth/google/bind`,
      googleBindStatus: `/oauth/google/bind/status`,
      ssoLogin: `/auth/sso/login`,
      ssoBind: `/auth/sso/bind`,
      ssoBindStatus: `/auth/sso/bind/status`,
    },
  },
  avatar: {
    upload: `/avatar`,
  },
  files: {
    getByBucketAndObject: (bucket: string, object: string) =>
      `/files/${bucket}/${object}`,
    batchByBucket: (bucket: string) => `/files/${bucket}/batch`,
  },
  user: {
    updateProfile: `/user/profile`,
    changePassword: `/user/password`,
    requestEmailChange: `/user/email/change-request`,
    confirmEmailChange: `/user/email/confirm`,
    getSelfData: `/user/data`,
    getAllManagedUsers: (params?: IQueryParamsPayload) =>
      withQuery(`/user/manage/all`, params),
    deleteManagedUserByUid: (uid: Uid) => `/user/manage/${uid}`,
    updateUserRoleByUid: (uid: Uid) => `/user/role/${uid}`,
    batchUpdateUserRole: `/user/role/batch`,
    getUserByUid: (uid: Uid) => `/user/${uid}`,
  },
  mentor: {
    getAll: (params?: IQueryParamsPayload) => withQuery(`/mentor/all`, params),
    getByUid: (uid: Uid) => `/mentor/${uid}`,
    dashboard: {
      kpis: `/mentor/dashboard/kpis`,
      schedules: (params?: IQueryParamsPayload) =>
        withQuery(`/mentor/dashboard/schedules`, params),
    },
  },
  courses: {
    getAll: (params?: IQueryParamsPayload) => withQuery(`/courses`, params),
    create: `/courses`,
    updateByUid: (uid: Uid) => `/courses/${uid}`,
    deleteByUid: (uid: Uid) => `/courses/${uid}`,
    getByUid: (uid: Uid) => `/courses/${uid}`,
    joinByUid: (uid: Uid) => `/courses/${uid}/join`,
    getMentorByUid: (uid: Uid, params?: IQueryParamsPayload) =>
      withQuery(`/courses/${uid}/mentor`, params),
    createReviewByUid: (uid: Uid) => `/courses/${uid}/review`,
    replyReviewByUid: (courseUid: Uid, reviewUid: Uid) =>
      `/courses/${courseUid}/review/${reviewUid}/reply`,
    updateStatusByUid: (uid: Uid) => `/courses/${uid}/status`,
    archiveByUid: (uid: Uid) => `/courses/${uid}/archive`,
    assignMentorsByUid: (uid: Uid) => `/courses/${uid}/mentors/assign`,
    unassignMentorsByUid: (uid: Uid) => `/courses/${uid}/mentors/unassign`,
    getProgressByUid: (uid: Uid) => `/courses/${uid}/progress`,
    getStudentsByUid: (uid: Uid, params?: IQueryParamsPayload) =>
      withQuery(`/courses/${uid}/students`, params),
    getCandidateStudentsByUid: (uid: Uid, params?: IQueryParamsPayload) => withQuery(`/courses/${uid}/candidate-students`, params),
    addParticipantsByUid: (uid: Uid) => `/courses/${uid}/participants`,
    removeParticipantByUid: (uid: Uid, studentUid: Uid) =>
      `/courses/${uid}/participants/${studentUid}`,
    assignments: {
      getAllByCourseUid: (courseUid: Uid, params?: IQueryParamsPayload) =>
        withQuery(`/courses/${courseUid}/assignments`, params),
    },
  },
  students: {
    getMyAssignments: (params?: IQueryParamsPayload) =>
      withQuery(`/students/me/assignments`, params),
    redeem: `/students/redeem`,
  },
  redeemCodes: {
    getAll: (params?: IQueryParamsPayload) =>
      withQuery(`/admin/redeem-codes`, params),
    generate: `/admin/redeem-codes`,
    deleteByUid: (uid: Uid) => `/admin/redeem-codes/${uid}`,
    candidateStudents: (params?: IQueryParamsPayload) =>
      withQuery(`/admin/redeem-codes/candidate-students`, params),
  },
  courseCategories: {
    getAll: (params?: IQueryParamsPayload) =>
      withQuery(`/course-categories`, params),
    create: `/course-categories`,
    getByUid: (uid: Uid) => `/course-categories/${uid}`,
    updateByUid: (uid: Uid) => `/course-categories/${uid}`,
    deleteByUid: (uid: Uid) => `/course-categories/${uid}`,
  },
  courseTypes: {
    getAll: (params?: IQueryParamsPayload) =>
      withQuery(`/course-types`, params),
    create: `/course-types`,
    getByUid: (uid: Uid) => `/course-types/${uid}`,
    updateByUid: (uid: Uid) => `/course-types/${uid}`,
    deleteByUid: (uid: Uid) => `/course-types/${uid}`,
  },
  galleries: {
    getAll: (params?: IQueryParamsPayload) =>
      withQuery(`/galleries`, params),
    create: `/galleries`,
    getByUid: (uid: Uid) => `/galleries/${uid}`,
    updateByUid: (uid: Uid) => `/galleries/${uid}`,
    deleteByUid: (uid: Uid) => `/galleries/${uid}`,
  },
  modules: {
    create: `/modules`,
    getByUid: (uid: Uid) => `/modules/${uid}`,
    updateByUid: (uid: Uid) => `/modules/${uid}`,
    deleteByUid: (uid: Uid) => `/modules/${uid}`,
    getByCourseUid: (courseUid: Uid, params?: IQueryParamsPayload) =>
      withQuery(`/modules/course/${courseUid}`, params),
  },
  lessons: {
    getAll: (params?: IQueryParamsPayload) => withQuery(`/lessons`, params),
    create: `/lessons`,
    getByUid: (uid: Uid) => `/lessons/${uid}`,
    updateByUid: (uid: Uid) => `/lessons/${uid}`,
    deleteByUid: (uid: Uid) => `/lessons/${uid}`,
    validateYoutube: `/lessons/youtube/validate`,
    read: {
      getStatusByLessonUid: (lessonUid: Uid, params?: IQueryParamsPayload) =>
        withQuery(`/lessons/${lessonUid}/read`, params),
      markByLessonUid: (lessonUid: Uid) => `/lessons/${lessonUid}/read`,
    },
    readings: {
      getByLessonUid: (lessonUid: Uid) =>
        `/lessons/readings/lesson/${lessonUid}`,
      getMyHistory: (params?: IQueryParamsPayload) =>
        withQuery(`/lessons/readings/my-history`, params),
    },
    assignment: {
      getByLessonUid: (lessonUid: Uid) => `/lessons/${lessonUid}/assignment`,
      viewByLessonUid: (lessonUid: Uid) => `/lessons/${lessonUid}/assignment/view`,
      createByLessonUid: (lessonUid: Uid) => `/lessons/${lessonUid}/assignment`,
      updateByLessonUid: (lessonUid: Uid) => `/lessons/${lessonUid}/assignment`,
      deleteByLessonUid: (lessonUid: Uid) => `/lessons/${lessonUid}/assignment`,
      uploadImage: `/lessons/assignment/upload-image`,
      uploadAttachment: `/lessons/assignment/upload-attachment`,
      submission: {
        getByLessonUid: (lessonUid: Uid) =>
          `/lessons/${lessonUid}/assignment/submission`,
        createByLessonUid: (lessonUid: Uid) =>
          `/lessons/${lessonUid}/assignment/submission`,
        updateByLessonUid: (lessonUid: Uid) =>
          `/lessons/${lessonUid}/assignment/submission`,
      },
      submissions: {
        getAllByLessonUid: (lessonUid: Uid, params?: IQueryParamsPayload) =>
          withQuery(`/lessons/${lessonUid}/assignment/submissions`, params),
        getByUid: (lessonUid: Uid, submissionUid: Uid) =>
          `/lessons/${lessonUid}/assignment/submissions/${submissionUid}`,
        gradeByUid: (lessonUid: Uid, submissionUid: Uid) =>
          `/lessons/${lessonUid}/assignment/submissions/${submissionUid}/grade`,
      },
    },
  },
  admin: {
    courses: {
      getAll: (params?: IQueryParamsPayload) =>
        withQuery(`/admin/courses`, params),
      getByUid: (uid: Uid) => `/admin/courses/${uid}`,
    },
    dashboard: {
      kpis: (params?: IQueryParamsPayload) =>
        withQuery(`/admin/dashboard/kpis`, params),
      analytics: (params?: IQueryParamsPayload) =>
        withQuery(`/admin/dashboard/analytics`, params),
    },
    moderation: {
      reviews: (params?: IQueryParamsPayload & { courseUid?: string }) =>
        withQuery(`/admin/reviews`, params),
      replyReview: (reviewUid: Uid) => `/admin/reviews/${reviewUid}/reply`,
      qna: (params?: IQueryParamsPayload & { courseUid?: string; status?: string }) =>
        withQuery(`/admin/qna`, params),
      replyQna: (threadUid: Uid) => `/admin/qna/${threadUid}/replies`,
    },
  },
  swagger: {
    ui: `/swagger/index.html`,
  },
};
