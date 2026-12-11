import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { IGalleryListResponse } from '@/services/gallery'

const galleryService = vi.hoisted(() => ({
  fetchGalleries: vi.fn(),
}))

vi.mock('@/services/gallery', () => ({
  fetchGalleries: galleryService.fetchGalleries,
  createGalleryItem: vi.fn(),
  updateGalleryItem: vi.fn(),
  deleteGalleryItem: vi.fn(),
}))

import { useDummyGallery } from './dummy-gallery'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function response(uid: string): IGalleryListResponse {
  return {
    galleries: [
      {
        uid,
        image_url: `https://example.test/${uid}.jpg`,
        caption: `Caption ${uid}`,
        variant: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ],
    meta: {
      total: 1,
      per_page: 15,
      current_page: 1,
      total_pages: 1,
    },
  }
}

describe('useDummyGallery request ordering', () => {
  beforeEach(() => {
    galleryService.fetchGalleries.mockReset()
  })

  it('ignores a stale response when a newer search resolves first', async () => {
    const first = deferred<IGalleryListResponse>()
    const latest = deferred<IGalleryListResponse>()

    galleryService.fetchGalleries.mockImplementation((params: { search?: string }) => {
      if (params.search === 'a') return first.promise
      if (params.search === 'ab') return latest.promise
      throw new Error(`Unexpected search: ${params.search}`)
    })

    const { result, rerender } = renderHook(
      ({ search }: { search: string }) => useDummyGallery({ page: 1, perPage: 15, search }),
      { initialProps: { search: 'a' } },
    )

    await waitFor(() => {
      expect(galleryService.fetchGalleries).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'a' }),
      )
    })

    rerender({ search: 'ab' })

    await waitFor(() => {
      expect(galleryService.fetchGalleries).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'ab' }),
      )
    })

    await act(async () => {
      latest.resolve(response('latest'))
      await latest.promise
    })

    await waitFor(() => {
      expect(result.current.items.map((item) => item.uid)).toEqual(['latest'])
    })

    await act(async () => {
      first.resolve(response('stale'))
      await first.promise
    })

    expect(result.current.items.map((item) => item.uid)).toEqual(['latest'])
  })
})
