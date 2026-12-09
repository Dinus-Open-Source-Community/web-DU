package database

import (
	"backend/internal/model/entity"
	"backend/internal/utils"
	"log"

	"gorm.io/gorm"
)

// NormalizeStoredUserNames menyeragamkan nama akun yang sudah terbuat agar
// mengikuti aturan NormalizeDisplayName. Idempoten: baris yang sudah normal
// tidak ditulis ulang.
func NormalizeStoredUserNames(db *gorm.DB) {
	var users []entity.User
	updated := 0
	err := db.Model(&entity.User{}).
		Select("uid", "name").
		FindInBatches(&users, 200, func(tx *gorm.DB, _ int) error {
			for i := range users {
				normalized := utils.NormalizeDisplayName(users[i].Name)
				if normalized == "" || normalized == users[i].Name {
					continue
				}
				encrypted, err := utils.Encrypt(normalized)
				if err != nil {
					return err
				}
				if err := tx.Exec(
					"UPDATE users SET name = ? WHERE uid = ?",
					encrypted,
					users[i].Uid,
				).Error; err != nil {
					return err
				}
				updated++
			}
			return nil
		}).Error
	if err != nil {
		log.Printf("[Warning] Gagal menormalisasi nama pengguna: %v", err)
		return
	}
	if updated > 0 {
		log.Printf("[Info] Nama %d pengguna dinormalisasi", updated)
	}
}
