import { describe, expect, it } from 'vitest'

import { updateProfileSchema } from './profile.schema'

describe('updateProfileSchema', () => {
  it('menerima perubahan nama saja', () => {
    expect(updateProfileSchema.safeParse({ name: 'Nama Baru' }).success).toBe(true)
  })

  it('menerima perubahan social links saja', () => {
    const result = updateProfileSchema.safeParse({
      social_links: [
        { id: 'instagram', platform: 'instagram', url: 'https://instagram.com/dkelas' },
      ],
    })

    expect(result.success).toBe(true)
  })

  it('menolak payload email saja karena email wajib lewat alur konfirmasi', () => {
    expect(updateProfileSchema.safeParse({ email: 'baru@example.com' }).success).toBe(false)
  })
})
