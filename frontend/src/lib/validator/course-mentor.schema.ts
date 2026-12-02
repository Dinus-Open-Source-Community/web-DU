import { z } from 'zod'
import { resolvableUidSchema } from './common'

export const assignMentorsToCoursePayloadSchema = z
  .object({
    mentor_uids: z
      .array(resolvableUidSchema('Mentor'), { message: 'Mentor wajib dipilih' })
      .min(1, 'Pilih minimal satu mentor')
      .max(50, 'Maksimal 50 mentor per penugasan'),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seen = new Set<string>()
    for (let index = 0; index < data.mentor_uids.length; index += 1) {
      const uid = data.mentor_uids[index].toLowerCase()
      if (seen.has(uid)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Mentor yang dipilih tidak boleh duplikat',
          path: ['mentor_uids', index],
        })
      }
      seen.add(uid)
    }
  })

export const assignMentorsCourseUidParamSchema = resolvableUidSchema('Kursus')

export type AssignMentorsToCoursePayloadValidated = z.infer<typeof assignMentorsToCoursePayloadSchema>
