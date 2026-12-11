import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { DummyGalleryItem } from '@/lib/gallery/dummy-gallery'

type HookOptions = {
  page: number
  perPage: number
  search: string
  variant: string
}

type HookResult = {
  items: DummyGalleryItem[]
  meta: { total: number; per_page: number; current_page: number; total_pages: number }
  isLoading: boolean
  error: string | null
  reload: () => Promise<void>
  create: () => Promise<void>
  update: () => Promise<void>
  remove: () => Promise<void>
}

const gallery = vi.hoisted(() => ({
  calls: [] as HookOptions[],
  result: null as HookResult | null,
}))

vi.mock('@/lib/gallery/dummy-gallery', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/gallery/dummy-gallery')>()
  return {
    ...actual,
    useDummyGallery: (options: HookOptions) => {
      gallery.calls.push(options)
      return gallery.result
    },
  }
})

vi.mock('@/components/playful/NothingGalleryLottieIllustration', () => ({
  NothingGalleryLottieIllustration: () => <div data-testid="gallery-illustration" />,
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import { GalleryManagementPanel } from './GalleryManagementPanel'

function item(uid: string): DummyGalleryItem {
  return {
    uid,
    src: `https://example.test/${uid}.jpg`,
    alt: `Caption ${uid}`,
    caption: `Caption ${uid}`,
    variant: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }
}

function result(overrides: Partial<HookResult> = {}): HookResult {
  return {
    items: [item('a')],
    meta: { total: 1, per_page: 15, current_page: 1, total_pages: 1 },
    isLoading: false,
    error: null,
    reload: vi.fn().mockResolvedValue(undefined),
    create: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

function lastCall(): HookOptions {
  const call = gallery.calls.at(-1)
  if (!call) throw new Error('useDummyGallery was never called')
  return call
}

describe('GalleryManagementPanel search, filter, view, and pagination', () => {
  beforeEach(() => {
    gallery.calls.length = 0
    gallery.result = result()
  })

  it('debounces the caption search and resets the page to 1', async () => {
    const user = userEvent.setup({ delay: null })
    gallery.result = result({
      items: [item('a')],
      meta: { total: 45, per_page: 15, current_page: 1, total_pages: 3 },
    })

    render(<GalleryManagementPanel />)

    await user.click(screen.getByRole('button', { name: 'Halaman 2' }))
    await waitFor(() => expect(lastCall().page).toBe(2))

    await user.type(screen.getByLabelText('Cari caption foto'), 'kegiatan')

    expect(gallery.calls.some((call) => call.search === 'keg')).toBe(false)

    await waitFor(() => expect(lastCall()).toMatchObject({ search: 'kegiatan', page: 1 }))
  })

  it('distinguishes a filtered empty result from an empty gallery', async () => {
    const user = userEvent.setup({ delay: null })
    gallery.result = result({
      items: [],
      meta: { total: 0, per_page: 15, current_page: 1, total_pages: 1 },
    })

    render(<GalleryManagementPanel />)

    expect(screen.getByText('Belum ada foto galeri')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Cari caption foto'), 'zzz')

    await waitFor(() => expect(screen.getByText('Tidak ada foto yang cocok')).toBeInTheDocument())
    expect(
      screen.getByRole('button', { name: /Reset Pencarian & Filter/i }),
    ).toBeInTheDocument()
  })

  it('exposes the active view mode and renders the selected view', async () => {
    const user = userEvent.setup()
    render(<GalleryManagementPanel />)

    const gridButton = screen.getByRole('button', { name: 'Tampilan Grid Kartu' })
    const tableButton = screen.getByRole('button', { name: 'Tampilan Daftar Tabel' })

    expect(gridButton).toHaveAttribute('aria-pressed', 'true')
    expect(tableButton).toHaveAttribute('aria-pressed', 'false')

    await user.click(tableButton)

    expect(tableButton).toHaveAttribute('aria-pressed', 'true')
    expect(gridButton).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('columnheader', { name: 'Caption Cerita' })).toBeInTheDocument()
  })

  it('jumps to a page typed in the compact mobile pagination', async () => {
    const user = userEvent.setup()
    gallery.result = result({
      items: [item('a')],
      meta: { total: 60, per_page: 15, current_page: 1, total_pages: 4 },
    })

    render(<GalleryManagementPanel />)

    await user.click(screen.getByRole('button', { name: /Lompat ke halaman/i }))

    const input = await screen.findByLabelText('Nomor halaman')
    await user.clear(input)
    await user.type(input, '3')
    await user.click(screen.getByRole('button', { name: 'Pergi' }))

    await waitFor(() => expect(lastCall().page).toBe(3))
  })

  it('clamps a typed page to the available range', async () => {
    const user = userEvent.setup()
    gallery.result = result({
      items: [item('a')],
      meta: { total: 60, per_page: 15, current_page: 1, total_pages: 4 },
    })

    render(<GalleryManagementPanel />)

    await user.click(screen.getByRole('button', { name: /Lompat ke halaman/i }))

    const input = await screen.findByLabelText('Nomor halaman')
    await user.clear(input)
    await user.type(input, '99')
    await user.click(screen.getByRole('button', { name: 'Pergi' }))

    await waitFor(() => expect(lastCall().page).toBe(4))
  })

  it('clamps the page when the result total shrinks', async () => {
    const user = userEvent.setup()
    gallery.result = result({
      items: [item('a')],
      meta: { total: 60, per_page: 15, current_page: 1, total_pages: 4 },
    })

    const { rerender } = render(<GalleryManagementPanel />)

    await user.click(screen.getByRole('button', { name: 'Halaman 4' }))
    await waitFor(() => expect(lastCall().page).toBe(4))

    gallery.result = result({
      items: [item('a')],
      meta: { total: 15, per_page: 15, current_page: 4, total_pages: 1 },
    })
    rerender(<GalleryManagementPanel />)

    await waitFor(() => expect(lastCall().page).toBe(1))
  })
})
