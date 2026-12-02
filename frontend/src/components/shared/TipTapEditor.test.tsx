import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ThemeProvider } from '@/providers/theme-provider'

import { TiptapEditor } from './TipTapEditor'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
})

function renderEditor(initialContent: string) {
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TiptapEditor initialContent={initialContent} onChange={() => {}} />
      </ThemeProvider>
    </QueryClientProvider>,
  )
}

describe('TiptapEditor', () => {
  it('sinkron dengan initialContent baru dari parent setelah discard', async () => {
    const { container, rerender } = renderEditor('<p>konten asli</p>')

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror')?.textContent).toContain(
        'konten asli',
      )
    })

    rerender(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <TiptapEditor
            initialContent="<p>konten setelah discard</p>"
            onChange={() => {}}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(container.querySelector('.ProseMirror')?.textContent).toContain(
        'konten setelah discard',
      )
    })
  })
})
