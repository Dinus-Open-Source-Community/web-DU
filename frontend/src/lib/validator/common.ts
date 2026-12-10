import { z } from 'zod'

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email wajib diisi')
  .max(150, 'Email maksimal 150 karakter')
  .email('Format email tidak valid')
  .transform((value) => value.toLowerCase())

export const requiredStringSchema = (fieldName: string) => z.string().trim().min(1, `${fieldName} wajib diisi`)

/** Selaras `entity.User.Name` — varchar(150). */
export const userNameSchema = requiredStringSchema('Nama')
  .min(2, 'Nama minimal 2 karakter')
  .max(150, 'Nama maksimal 150 karakter')

/** Selaras `entity.Module.Title` / `entity.Lesson.Title` — varchar(200). */
export const moduleTitleSchema = requiredStringSchema('Judul modul').max(200, 'Judul modul maksimal 200 karakter')

export const lessonTitleSchema = requiredStringSchema('Judul materi').max(200, 'Judul materi maksimal 200 karakter')

export const passwordSchema = z
  .string()
  .min(8, 'Password minimal 8 karakter')
  .max(128, 'Password maksimal 128 karakter')
  .refine((value) => /[A-Za-z]/.test(value), 'Password harus mengandung huruf')
  .refine((value) => /\d/.test(value), 'Password harus mengandung angka')
  .refine((value) => /[A-Z]/.test(value), 'Password harus mengandung huruf besar (A-Z)')
  .refine((value) => /[a-z]/.test(value), 'Password harus mengandung huruf kecil (a-z)')
  .refine(
    (value) => /[^A-Za-z0-9]/.test(value),
    'Password harus mengandung karakter spesial (!@#$%...)',
  )

export const currentPasswordSchema = z.string().min(1, 'Password saat ini wajib diisi')

/** Full UUID v4 — selaras `uuid.Parse` di BE. */
export const FULL_UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/

/** Prefix hex tanpa dash — selaras `database.ResolveUID` (min 4, max 32 hex). */
export const HEX_UID_PREFIX_REGEX = /^[0-9a-fA-F]{4,32}$/

/**
 * UID yang bisa di-resolve BE: full UUID atau prefix hex (>=4 karakter).
 * Selaras `backend/internal/database/uid.go` — `ResolveUID`.
 * Gunakan label yang dilihat pengguna agar pesan tidak menyebut istilah "UID".
 */
export function resolvableUidSchema(label = 'Data yang dipilih') {
  return z
    .string({ message: `${label} wajib diisi` })
    .trim()
    .min(1, `${label} wajib diisi`)
    .refine(
      (value) => FULL_UUID_REGEX.test(value) || HEX_UID_PREFIX_REGEX.test(value),
      `${label} tidak valid`,
    )
}

export const beResolvableUidSchema = resolvableUidSchema()

export const paginationPageSchema = z
  .number({ message: 'Halaman harus berupa angka' })
  .int('Halaman harus bilangan bulat')
  .min(1, 'Halaman minimal 1')

export const paginationPerPageSchema = z
  .number({ message: 'Jumlah per halaman harus berupa angka' })
  .int('Jumlah per halaman harus bilangan bulat')
  .min(1, 'Jumlah per halaman minimal 1')
  .max(100, 'Jumlah per halaman maksimal 100')

/** Cover/thumbnail kursus — BE `UploadFile` tidak membatasi MIME ketat di handler create course. */
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'] as const

/** Ekstensi cadangan saat browser tidak melaporkan MIME (mis. .jfif dari Windows). */
export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.jpe', '.jfif', '.png', '.webp', '.gif'] as const

/** Avatar — selaras `utils.allowedAvatarExts` + magic-byte check di BE. */
export const ALLOWED_AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif'] as const

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024

export const MAX_FILE_PROXY_BATCH_OBJECTS = 50

export const searchQuerySchema = z
  .string()
  .trim()
  .max(200, 'Kata kunci pencarian maksimal 200 karakter')

export const positiveIntSchema = z
  .number({ message: 'Nilai harus berupa angka' })
  .int('Nilai harus bilangan bulat')
  .positive('Nilai harus lebih dari 0')

export const nonNegativeIntSchema = z
  .number({ message: 'Nilai harus berupa angka' })
  .int('Nilai harus bilangan bulat')
  .min(0, 'Nilai tidak boleh negatif')

/** Selaras `maxLessonAssignmentSubmissionAttachmentBytes` di BE — 5 MiB per file. */
export const MAX_LESSON_ASSIGNMENT_SUBMISSION_FILE_BYTES = 5 * 1024 * 1024

/** Selaras `entity.LessonAssignment.Title` — varchar(200). */
export const MAX_ASSIGNMENT_TITLE_LENGTH = 200

function isAllowedImageUpload(file: File) {
  if (ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return true
  }

  // Sebagian browser/OS mengosongkan MIME untuk JPEG varian .jfif/.jpe.
  // Frontend hanya memfilter UX; validasi isi berkas tetap di backend.
  const mimeUnavailable = file.type === '' || file.type === 'application/octet-stream'
  if (!mimeUnavailable) return false

  const dotIndex = file.name.lastIndexOf('.')
  if (dotIndex < 0) return false
  const extension = file.name.slice(dotIndex).toLowerCase()
  return ALLOWED_IMAGE_EXTENSIONS.includes(extension as (typeof ALLOWED_IMAGE_EXTENSIONS)[number])
}

export const imageUploadFileSchema = z
  .instanceof(File, { message: 'File gambar tidak valid' })
  .refine((file) => file.size > 0, 'File gambar tidak boleh kosong')
  .refine((file) => file.size <= MAX_IMAGE_UPLOAD_BYTES, 'Ukuran gambar maksimal 5 MB')
  .refine(
    isAllowedImageUpload,
    'Format gambar harus JPEG (jpg/jpeg/jfif), PNG, WebP, atau GIF',
  )

/** Cover kursus: JPG/PNG/WebP, max 5 MiB, GIF/SVG ditolak. */
export const courseCoverFileSchema = imageUploadFileSchema.refine(
  (file) => file.type !== 'image/gif',
  'GIF tidak didukung untuk cover kursus. Gunakan JPG, PNG, atau WebP.',
)

/** Selaras `utils.ValidateAndReencodeAvatar` — jpg/jpeg/png/gif, max 5 MiB. */
export const avatarUploadFileSchema = z
  .instanceof(File, { message: 'Silakan pilih file foto terlebih dahulu' })
  .refine((file) => file.size > 0, 'File foto tidak boleh kosong')
  .refine((file) => file.size <= MAX_IMAGE_UPLOAD_BYTES, 'Ukuran foto maksimal 5MB')
  .refine(
    (file) => ALLOWED_AVATAR_MIME_TYPES.includes(file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number]),
    'Tipe file tidak valid. Silakan pilih file gambar (jpg, png, gif).',
  )

export const beUidParamSchema = beResolvableUidSchema
