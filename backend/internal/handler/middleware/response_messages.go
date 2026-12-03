package middleware

import (
	"fmt"
	"regexp"
	"strings"
)

// defaultErrorMessageByStatus adalah pesan cadangan yang selalu aman
// ditampilkan ke pengguna ketika pesan dari handler tidak layak tampil.
var defaultErrorMessageByStatus = map[int]string{
	400: "Data yang dikirim belum lengkap atau tidak valid. Periksa kembali isian Anda.",
	401: "Sesi Anda sudah berakhir. Silakan masuk kembali.",
	403: "Anda tidak memiliki akses untuk tindakan ini.",
	404: "Data yang Anda cari tidak ditemukan.",
	405: "Tindakan ini tidak didukung.",
	408: "Permintaan memakan waktu terlalu lama. Coba lagi.",
	409: "Data ini sudah ada atau tidak dapat diproses saat ini.",
	413: "Ukuran berkas terlalu besar.",
	415: "Format berkas tidak didukung.",
	422: "Data yang dikirim belum lengkap atau tidak valid. Periksa kembali isian Anda.",
	429: "Terlalu banyak permintaan. Coba lagi nanti.",
	500: "Server sedang mengalami gangguan. Coba lagi beberapa saat lagi.",
	502: "Layanan sedang tidak tersedia. Coba lagi beberapa saat lagi.",
	503: "Layanan sedang tidak tersedia. Coba lagi beberapa saat lagi.",
	504: "Server tidak merespons. Coba lagi beberapa saat lagi.",
}

// errorMessageTranslations memetakan pesan error lama (mayoritas bahasa
// Inggris) ke pesan Indonesia yang menjelaskan apa yang terjadi.
var errorMessageTranslations = map[string]string{
	"Access denied":                                                              "Anda tidak memiliki akses untuk tindakan ini.",
	"Access denied for this course":                                              "Anda tidak memiliki akses ke kursus ini.",
	"Access denied to target module":                                             "Anda tidak memiliki akses ke modul tujuan.",
	"Access denied: Admin or assigned mentor only":                               "Hanya admin atau mentor yang ditugaskan yang dapat mengakses ini.",
	"Access denied: Admin, assigned mentor, or enrolled student only":            "Hanya admin, mentor yang ditugaskan, atau siswa terdaftar yang dapat mengakses ini.",
	"Access denied: Mentor is not assigned to this course":                       "Anda bukan mentor yang ditugaskan di kursus ini.",
	"Access denied: Mentor, Admin, or Super Admin only":                          "Hanya mentor, admin, atau super admin yang dapat mengakses ini.",
	"Access denied: Students only":                                               "Hanya siswa yang dapat mengakses ini.",
	"Access denied: Super Admin or Admin only":                                   "Hanya super admin atau admin yang dapat mengakses ini.",
	"Access denied: cannot create module for this course":                        "Anda tidak dapat menambah modul di kursus ini.",
	"Access denied: cannot delete this module":                                   "Anda tidak dapat menghapus modul ini.",
	"Access denied: cannot update this module":                                   "Anda tidak dapat mengubah modul ini.",
	"Access denied: super admin, admin, mentor, or enrolled user only":           "Hanya super admin, admin, mentor, atau pengguna terdaftar yang dapat mengakses ini.",
	"Access denied: you must be enrolled in this course":                         "Anda harus terdaftar di kursus ini.",
	"Access denied: you must be enrolled in this course to mark lessons as read": "Anda harus terdaftar di kursus ini untuk menandai materi sudah dibaca.",
	"Admin cannot change their own role":                                         "Admin tidak dapat mengubah perannya sendiri.",
	"Admin user not found":                                                       "Pengguna admin tidak ditemukan.",
	"At least one user uid is required":                                          "Pilih minimal satu pengguna.",
	"Authorization header missing":                                               "Anda perlu masuk terlebih dahulu.",
	"Invalid Authorization header format":                                        "Sesi Anda tidak valid. Silakan masuk lagi.",
	"Avatar file size exceeds 5MB limit":                                         "Ukuran foto profil maksimal 5MB.",
	"Cannot delete the last super admin":                                         "Super admin terakhir tidak dapat dihapus.",
	"Cannot delete your own account":                                             "Anda tidak dapat menghapus akun sendiri.",
	"Cannot grade quiz submission":                                               "Kuis dinilai otomatis dan tidak dapat dinilai manual.",
	"Category is used by courses; archive them before deleting":                  "Kategori masih digunakan oleh kursus. Arsipkan kursus terkait sebelum menghapus.",
	"Course category not found":                                                  "Kategori kursus tidak ditemukan.",
	"Course not found":                                                           "Kursus tidak ditemukan.",
	"Course type is used by courses; archive them before deleting":               "Tipe kursus masih digunakan oleh kursus. Arsipkan kursus terkait sebelum menghapus.",
	"Course type not found":                                                      "Tipe kursus tidak ditemukan.",
	"Create course access denied: Super Admin or Admin only":                     "Hanya super admin atau admin yang dapat membuat kursus.",
	"Delete course access denied: Super Admin or Admin only":                     "Hanya super admin atau admin yang dapat menghapus kursus.",
	"Email already registered":                                                   "Email sudah terdaftar.",
	"Email cannot be empty":                                                      "Email wajib diisi.",
	"File exceeds maximum size of 5MB":                                           "Ukuran berkas maksimal 5 MB.",
	"Invalid credentials":                                                        "Email atau kata sandi salah.",
	"Invalid email format":                                                       "Format email tidak valid.",
	"Invalid lesson assignment payload":                                          "Data tugas tidak valid.",
	"Invalid lesson content":                                                     "Konten materi tidak valid.",
	"Invalid lesson content_type":                                                "Tipe materi tidak valid.",
	"Invalid lesson payload":                                                     "Data materi tidak valid.",
	"Invalid old password":                                                       "Kata sandi saat ini salah.",
	"Invalid or unsupported avatar image":                                        "Format foto profil tidak didukung. Gunakan JPG, PNG, atau GIF.",
	"Invalid request":                                                            "Data yang dikirim belum lengkap atau tidak valid. Periksa kembali isian Anda.",
	"Invalid request body":                                                       "Data yang dikirim belum lengkap atau tidak valid. Periksa kembali isian Anda.",
	"Invalid request data":                                                       "Data yang dikirim belum lengkap atau tidak valid. Periksa kembali isian Anda.",
	"Invalid role. Must be one of: admin, mentor, student":                       "Peran pengguna tidak valid.",
	"Invalid social links":                                                       "Tautan media sosial tidak valid.",
	"Lesson assignment not found":                                                "Tugas pada materi ini tidak ditemukan.",
	"Lesson not found":                                                           "Materi tidak ditemukan.",
	"Manual grading is only for text assignments; quiz submissions are graded automatically": "Penilaian manual hanya untuk tugas teks. Kuis dinilai otomatis.",
	"Maximum submission attempts reached":                                                    "Batas percobaan pengumpulan sudah habis.",
	"Mentor not found":                                                                       "Mentor tidak ditemukan.",
	"Module not found":                                                                       "Modul tidak ditemukan.",
	"Name cannot be empty":                                                                   "Nama wajib diisi.",
	"No profile fields provided":                                                             "Tidak ada data profil yang diubah.",
	"No submission found; use POST to create one":                                            "Belum ada jawaban yang dikumpulkan.",
	"No submission yet":                                                                      "Belum ada jawaban yang dikumpulkan.",
	"Old and new password are required":                                                      "Kata sandi lama dan baru wajib diisi.",
	"One or more target users not found":                                                     "Sebagian pengguna yang dipilih tidak ditemukan.",
	"Only enrolled participants can submit assignments for this course":                      "Hanya peserta terdaftar yang dapat mengumpulkan tugas ini.",
	"Only enrolled participants can update submissions for this course":                      "Hanya peserta terdaftar yang dapat memperbarui jawaban ini.",
	"Only enrolled participants can view their submission for this course":                   "Hanya peserta terdaftar yang dapat melihat jawaban ini.",
	"Only enrolled students can create Q&A threads":                                          "Hanya siswa terdaftar yang dapat membuat diskusi tanya jawab.",
	"Only super admin can change role for admin/super_admin users":                           "Hanya super admin yang dapat mengubah peran admin atau super admin.",
	"Only super_admin can assign the admin role":                                             "Hanya super admin yang dapat memberikan peran admin.",
	"Review does not belong to the course":                                                   "Ulasan tidak terkait dengan kursus ini.",
	"Review not found":                                                                       "Ulasan tidak ditemukan.",
	"Some assignees are invalid. Only mentor/admin roles are allowed":                        "Sebagian penanggung jawab tidak valid. Hanya peran mentor atau admin yang diizinkan.",
	"Submission not found":                                                                   "Jawaban tugas tidak ditemukan.",
	"Target module not found":                                                                "Modul tujuan tidak ditemukan.",
	"Target user not found":                                                                  "Pengguna tujuan tidak ditemukan.",
	"This lesson already has an assignment; use PUT /lessons/{id}/assignment to update it":   "Materi ini sudah memiliki tugas. Gunakan tombol simpan untuk memperbarui.",
	"Thread does not belong to the course":                                                   "Diskusi tidak terkait dengan kursus ini.",
	"Thread not found":                                                                       "Diskusi tidak ditemukan.",
	"Unauthorized":                                                                           "Anda perlu masuk terlebih dahulu.",
	"Update course access denied: Super Admin or Admin only":                                 "Hanya super admin atau admin yang dapat mengubah kursus.",
	"Update course status access denied: Super Admin or Admin only":                          "Hanya super admin atau admin yang dapat mengubah status kursus.",
	"User not found":                                                                         "Pengguna tidak ditemukan.",
	"User still has related data; deletion was canceled":                                     "Pengguna masih terhubung dengan data lain. Penghapusan dibatalkan.",
	"You already submitted this assignment; use PUT /lessons/{id}/assignment/submission to update": "Anda sudah mengumpulkan tugas ini. Gunakan tombol perbarui jawaban.",
	"You have already reviewed this course":                                                        "Anda sudah memberi ulasan untuk kursus ini.",
	"You must be enrolled in this course":                                                          "Anda harus terdaftar di kursus ini.",
	"You must join this course before leaving a review":                                            "Bergabunglah ke kursus ini sebelum memberi ulasan.",
	"Your enrollment status does not allow leaving a review":                                       "Status pendaftaran Anda belum memungkinkan untuk memberi ulasan.",
	"body is required":                                    "Isi pesan wajib diisi.",
	"category_uid not found":                              "Kategori kursus tidak ditemukan.",
	"comment is required":                                 "Komentar wajib diisi.",
	"course_type_uid not found":                           "Tipe kursus tidak ditemukan.",
	"description cannot be empty":                         "Deskripsi wajib diisi.",
	"description is required":                             "Deskripsi wajib diisi.",
	"file_description is required when submitting a file": "Deskripsi file wajib diisi.",
	"level must be one of: PEMULA, MENENGAH, LANJUTAN (beginner, intermediate, advanced)": "Level tidak valid.",
	"mentor_uids cannot be empty":                          "Pilih minimal satu mentor.",
	"name cannot be empty":                                 "Nama wajib diisi.",
	"name is required":                                     "Nama wajib diisi.",
	"score_percent must be between 0 and 100":              "Nilai harus antara 0 dan 100.",
	"slot must be a valid non-negative integer":            "Slot harus berupa angka bulat 0 atau lebih.",
	"title and body are required":                          "Judul dan isi wajib diisi.",
	"title cannot be empty":                                "Judul wajib diisi.",
	"title is required":                                    "Judul wajib diisi.",
	"what_you_learn must be a valid JSON array of strings": "Poin pembelajaran tidak valid.",
	"MINIO_BUCKET_ASSIGNMENTS is not configured":           "Penyimpanan berkas belum dikonfigurasi. Hubungi admin.",
}

var indonesianMessageMarkers = regexp.MustCompile(`(?i)\b(tidak|bukan|belum|sudah|telah|gagal|berhasil|silakan|coba|wajib|harus|dapat|bisa|hanya|anda|kamu|ini|itu|yang|untuk|dari|pada|dengan|atau|dan|akan|sedang|terjadi|minimal|maksimal|salah|benar|kosong|penuh|tersedia|ditemukan|digunakan|dipakai|ditolak|berakhir|kedaluwarsa|masuk|keluar|kirim|simpan|hapus|ubah|buat|ambil|muat|buka|tutup|pilih|unggah|berkas|akun|pengguna|kursus|materi|tugas|peran|penilaian|jadwal|tanggal|waktu|batas|kuota|peserta|siswa|diisi)\b`)

var technicalMessagePatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)https?://`),
	regexp.MustCompile(`\{[^}]*\}`),
	regexp.MustCompile(`/[a-z][a-z0-9_-]*/`),
	regexp.MustCompile(`\.go:\d+`),
	regexp.MustCompile(`[a-z0-9]+_[a-z0-9_]+`),
	regexp.MustCompile(`(?i)\b(status code|network error|failed to fetch|timeout of|econn\w*|etimedout|enotfound|socket hang up|dial tcp|connection refused|connection reset|no such host|broken pipe)\b`),
	regexp.MustCompile(`(?i)\b(sql|gorm|pq:|pgx|mysql|postgres|garage|minio|bucket|redis|panic|goroutine|stack trace|constraint|duplicate key|deadlock|foreign key|nil pointer|undefined|not found|json|unmarshal|marshal|uid|uuid|role|user|database|db|field|generate|retrieve|create|update|insert|select|fetch|payload|endpoint|transaksi|enkripsi|encrypt|hash)\b`),
	regexp.MustCompile(`[\w.+-]+@[\w-]+\.[\w.]+`),
	regexp.MustCompile(`(?i)^\s*(invalid|failed|error|unable|cannot|can't|bad request|internal server|unauthorized|forbidden|access denied|missing|required|unexpected|something went wrong|permission denied)\b`),
	regexp.MustCompile(`(?i)^[a-z0-9_.-]+$`),
	regexp.MustCompile(`(?i)\berror\b`),
}

// bindingFieldLabels memetakan nama field struct DTO ke label yang dilihat
// pengguna. Dipakai agar error binding dari Gin/validator tidak berubah menjadi
// pesan generik "Permintaan tidak valid" tanpa menyebut isian mana yang salah.
var bindingFieldLabels = map[string]string{
	"Title":           "Judul",
	"Subtitle":        "Subtitle",
	"Description":     "Deskripsi",
	"CategoryUid":     "Kategori kursus",
	"ClassTypeUid":    "Tipe kursus",
	"CourseTypeUid":   "Tipe kursus",
	"Level":           "Level",
	"WhatYouLearn":    "Poin pembelajaran",
	"Slot":            "Kuota peserta",
	"Cover":           "Cover kursus",
	"Name":            "Nama",
	"Email":           "Email",
	"Password":        "Kata sandi",
	"OldPassword":     "Kata sandi saat ini",
	"NewPassword":     "Kata sandi baru",
	"Role":            "Peran pengguna",
	"UserUids":        "Pengguna",
	"MentorUids":      "Mentor",
	"CourseUid":       "Kursus",
	"ModuleUid":       "Modul",
	"OrderIndex":      "Urutan",
	"Code":            "Kode redeem",
	"Body":            "Isi pesan",
	"Comment":         "Komentar",
	"Rating":          "Rating",
	"TaskType":        "Tipe tugas",
	"TaskDescription": "Deskripsi tugas",
	"DeadlineAt":      "Batas waktu pengumpulan",
	"Quiz":            "Soal kuis",
	"Status":          "Status",
	"ScorePercent":    "Nilai",
	"OTP":             "Kode OTP",
	"Token":           "Token",
	"Caption":         "Caption",
	"FileDescription": "Deskripsi file",
	"InstructionNote": "Catatan instruksi",
	"IsPublished":     "Status terbit",
	"StartTime":       "Waktu mulai",
	"EndTime":         "Waktu selesai",
	"VideoUrl":        "URL video",
	"ContentType":     "Tipe materi",
	"Content":         "Konten materi",
	"ContentVariants": "Varian konten materi",
	"ReviewUid":       "Ulasan",
	"ThreadUid":       "Diskusi",
	"MaxUsage":        "Maksimal penggunaan",
	"ExpiresAt":       "Tanggal kedaluwarsa",
	"Phone":           "Nomor telepon",
	"Bio":             "Bio",
	"SocialLinks":     "Tautan media sosial",
	"FileName":        "Nama file",
	"File":            "Berkas",
}

var bindingFieldErrorPattern = regexp.MustCompile(`Field validation for '([^']+)' failed on the '([^']+)' tag`)

// bindingFieldMessage mengubah detail validator Gin menjadi pesan yang
// menyebut isian spesifik. Hanya dipakai jika field dikenali; selain itu
// pemanggil memakai fallback umum.
func bindingFieldMessage(detail string) (string, bool) {
	matches := bindingFieldErrorPattern.FindStringSubmatch(detail)
	if len(matches) < 3 {
		return "", false
	}

	field := matches[1]
	if dotIndex := strings.LastIndex(field, "."); dotIndex >= 0 {
		field = field[dotIndex+1:]
	}
	if bracketIndex := strings.Index(field, "["); bracketIndex >= 0 {
		field = field[:bracketIndex]
	}

	label, ok := bindingFieldLabels[field]
	if !ok {
		return "", false
	}

	switch matches[2] {
	case "required":
		return fmt.Sprintf("%s wajib diisi.", label), true
	case "email":
		return "Format email tidak valid.", true
	case "url":
		return fmt.Sprintf("Format %s tidak valid.", strings.ToLower(label)), true
	default:
		return fmt.Sprintf("%s tidak valid.", label), true
	}
}

// normalizeErrorMessage mengubah pesan handler menjadi pesan yang aman dan
// mudah dipahami pengguna. Pesan teknis atau berbahasa Inggris diganti dengan
// terjemahan, pesan field dari validator, atau pesan default sesuai status HTTP.
func normalizeErrorMessage(status int, raw string, detail string) string {
	// Error binding menyebut field yang salah, jadi lebih jelas daripada pesan
	// handler yang generik seperti "Input tidak valid" / "Invalid request body".
	if fieldMessage, ok := bindingFieldMessage(detail); ok {
		return fieldMessage
	}

	message := strings.TrimSpace(raw)
	if message != "" {
		if translated, ok := errorMessageTranslations[message]; ok {
			return translated
		}
		if isUserFacingIndonesianMessage(message) {
			return message
		}
	}

	if fallback, ok := defaultErrorMessageByStatus[status]; ok {
		return fallback
	}
	if status >= 500 {
		return defaultErrorMessageByStatus[500]
	}
	return defaultErrorMessageByStatus[400]
}

func isUserFacingIndonesianMessage(message string) bool {
	if len(message) > 240 {
		return false
	}
	if !indonesianMessageMarkers.MatchString(message) {
		return false
	}
	for _, pattern := range technicalMessagePatterns {
		if pattern.MatchString(message) {
			return false
		}
	}
	return true
}
