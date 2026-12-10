package dto

// ForgotPasswordRequest merepresentasikan permintaan tautan atur ulang kata sandi.
type ForgotPasswordRequest struct {
	Email string `json:"email" binding:"required,email,max=150"`
}

// ResetPasswordRequest merepresentasikan data untuk menetapkan kata sandi baru
// menggunakan token dari tautan email.
type ResetPasswordRequest struct {
	Token    string `json:"token" binding:"required"`
	Password string `json:"password" binding:"required"`
}
