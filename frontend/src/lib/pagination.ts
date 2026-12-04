export type PaginationPageItem = { type: 'page'; page: number }
export type PaginationEllipsisItem = { type: 'ellipsis'; pages: number[] }
export type PaginationItem = PaginationPageItem | PaginationEllipsisItem

const WINDOW_SIZE = 3
const SHOW_ALL_LIMIT = 5

const range = (start: number, end: number) =>
  Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index)

/**
 * Susun nomor halaman yang ditampilkan. Total <= 5 memakai semua nomor;
 * lebih dari itu memakai jendela 3 nomor. Halaman yang disembunyikan
 * dikirim lewat item ellipsis agar bisa dibuka di menu floating.
 */
export function getPaginationItems(
  currentPage: number,
  totalPages: number,
): PaginationItem[] {
  const total = Math.max(1, totalPages)
  const current = Math.min(Math.max(1, currentPage), total)

  if (total <= SHOW_ALL_LIMIT) {
    return range(1, total).map((page) => ({ type: 'page', page }))
  }

  const start = Math.min(Math.max(1, current - 1), total - WINDOW_SIZE + 1)
  const end = start + WINDOW_SIZE - 1
  const leftGap = range(2, start - 1)
  const rightGap = range(end + 1, total - 1)

  const items: PaginationItem[] = []
  const pushPage = (page: number) => {
    const exists = items.some((item) => item.type === 'page' && item.page === page)
    if (!exists) items.push({ type: 'page', page })
  }

  pushPage(1)

  if (leftGap.length === 1) pushPage(leftGap[0])
  else if (leftGap.length > 1) items.push({ type: 'ellipsis', pages: leftGap })

  for (let page = start; page <= end; page += 1) pushPage(page)

  if (rightGap.length === 1) pushPage(rightGap[0])
  else if (rightGap.length > 1) items.push({ type: 'ellipsis', pages: rightGap })

  pushPage(total)

  return items
}
