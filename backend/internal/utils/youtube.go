package utils

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

const (
	maxYouTubePageBytes = 4 << 20
	youtubePageTimeout  = 6 * time.Second
)

var (
	youtubeIDRegex     = regexp.MustCompile(`^[A-Za-z0-9_-]{6,}$`)
	youtubePathIDRegex = regexp.MustCompile(`^/(?:shorts|embed|live|v)/([^/?#]+)`)
	// Ambil URL YouTube dari HTML rich text yang tersimpan sebagai JSON.
	youtubeURLInHTMLRegex = regexp.MustCompile(`(?i)https?://(?:[A-Za-z0-9-]+\.)*(?:youtube\.com|youtube-nocookie\.com|youtu\.be)/[^"'\s\\<>]*`)
)

// YouTubeVideoID mengekstrak ID video dari bentuk URL YouTube yang umum:
// watch?v=, youtu.be, shorts, embed, live, dan host m.youtube.com.
func YouTubeVideoID(raw string) string {
	cleaned := strings.TrimSpace(strings.ReplaceAll(raw, "&amp;", "&"))
	if cleaned == "" {
		return ""
	}

	u, err := url.Parse(cleaned)
	if err != nil {
		return ""
	}

	host := strings.TrimPrefix(strings.ToLower(u.Hostname()), "www.")
	var id string

	switch {
	case host == "youtu.be":
		id = firstPathSegment(u.Path)
	case host == "youtube.com" || strings.HasSuffix(host, ".youtube.com") ||
		host == "youtube-nocookie.com" || strings.HasSuffix(host, ".youtube-nocookie.com"):
		if strings.TrimSuffix(u.Path, "/") == "/watch" {
			id = u.Query().Get("v")
		} else if match := youtubePathIDRegex.FindStringSubmatch(u.Path); len(match) == 2 {
			id = match[1]
		}
	}

	if !youtubeIDRegex.MatchString(id) {
		return ""
	}
	return id
}

func firstPathSegment(path string) string {
	for _, segment := range strings.Split(path, "/") {
		if segment != "" {
			return segment
		}
	}
	return ""
}

// IsYouTubeLiveURL true untuk URL /live/ dan video watch yang sedang live
// atau dijadwalkan sebagai live. Pemeriksaan watch memerlukan request ke
// YouTube; jika gagal, video dianggap bukan live agar penyimpanan tidak
// terblokir saat jaringan bermasalah.
func IsYouTubeLiveURL(raw string) bool {
	id := YouTubeVideoID(raw)
	if id == "" {
		return false
	}

	if strings.Contains(strings.ToLower(raw), "youtube.com/live/") {
		return true
	}

	client := &http.Client{Timeout: youtubePageTimeout}
	req, err := http.NewRequest(http.MethodGet, "https://www.youtube.com/watch?v="+url.QueryEscape(id)+"&hl=en&has_verified=1&bpctr=9999999999", nil)
	if err != nil {
		return false
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36")
	req.Header.Set("Accept-Language", "en-US,en;q=0.9")
	req.Header.Set("Cookie", "CONSENT=YES+cb.20240101-00-p0.en+FX+000")

	resp, err := client.Do(req)
	if err != nil {
		log.Printf("[youtube] live check failed for %s: %v", id, err)
		return false
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		log.Printf("[youtube] live check got status %d for %s", resp.StatusCode, id)
		return false
	}

	body, err := io.ReadAll(io.LimitReader(resp.Body, maxYouTubePageBytes))
	if err != nil {
		log.Printf("[youtube] read page failed for %s: %v", id, err)
		return false
	}

	return isLiveFromPlayerPage(body)
}

// ExtractYouTubeURLs mengambil URL YouTube dari HTML/JSON rich text.
func ExtractYouTubeURLs(raw string) []string {
	matches := youtubeURLInHTMLRegex.FindAllString(raw, -1)
	if len(matches) == 0 {
		return nil
	}

	seen := make(map[string]struct{}, len(matches))
	urls := make([]string, 0, len(matches))
	for _, match := range matches {
		match = strings.TrimRight(match, ").,;]>}")
		if _, ok := seen[match]; ok {
			continue
		}
		seen[match] = struct{}{}
		urls = append(urls, match)
	}
	return urls
}

func isLiveFromPlayerPage(body []byte) bool {
	marker := bytes.Index(body, []byte("ytInitialPlayerResponse"))
	if marker < 0 {
		return false
	}

	start := bytes.IndexByte(body[marker:], '{')
	if start < 0 {
		return false
	}

	var payload struct {
		VideoDetails struct {
			IsLive     bool `json:"isLive"`
			IsUpcoming bool `json:"isUpcoming"`
		} `json:"videoDetails"`
		Microformat struct {
			PlayerMicroformatRenderer struct {
				LiveBroadcastDetails *struct {
					IsLiveNow bool `json:"isLiveNow"`
				} `json:"liveBroadcastDetails"`
			} `json:"playerMicroformatRenderer"`
		} `json:"microformat"`
	}

	decoder := json.NewDecoder(bytes.NewReader(body[marker+start:]))
	if err := decoder.Decode(&payload); err != nil {
		return false
	}

	if payload.VideoDetails.IsLive || payload.VideoDetails.IsUpcoming {
		return true
	}
	details := payload.Microformat.PlayerMicroformatRenderer.LiveBroadcastDetails
	return details != nil && details.IsLiveNow
}
