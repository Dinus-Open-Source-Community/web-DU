package service

// validationErrorMessage dipakai untuk error validasi internal yang pesannya
// memang sudah ditulis dalam bahasa Indonesia untuk pengguna. Detail teknis
// tetap dikirim lewat field `error` dan hanya muncul di log server.
func validationErrorMessage(err error) string {
	return err.Error()
}
