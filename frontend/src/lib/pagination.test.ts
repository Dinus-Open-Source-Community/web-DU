import { describe, expect, it } from 'vitest'

import { getPaginationItems } from './pagination'

const pages = (items: ReturnType<typeof getPaginationItems>) =>
  items.map((item) => (item.type === 'page' ? item.page : item.pages))

describe('getPaginationItems', () => {
  it('shows every page when total is at most five', () => {
    expect(pages(getPaginationItems(1, 1))).toEqual([1])
    expect(pages(getPaginationItems(3, 5))).toEqual([1, 2, 3, 4, 5])
  })

  it('uses a three-page window near the start', () => {
    expect(pages(getPaginationItems(1, 15))).toEqual([1, 2, 3, [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], 15])
    expect(pages(getPaginationItems(3, 15))).toEqual([1, 2, 3, 4, [5, 6, 7, 8, 9, 10, 11, 12, 13, 14], 15])
  })

  it('centers a three-page window and exposes both gaps', () => {
    expect(pages(getPaginationItems(8, 15))).toEqual([1, [2, 3, 4, 5, 6], 7, 8, 9, [10, 11, 12, 13, 14], 15])
  })

  it('uses a three-page window near the end', () => {
    expect(pages(getPaginationItems(15, 15))).toEqual([1, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 13, 14, 15])
  })

  it('shows a single hidden page instead of an ellipsis', () => {
    expect(pages(getPaginationItems(4, 8))).toEqual([1, 2, 3, 4, 5, [6, 7], 8])
    expect(pages(getPaginationItems(5, 8))).toEqual([1, [2, 3], 4, 5, 6, 7, 8])
  })

  it('clamps an out-of-range current page', () => {
    expect(pages(getPaginationItems(99, 15))).toEqual([1, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 13, 14, 15])
    expect(pages(getPaginationItems(0, 15))).toEqual([1, 2, 3, [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], 15])
  })
})
