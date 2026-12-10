# Standar Pesan Error & Notifikasi Frontend

Dokumen ini dipakai saat menambah halaman, hook, service, atau form baru.

Kontrak response backend ada di
`backend/docs/response-contract.md`.

## Bentuk response backend

```json
{
  "success": false,
  "message": "Slug kursus sudah dipakai. Gunakan slug lain.",
  "data": null,
  "error": "COURSE_SLUG_CONFLICT",
  "request_id": "8f14e45f-ceea-467a-8f0e-1234567890ab"
}
```

- `message` = pesan Indonesia untuk pengguna.
- `error` = kode mesin. Jangan ditampilkan ke pengguna.
- `request_id` = untuk laporan ke developer.

## Aturan wajib

### 1. Jangan pernah tampilkan `error.message`

Semua error yang ditampilkan harus lewat salah satu helper:

```ts
import { Message, resolveActionError } from '@/lib/Message'
import { getApiErrorMessage } from '@/services/api-error'

// Mutasi / aksi pengguna
toast.error(resolveActionError(error, Message.course.createFailed))

// Query error / state halaman
message={resolveActionError(query.error, 'Terjadi kesalahan saat memuat data.')}

// Jika sudah punya AxiosError
getApiErrorMessage(error, Message.course.createFailed)
```

Jangan:

```ts
toast.error(error.message)                       // bocor pesan axios/backend
toast.error(String(error))                       // sama
description={error.message}                      // sama
```

### 2. Gunakan `Message` untuk pesan berulang

Pesan yang dipakai di lebih dari satu tempat masuk ke `src/lib/Message.ts`.
Pesan sekali pakai boleh literal di komponen, asalkan bahasa Indonesia dan
menjelaskan tindakan berikutnya.

### 3. Pesan validasi form

- Bahasa Indonesia, jelas, sebut label yang dilihat pengguna.
- Jangan memakai istilah internal: `UID`, `payload`, `field`, `JSON`, nama
  field snake_case (`category_uid`, `file_description`), `lesson`,
  `submission`.
- Gunakan: "Kategori kursus wajib dipilih", bukan "UID wajib diisi".

Validator ada di `src/lib/validator/`. Schema form memakai pesan yang
ditampilkan langsung lewat `getCourseFormValidationMessage` dan sejenisnya.

### 4. Pesan sukses

Gunakan bahasa Indonesia dan awali dengan kata kerja:

```ts
toast.success('Kursus berhasil dibuat.')
toast.success('Kode redeem berhasil dihapus.')
```

Jangan menampilkan `message` sukses dari backend; frontend punya toast sendiri.

### 5. Error server (5xx)

Pesan server otomatis diberi kode laporan 8 karakter oleh
`getApiErrorMessage`. Jangan menambahkan kode laporan manual.

Untuk developer, `getApiRequestId(error)` mengembalikan `request_id` lengkap.
`getApiErrorMessage` juga mencatat detail ke console saat mode development.

### 6. Query error di halaman

Gunakan `resolveActionError(error, fallback)` untuk `message` komponen
`DashboardError` / `EmptyState`. Jangan meneruskan objek error mentah.

### 7. Jangan menampilkan data sensitif

Pesan error tidak boleh memuat email pengguna lain, token, ID internal, atau
detail server. Jika backend mengirim pesan seperti itu, frontend tetap
menyaringnya lewat `isUserFacingMessage`.

## Checklist PR frontend

- [ ] Tidak ada `error.message` yang langsung ditampilkan.
- [ ] Semua toast error memakai `resolveActionError` / `Message`.
- [ ] Pesan validasi form bahasa Indonesia dan tanpa istilah internal.
- [ ] Error query memakai fallback yang menyebut konteks halaman.
- [ ] Pesan sukses bahasa Indonesia.
- [ ] Jika mengubah penyaring pesan, tambahkan kasus di
      `src/services/api-error.test.ts`.
- [ ] `npx tsc -b`, `npm run build`, dan `npx vitest run src` lulus.

## Referensi kode

| Kebutuhan | Lokasi |
|-----------|--------|
| Penyaring & pemetaan error API | `src/services/api-error.ts` |
| Katalog pesan | `src/lib/Message.ts` |
| Tipe response | `src/lib/types/common/api.ts` |
| Validator form | `src/lib/validator/` |
| Tes penyaring | `src/services/api-error.test.ts` |
