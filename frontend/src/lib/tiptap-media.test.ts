import { describe, expect, it } from 'vitest'

import {
  getYoutubeEmbedUrl,
  isYoutubeLiveUrl,
  normalizeYoutubeWatchUrl,
} from './tiptap-media'

describe('normalizeYoutubeWatchUrl', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?t=10', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    [
      'https://youtu.be/WsjQns7jfvI?si=IWZ6TaRr8aT1T1_d',
      'https://www.youtube.com/watch?v=WsjQns7jfvI',
    ],
    ['https://m.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://www.youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeYoutubeWatchUrl(input)).toBe(expected)
  })

  it('rejects live paths and non-YouTube URLs', () => {
    expect(normalizeYoutubeWatchUrl('https://www.youtube.com/live/dQw4w9WgXcQ')).toBeNull()
    expect(normalizeYoutubeWatchUrl('https://vimeo.com/123456')).toBe(
      'https://vimeo.com/123456',
    )
  })
})

describe('isYoutubeLiveUrl', () => {
  it('detects live paths only', () => {
    expect(isYoutubeLiveUrl('https://www.youtube.com/live/dQw4w9WgXcQ')).toBe(true)
    expect(isYoutubeLiveUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(false)
  })
})

describe('getYoutubeEmbedUrl', () => {
  it('builds an embed URL from accepted YouTube forms', () => {
    expect(getYoutubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
    )
    expect(
      getYoutubeEmbedUrl('https://youtu.be/WsjQns7jfvI?si=IWZ6TaRr8aT1T1_d'),
    ).toBe('https://www.youtube.com/embed/WsjQns7jfvI')
  })

  it('does not treat Vimeo as YouTube', () => {
    expect(getYoutubeEmbedUrl('https://vimeo.com/123456?v=abc123')).toBeNull()
  })
})
