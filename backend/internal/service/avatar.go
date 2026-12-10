package service

import (
	"bytes"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"backend/internal/database"
	"backend/internal/handler/middleware"
	"backend/internal/model/entity"
	"backend/internal/utils"

	"github.com/gin-gonic/gin"
)

// Object avatar selalu UUID + ekstensi hasil re-encode (jpg/png/gif).
var avatarObjectNamePattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif)$`)

// publicAvatarURL mengubah URL Garage internal menjadi URL backend publik.
// Browser pengguna tidak bisa menjangkau host garage internal seperti
// avatars.web.garage.localhost, jadi avatar disajikan lewat GET /avatars/:object.
func publicAvatarURL(bucket, objectName string) string {
	baseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("BASE_URL")), "/")
	if baseURL == "" {
		return utils.GetPublicURL(bucket, objectName)
	}
	return baseURL + "/avatars/" + objectName
}

// @Summary      Update user avatar (All Roles)
// @Description  Upload and update avatar. Allowed types: JPEG, PNG, GIF (animated GIFs are normalized to the first frame). Max size 5MiB enforced before processing and again after decode/re-encode.
// @Tags         User
// @Accept       multipart/form-data
// @Produce      json
// @Security     BearerAuth
// @Param        avatar  formData  file  true  "Avatar image file (max 5MB, supported: JPG, PNG, GIF)"
// @Success      200  {object}  map[string]any  "Avatar updated successfully"
// @Failure      400  {object}  map[string]any  "Failed to process avatar file"
// @Failure      401  {object}  map[string]any  "Unauthorized"
// @Failure      413  {object}  map[string]any  "File size exceeds 5MB limit"
// @Failure      404  {object}  map[string]any  "User not found"
// @Failure      500  {object}  map[string]any  "Internal server error"
// @Router       /avatar [post]
func PostAvatarFunc(c *gin.Context) {
	// Ambil data userID dari context yang sudah diset oleh middleware
	userID, _ := c.Get(middleware.UIDCK)

	var previousUser entity.User
	_ = database.DB.Select("avatar_url").Where("uid = ?", userID).First(&previousUser).Error
	previousAvatarURL := previousUser.AvatarURL

	var avatarURL string
	file, err := c.FormFile("avatar")

	if err != nil && err != http.ErrMissingFile {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "Failed to process avatar file",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if file == nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": "File avatar wajib diunggah (field: avatar)",
			"data":    nil,
			"error":   nil,
		})
		return
	}

	if file != nil {
		if file.Size > utils.MaxAvatarSizeBytes {
			c.JSON(http.StatusRequestEntityTooLarge, gin.H{
				"success": false,
				"message": "Avatar file size exceeds 5MB limit",
				"data":    nil,
				"error":   nil,
			})
			return
		}
		data, ext, contentType, errVal := utils.ValidateAndReencodeAvatar(file)
		if errVal != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": "Invalid or unsupported avatar image",
				"data":    nil,
				"error":   errVal.Error(),
			})
			return
		}
		bucket := utils.GetBucketAvatars()
		filename := "avatar" + ext
		var err error
		avatarURL, err = utils.UploadFileFromReader(bytes.NewReader(data), int64(len(data)), bucket, filename, contentType)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Failed to upload avatar file",
				"data":    nil,
				"error":   err.Error(),
			})
			return
		}
		if _, objectName, parseErr := utils.BucketAndObjectFromPublicURL(avatarURL); parseErr == nil {
			avatarURL = publicAvatarURL(bucket, objectName)
		}
	}

	avatar := entity.User{
		AvatarURL: avatarURL,
	}

	err = database.DB.Model(&entity.User{}).Where("uid = ?", userID).Updates(avatar).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Failed to update avatar URL",
			"data":    nil,
			"error":   err.Error(),
		})
		return
	}

	if previousAvatarURL != "" && previousAvatarURL != avatarURL {
		deleteAvatarObject(previousAvatarURL)
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Updated avatar successfully!",
		"data":    gin.H{"avatar_url": avatarURL},
		"error":   nil,
	})
}

func deleteAvatarObject(fileURL string) {
	bucket, objectKey, err := utils.BucketAndObjectFromPublicURL(fileURL)
	if err != nil || objectKey == "" || bucket != utils.GetBucketAvatars() {
		return
	}
	_ = utils.DeleteFile(bucket, objectKey)
}

// @Summary      Get avatar image (Public)
// @Description  Serve avatar files through the backend so browsers do not need access to the internal Garage host.
// @Tags         User
// @Produce      image/jpeg,image/png,image/gif
// @Param        object  path  string  true  "Avatar object name (UUID + extension)"
// @Success      200  {file}  binary  "Avatar image"
// @Failure      404  {object}  map[string]any  "Avatar not found"
// @Router       /avatars/{object} [get]
func GetAvatarFunc(c *gin.Context) {
	objectName := strings.TrimSpace(c.Param("object"))
	if !avatarObjectNamePattern.MatchString(objectName) {
		c.Status(http.StatusNotFound)
		return
	}

	object, info, err := utils.OpenObject(utils.GetBucketAvatars(), objectName)
	if err != nil {
		c.Status(http.StatusNotFound)
		return
	}
	defer object.Close()

	contentType := info.ContentType
	if contentType == "" {
		contentType = mime.TypeByExtension(filepath.Ext(objectName))
	}
	if contentType == "" {
		contentType = "application/octet-stream"
	}

	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	c.DataFromReader(http.StatusOK, info.Size, contentType, object, nil)
}
