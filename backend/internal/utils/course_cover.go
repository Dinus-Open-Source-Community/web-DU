package utils

import (
	"fmt"
	"io"
	"mime/multipart"
	"strings"
)

const MaxCourseCoverSizeBytes = 5 * 1024 * 1024

var allowedCourseCoverExts = map[string]struct{}{
	".jpg":  {},
	".jpeg": {},
	".png":  {},
	".webp": {},
}

// ValidateAndReencodeCourseCover membatasi cover kursus ke image raster yang aman.
// JPG/PNG di-re-encode untuk membuang payload tambahan; WebP divalidasi lewat
// magic bytes karena stdlib Go tidak punya decoder WebP.
func ValidateAndReencodeCourseCover(file *multipart.FileHeader) (data []byte, ext string, contentType string, err error) {
	if file == nil {
		return nil, "", "", fmt.Errorf("no file")
	}

	ext = strings.ToLower(strings.TrimSuffix(file.Filename, "/"))
	if dot := strings.LastIndex(ext, "."); dot >= 0 {
		ext = ext[dot:]
	} else {
		ext = ""
	}
	if _, ok := allowedCourseCoverExts[ext]; !ok {
		return nil, "", "", fmt.Errorf("only JPG, PNG, or WebP images are allowed")
	}
	if file.Size > MaxCourseCoverSizeBytes {
		return nil, "", "", fmt.Errorf("file size exceeds 5MB limit")
	}

	src, err := file.Open()
	if err != nil {
		return nil, "", "", fmt.Errorf("failed to read file: %w", err)
	}
	defer src.Close()

	body, err := io.ReadAll(io.LimitReader(src, MaxCourseCoverSizeBytes+1))
	if err != nil {
		return nil, "", "", fmt.Errorf("failed to read file: %w", err)
	}
	if len(body) > MaxCourseCoverSizeBytes {
		return nil, "", "", fmt.Errorf("file size exceeds 5MB limit")
	}

	if len(body) >= 12 && string(body[0:4]) == "RIFF" && string(body[8:12]) == "WEBP" {
		if ext != ".webp" {
			return nil, "", "", fmt.Errorf("file extension does not match image contents")
		}
		return body, ".webp", "image/webp", nil
	}

	// JPG/PNG: pakai validator avatar yang sudah decode + re-encode.
	if ext == ".webp" {
		return nil, "", "", fmt.Errorf("file is not a valid WebP image")
	}
	clean, cleanExt, cleanType, err := ValidateAndReencodeAvatar(file)
	if err != nil {
		return nil, "", "", err
	}
	if cleanExt == ".gif" {
		return nil, "", "", fmt.Errorf("GIF is not allowed for course covers")
	}
	return clean, cleanExt, cleanType, nil
}
