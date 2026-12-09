import { describe, expect, it } from 'vitest'

import { MAX_LESSON_ASSIGNMENT_SUBMISSION_FILE_BYTES } from '../common'
import {
  createLessonAssignmentSubmissionInputSchema,
  type LessonAssignmentSubmissionValidationContext,
} from './submission.schema'

const context: LessonAssignmentSubmissionValidationContext = {
  assignment: {
    task_type: 'text',
    allow_file_submission: true,
    allow_plain_text_submission: false,
    allow_rich_text_submission: false,
    require_file_description: false,
    quiz_payload: null,
  },
}

const schema = createLessonAssignmentSubmissionInputSchema(context)

function makeFile(size: number) {
  return new File([new Uint8Array(size)], 'jawaban.pdf', { type: 'application/pdf' })
}

describe('lesson assignment submission file size', () => {
  it('accepts a file at the 5 MB limit', () => {
    const file = makeFile(MAX_LESSON_ASSIGNMENT_SUBMISSION_FILE_BYTES)

    expect(schema.parse({ file }).file).toBe(file)
  })

  it('rejects a file over the 5 MB limit', () => {
    const file = makeFile(MAX_LESSON_ASSIGNMENT_SUBMISSION_FILE_BYTES + 1)

    expect(() => schema.parse({ file })).toThrow('Ukuran file maksimal 5 MB')
  })
})
