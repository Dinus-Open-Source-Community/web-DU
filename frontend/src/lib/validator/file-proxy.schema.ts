import { z } from 'zod'
import { MAX_FILE_PROXY_BATCH_OBJECTS } from './common'

const objectKeySchema = z
  .string({ message: 'Referensi berkas wajib diisi' })
  .trim()
  .min(1, 'Referensi berkas wajib diisi')
  .max(1024, 'Referensi berkas terlalu panjang')
  .refine((value) => !value.includes('..'), 'Referensi berkas tidak valid')
  .refine((value) => !value.startsWith('/'), 'Referensi berkas tidak valid')

export const minioBucketNameSchema = z
  .string({ message: 'Lokasi berkas wajib diisi' })
  .trim()
  .min(1, 'Lokasi berkas wajib diisi')
  .max(63, 'Lokasi berkas terlalu panjang')
  .regex(/^[a-z0-9][a-z0-9.-]*[a-z0-9]$|^[a-z0-9]$/, 'Lokasi berkas tidak valid')

/** Payload POST `/files/:bucket/batch` — selaras `multiFileBatchRequest`. */
export const protectedFileBatchRequestSchema = z
  .object({
    objects: z
      .array(objectKeySchema)
      .min(1, 'Minimal satu berkas harus dipilih')
      .max(MAX_FILE_PROXY_BATCH_OBJECTS, `Maksimal ${MAX_FILE_PROXY_BATCH_OBJECTS} file per permintaan`),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seen = new Set<string>()
    for (let index = 0; index < data.objects.length; index += 1) {
      const key = data.objects[index]
      if (seen.has(key)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Berkas yang dipilih tidak boleh duplikat',
          path: ['objects', index],
        })
      }
      seen.add(key)
    }
  })

export type ProtectedFileBatchRequestValidated = z.infer<typeof protectedFileBatchRequestSchema>
