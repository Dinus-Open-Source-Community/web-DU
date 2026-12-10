import { z } from 'zod'
import { COURSE_CREATE_AS_DRAFT } from '@/lib/course-form/types'
import { FULL_UUID_REGEX, HEX_UID_PREFIX_REGEX, imageUploadFileSchema, resolvableUidSchema } from './common'

/** Selaras `entity.CourseLevel` — PEMULA | MENENGAH | LANJUTAN. */
export const courseApiLevelSchema = z.enum(['PEMULA', 'MENENGAH', 'LANJUTAN'], {
  message: 'Level harus PEMULA, MENENGAH, atau LANJUTAN',
})

/** Selaras `entity.Course.Title` — varchar(200). */
export const courseTitleSchema = z
  .string({ message: 'Judul kursus wajib diisi' })
  .trim()
  .min(1, 'Judul kursus wajib diisi')
  .max(200, 'Judul kursus maksimal 200 karakter')

/** Selaras `entity.Course.Subtitle` — varchar(255); opsional di BE create. */
export const courseSubtitleSchema = z
  .string()
  .trim()
  .max(255, 'Subtitle kursus maksimal 255 karakter')

export const courseDescriptionSchema = z
  .string({ message: 'Deskripsi kursus wajib diisi' })
  .trim()
  .min(1, 'Deskripsi kursus wajib diisi')
  .max(20000, 'Deskripsi kursus maksimal 20000 karakter')

/** Selaras `entity.Course.Slot`. */
export const courseSlotSchema = z
  .number({ message: 'Kuota peserta harus berupa angka' })
  .int('Kuota peserta harus bilangan bulat')
  .min(0, 'Kuota peserta tidak boleh negatif')
  .max(999_999, 'Kuota peserta terlalu besar')

export const whatYouLearnItemSchema = z
  .string()
  .trim()
  .min(1, 'Poin pembelajaran tidak boleh kosong')
  .max(500, 'Poin pembelajaran maksimal 500 karakter')

export const whatYouLearnSchema = z
  .array(whatYouLearnItemSchema)
  .min(1, 'Minimal satu poin pembelajaran harus diisi')
  .max(50, 'Maksimal 50 poin pembelajaran')

/** UID pilihan wajib di form; pesan dibuat spesifik agar tidak menampilkan istilah "UID". */
const requiredSelectionUidSchema = (label: string) =>
  z
    .string({ message: `${label} wajib dipilih` })
    .trim()
    .min(1, `${label} wajib dipilih`)
    .refine(
      (value) => FULL_UUID_REGEX.test(value) || HEX_UID_PREFIX_REGEX.test(value),
      `${label} yang dipilih tidak valid. Pilih ulang dari daftar.`,
    )

export const courseCategoryUidSchema = requiredSelectionUidSchema('Kategori kursus')
export const courseTypeUidSchema = requiredSelectionUidSchema('Tipe kursus')

const courseFormFieldsSchema = z.object({
  title: courseTitleSchema,
  subtitle: courseSubtitleSchema,
  description: courseDescriptionSchema,
  category_uid: courseCategoryUidSchema,
  course_type_uid: courseTypeUidSchema,
  level: courseApiLevelSchema,
  what_you_learn: whatYouLearnSchema,
  slot: courseSlotSchema.optional(),
  cover: imageUploadFileSchema.optional(),
})

export const createCoursePayloadSchema = courseFormFieldsSchema
  .extend({
    is_published: z.literal(COURSE_CREATE_AS_DRAFT),
  })
  .strict()

export const updateCoursePayloadSchema = courseFormFieldsSchema
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu data harus diubah untuk pembaruan kursus',
  })
  .superRefine((data, ctx) => {
    if (data.title !== undefined && data.title.trim() === '') {
      ctx.addIssue({
        code: 'custom',
        message: 'Judul kursus tidak boleh kosong',
        path: ['title'],
      })
    }

    if (data.description !== undefined && data.description.trim() === '') {
      ctx.addIssue({
        code: 'custom',
        message: 'Deskripsi kursus tidak boleh kosong',
        path: ['description'],
      })
    }
  })

export const updateCourseStatusRequestSchema = z
  .object({
    courseUid: resolvableUidSchema('Kursus'),
  })
  .strict()

const optionalNonNegativeNumber = z.union([
  z.number().min(0, 'Nilai tidak boleh negatif'),
  z.literal(''),
])

export const courseFormValuesSchema = z
  .object({
    title: courseTitleSchema,
    subtitle: courseSubtitleSchema,
    description: courseDescriptionSchema,
    categoryUid: courseCategoryUidSchema,
    courseTypeUid: courseTypeUidSchema,
    level: courseApiLevelSchema,
    whatYouLearn: whatYouLearnSchema,
    slot: optionalNonNegativeNumber,
    coverFile: imageUploadFileSchema.nullable(),
    coverPreviewUrl: z.string().trim().max(2048).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (typeof data.slot === 'number') {
      if (!Number.isInteger(data.slot)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Kuota peserta harus bilangan bulat',
          path: ['slot'],
        })
      } else if (data.slot > 999_999) {
        ctx.addIssue({
          code: 'custom',
          message: 'Kuota peserta terlalu besar',
          path: ['slot'],
        })
      }
    }
  })

export const courseUidParamSchema = resolvableUidSchema('Kursus')

export type CreateCoursePayloadValidated = z.infer<typeof createCoursePayloadSchema>
export type UpdateCoursePayloadValidated = z.infer<typeof updateCoursePayloadSchema>
export type UpdateCourseStatusRequestValidated = z.infer<typeof updateCourseStatusRequestSchema>
export type CourseFormValuesValidated = z.infer<typeof courseFormValuesSchema>
