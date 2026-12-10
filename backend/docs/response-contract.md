# Kontrak Response API

Semua response JSON memakai bentuk yang sama. Middleware
`ResponseEnvelopeMiddleware` menormalkan body sebelum dikirim ke client.

## Bentuk response

```json
{
  "success": true,
  "message": "Pesan untuk pengguna",
  "data": {},
  "error": null,
  "request_id": "8f14e45f-ceea-467a-8f0e-1234567890ab"
}
```

| Field        | Tipe              | Keterangan |
|--------------|-------------------|------------|
| `success`    | boolean           | `true` hanya untuk response berhasil. |
| `message`    | string            | Pesan bahasa Indonesia yang aman ditampilkan ke pengguna. |
| `data`       | any \| null       | Payload response. `null` jika tidak ada data atau terjadi error. |
| `error`      | string \| null    | Kode error stabil untuk developer, mis. `POST_COURSES_409`. `null` saat sukses. |
| `request_id` | string            | ID unik request. Sama dengan header `X-Request-ID`. |

## Arti `message` dan `error`

- `message` selalu untuk pengguna. Tidak boleh berisi SQL, stack trace, path
  API, nama tabel/kolom, atau pesan teknis lain.
- `error` selalu kode mesin, bukan pesan. Format default:
  `METHOD_PATH_STATUS`, contoh `POST_COURSES_500`,
  `PATCH_COURSES_STATUS_403`. Parameter path (`:id`) tidak ikut.
- Detail teknis asli (mis. error PostgreSQL) hanya ditulis ke log server
  bersama `request_id`:

```
[api-error] request_id=... code=POST_COURSES_500 status=500 method=POST path=/courses message="Failed to create course" detail="ERROR: duplicate key ..."
```

## Melaporkan error

1. Pengguna menyalin kode laporan yang tampil pada error server
   (`Kode laporan: 8f14e45f`) atau nilai `request_id`.
2. Developer mencari `request_id` tersebut di log server.
3. Log berisi kode error, method, path, pesan asli, dan detail teknis.

## Message yang tidak layak tampil

Jika handler mengirim pesan berbahasa Inggris atau mengandung istilah teknis,
middleware menggantinya dengan pesan default sesuai status:

| Status | Pesan default |
|--------|---------------|
| 400    | Permintaan tidak dapat diproses. Periksa kembali data yang Anda kirim. |
| 401    | Sesi Anda sudah berakhir. Silakan masuk kembali. |
| 403    | Anda tidak memiliki akses untuk tindakan ini. |
| 404    | Data yang Anda cari tidak ditemukan. |
| 409    | Data ini sudah ada atau tidak dapat diproses saat ini. |
| 413    | Ukuran berkas terlalu besar. |
| 415    | Format berkas tidak didukung. |
| 429    | Terlalu banyak permintaan. Coba lagi nanti. |
| 5xx    | Server sedang mengalami gangguan. Coba lagi beberapa saat lagi. |

Pesan Inggris yang umum sudah punya terjemahan tetap di
`internal/handler/middleware/response_messages.go`.

## Kode error khusus

Handler bisa menentukan kode sendiri:

```go
c.Set("response_code", "COURSE_SLUG_CONFLICT")
c.JSON(http.StatusConflict, gin.H{...})
```

Gunakan kode khusus untuk kasus bisnis yang penting agar mudah dicari di log.

## Checklist endpoint/response baru

Ikuti aturan ini setiap menambah handler atau response baru.

### 1. Pilih status HTTP yang benar

| Kondisi | Status |
|---------|--------|
| Berhasil membuat data | `201` |
| Berhasil membaca/mengubah | `200` |
| Validasi input gagal | `400` atau `422` |
| Belum/tidak login | `401` |
| Tidak punya akses | `403` |
| Data tidak ditemukan | `404` |
| Konflik data (duplikat, sudah dipakai) | `409` |
| Berkas terlalu besar | `413` |
| Format berkas salah | `415` |
| Terlalu banyak request | `429` |
| Gagal di server | `500` |

Jangan memakai `500` untuk kesalahan pengguna. Contoh: slug duplikat harus
`409`, bukan `500`.

### 2. Tulis `message` untuk pengguna

- Bahasa Indonesia, kalimat lengkap, jelaskan apa yang terjadi dan langkah
  berikutnya.
- Jangan memakai istilah internal: `UID`, `payload`, `field`, `JSON`, nama
  tabel/kolom, path API, `err.Error()`, SQL.
- Jangan menyisipkan data pribadi (email pengguna lain, token, ID internal).
- Sebut nama domain yang dikenal pengguna: "kursus", "materi", "tugas",
  "kode redeem", bukan "lesson", "assignment", "submission".

Contoh benar:

```go
"message": "Slug kursus sudah dipakai. Gunakan slug lain."
"message": "Batas waktu pengumpulan sudah lewat."
"message": "Anda tidak memiliki akses untuk mengubah kursus ini."
```

Contoh salah:

```go
"message": err.Error()                    // SQL/stack trace
"message": "Failed to update course"      // bahasa Inggris
"message": "what_you_learn must be ..."   // nama field internal
"message": "Invalid Authorization header" // istilah teknis
```

### 3. Simpan detail teknis di `error`

`error` boleh berisi `err.Error()` atau detail internal. Middleware akan
menggantinya dengan kode error sebelum dikirim ke client, dan mencatat detail
aslinya ke log server.

```go
c.JSON(http.StatusInternalServerError, gin.H{
	"success": false,
	"message": "Gagal menyimpan kursus. Silakan coba lagi.",
	"data":    nil,
	"error":   err.Error(), // hanya untuk log
})
```

Untuk kasus bisnis penting, tentukan kode khusus:

```go
c.Set("response_code", "COURSE_SLUG_CONFLICT")
c.JSON(http.StatusConflict, gin.H{
	"success": false,
	"message": "Slug kursus sudah dipakai. Gunakan slug lain.",
	"data":    nil,
	"error":   err.Error(),
})
```

### 4. Response sukses

```go
c.JSON(http.StatusCreated, gin.H{
	"success": true,
	"message": "Kursus berhasil dibuat.",
	"data":    courseResponse,
	"error":   nil,
})
```

- `message` tetap bahasa Indonesia.
- `data` berisi payload; gunakan `nil` jika memang tidak ada data.
- `error` selalu `nil` saat sukses.

### 5. Jangan menambah pesan Inggris baru

Pesan baru harus langsung bahasa Indonesia. Kamus di
`response_messages.go` hanya untuk pesan lama. Jika terpaksa menambah pesan
Inggris, tambahkan terjemahannya di file itu.

### 6. Pengujian

- Jalankan `go test ./...`.
- Uji manual: response error harus punya `message`, `error`, dan
  `request_id`.
- Pastikan `message` tidak memuat SQL, path, atau istilah internal.
- Tes `TestTidakAdaErrErrorSebagaiMessage` akan gagal jika ada
  `"message": err.Error()`. Pindahkan detail ke field `error`.
- Untuk endpoint baru yang penting, tambahkan tes di
  `internal/handler/middleware/response_envelope_test.go` bila mengubah
  perilaku envelope.

### 7. Jangan menulis response di luar `c.JSON`

Gunakan `c.JSON` / `c.AbortWithStatusJSON` agar middleware bisa menormalkan
body. Hindari `c.String` atau `http.Error` untuk response API JSON.

