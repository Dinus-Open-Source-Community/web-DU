import { describe, expect, it } from 'vitest'

import { parseProtectedFileReference } from './parse-protected-file-reference'
import { normalizeStorageFileReference } from './storage-url'

describe('normalizeStorageFileReference', () => {
  it('mengubah host Garage internal menjadi proxy backend', () => {
    const result = normalizeStorageFileReference(
      'http://courses.web.garage.localhost:3902/cover.jpeg',
    )
    expect(result).toMatch(/\/files\/courses\/cover\.jpeg$/)
  })

  it('menambahkan prefix API untuk path /files relatif', () => {
    const result = normalizeStorageFileReference('/files/galleries/foto.webp')
    expect(result).toMatch(/\/files\/galleries\/foto\.webp$/)
  })

  it('membiarkan URL publik eksternal', () => {
    expect(
      normalizeStorageFileReference('https://s3.doscom.org/sso-auth/avatars/a.jpg'),
    ).toBe('https://s3.doscom.org/sso-auth/avatars/a.jpg')
  })
})

describe('parseProtectedFileReference', () => {
  it('menganggap bucket publik sebagai file langsung', () => {
    expect(
      parseProtectedFileReference(
        'http://courses.web.garage.localhost:3902/cover.jpeg',
      ),
    ).toBeNull()
  })

  it('mengenali lampiran tugas dari URL Garage lama', () => {
    const parsed = parseProtectedFileReference(
      'http://lesson-assignments.web.garage.localhost:3902/tugas.pdf',
    )
    expect(parsed?.bucket).toBe('lesson-assignments')
    expect(parsed?.objectKey).toBe('tugas.pdf')
  })
})
