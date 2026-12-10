// Command reset-progress menghapus SELURUH progres belajar siswa:
// lesson reading, assignment view, submission, dan submission attempt.
// enrollments.progress direset ke 0. Operasi ini PERMANEN.
//
// Usage (dari folder backend):
//
//	go run ./cmd/reset-progress --confirm
//
// Di production dengan Docker:
//
//	docker compose run --rm backend ./reset-progress --confirm
//
// Jalankan hanya sekali, setelah backend yang memblokir course/lesson non-ACTIVE
// sudah ter-deploy. Tanpa flag --confirm perintah ini menolak jalan.
package main

import (
	"flag"
	"log"
	"os"

	"backend/internal/database"

	"github.com/joho/godotenv"
)

func main() {
	confirm := flag.Bool("confirm", false, "hapus semua progres belajar secara permanen")
	flag.Parse()
	if !*confirm {
		log.Fatal("[Reset CLI] Ditolak. Jalankan ulang dengan --confirm kalau benar-benar yakin.")
	}

	if err := godotenv.Load(); err != nil {
		if err := godotenv.Load("../.env"); err != nil {
			log.Println("[Reset CLI] .env tidak ditemukan, memakai environment variable sistem")
		}
	}

	database.ConnectDB()

	log.Println("[Reset CLI] Menghapus seluruh progres belajar...")
	if err := database.ResetAllCourseProgress(database.DB); err != nil {
		log.Fatalf("[Reset CLI] Gagal: %v", err)
	}
	log.Println("[Reset CLI] Selesai. Semua progres kembali 0%.")
	os.Exit(0)
}
