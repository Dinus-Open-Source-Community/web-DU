package utils

import "testing"

func TestYouTubeVideoID(t *testing.T) {
	cases := []struct {
		name string
		in   string
		want string
	}{
		{"watch", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"},
		{"watch extra params", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s", "dQw4w9WgXcQ"},
		{"short link", "https://youtu.be/dQw4w9WgXcQ?t=10", "dQw4w9WgXcQ"},
		{"mobile host", "https://m.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"},
		{"shorts", "https://www.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"},
		{"embed", "https://www.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"},
		{"live", "https://www.youtube.com/live/dQw4w9WgXcQ?feature=share", "dQw4w9WgXcQ"},
		{"nocookie embed", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"},
		{"not youtube", "https://vimeo.com/123456", ""},
		{"empty", "", ""},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := YouTubeVideoID(tc.in); got != tc.want {
				t.Errorf("YouTubeVideoID(%q) = %q, want %q", tc.in, got, tc.want)
			}
		})
	}
}

func TestIsLiveFromPlayerPage(t *testing.T) {
	livePage := []byte(`<script>var ytInitialPlayerResponse = {"videoDetails":{"videoId":"abc","isLive":true},"microformat":{}};</script>`)
	if !isLiveFromPlayerPage(livePage) {
		t.Error("live page should be detected")
	}

	upcomingPage := []byte(`<script>var ytInitialPlayerResponse = {"videoDetails":{"videoId":"abc","isUpcoming":true}};</script>`)
	if !isLiveFromPlayerPage(upcomingPage) {
		t.Error("upcoming live page should be detected")
	}

	normalPage := []byte(`<script>var ytInitialPlayerResponse = {"videoDetails":{"videoId":"abc","isLive":false,"isLiveContent":false}};</script>`)
	if isLiveFromPlayerPage(normalPage) {
		t.Error("normal page must not be detected as live")
	}

	// Rekomendasi live di halaman video biasa tidak boleh membuat false positive.
	withRecommendation := []byte(`<script>var ytInitialPlayerResponse = {"videoDetails":{"videoId":"abc","isLive":false}};</script><script>var x={"isLiveNow":true}</script>`)
	if isLiveFromPlayerPage(withRecommendation) {
		t.Error("recommendation live must not mark the page as live")
	}
}

func TestExtractYouTubeURLs(t *testing.T) {
	raw := `{"contentHtml":"<div data-youtube-video><iframe src=\"https://www.youtube.com/embed/abc123\"></iframe></div><p>https://youtu.be/xyz789?t=1</p>"}`
	urls := ExtractYouTubeURLs(raw)
	if len(urls) != 2 {
		t.Fatalf("ExtractYouTubeURLs() = %#v, want 2 URLs", urls)
	}
}
