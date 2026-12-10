import { describe, expect, it } from 'vitest'

import { formatRoleLabel, getInitials, isUsableAvatarSrc } from './initials'

describe('getInitials', () => {
  it('uses first and last name initials', () => {
    expect(getInitials('Fajar Aziz')).toBe('FA')
    expect(getInitials('Fajar Aziz Kurniawan')).toBe('FK')
  })

  it('falls back to two letters for a single name', () => {
    expect(getInitials('Fajar')).toBe('FA')
    expect(getInitials('  ')).toBe('?')
  })
})

describe('formatRoleLabel', () => {
  it('capitalizes role labels', () => {
    expect(formatRoleLabel('mentor')).toBe('Mentor')
    expect(formatRoleLabel('super_admin')).toBe('Super Admin')
    expect(formatRoleLabel('asisten_lab')).toBe('Asisten Lab')
  })
})

describe('isUsableAvatarSrc', () => {
  it('rejects empty and default logo', () => {
    expect(isUsableAvatarSrc('')).toBe(false)
    expect(isUsableAvatarSrc('/Logo.svg')).toBe(false)
    expect(isUsableAvatarSrc('https://example.com/a.png')).toBe(true)
  })
})
