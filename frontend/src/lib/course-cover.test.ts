import { describe, expect, it } from 'vitest'

import { getCourseInitial } from './course-cover'

describe('getCourseInitial', () => {
  it('mengambil huruf pertama nama kursus', () => {
    expect(getCourseInitial('Database Design dan SQL')).toBe('D')
  })

  it('mengabaikan spasi dan tanda baca di awal', () => {
    expect(getCourseInitial('  “AI Engineer”')).toBe('A')
  })

  it('memakai tanda tanya saat nama kosong', () => {
    expect(getCourseInitial('   ')).toBe('?')
    expect(getCourseInitial(null)).toBe('?')
  })
})
