import { describe, expect, it } from 'vitest'

import { mapManagedUserDetailProfile } from './map-user-detail'
import type { ManagedUserDetailApiResponse } from './user-detail-api-types'

const baseResponse = {
  uid: 'user-1',
  name: 'Siswa Contoh',
  email: 'siswa@example.com',
  avatar_url: '',
  role: 'student',
  is_verified: true,
  created_at: '2026-01-01T00:00:00Z',
} as ManagedUserDetailApiResponse

describe('mapManagedUserDetailProfile', () => {
  it('memetakan tautan media sosial yang valid', () => {
    const profile = mapManagedUserDetailProfile({
      ...baseResponse,
      social_links: [
        { id: 's1', platform: 'instagram', url: 'https://instagram.com/siswa' },
        { id: 's2', platform: 'github', url: 'https://github.com/siswa' },
      ],
    })

    expect(profile.socialLinks).toHaveLength(2)
    expect(profile.socialLinks[0]?.url).toBe('https://instagram.com/siswa')
  })

  it('membuang tautan dengan platform atau skema URL tidak valid', () => {
    const profile = mapManagedUserDetailProfile({
      ...baseResponse,
      social_links: [
        { id: 's1', platform: 'instagram', url: 'javascript:alert(1)' },
        { id: 's2', platform: 'myspace' as never, url: 'https://myspace.com/siswa' },
      ],
    })

    expect(profile.socialLinks).toEqual([])
  })

  it('mengembalikan daftar kosong bila data tidak menyertakan tautan', () => {
    expect(mapManagedUserDetailProfile(baseResponse).socialLinks).toEqual([])
  })
})
