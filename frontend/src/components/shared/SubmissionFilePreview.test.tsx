import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { SubmissionFilePreview } from './SubmissionFilePreview'

vi.mock('@/hooks/files/use-protected-file', () => ({
  useProtectedFile: () => ({
    displayUrl: 'blob:preview',
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null,
  }),
}))

describe('SubmissionFilePreview', () => {
  it('membuka pratinjau PDF tanpa mengunduh', async () => {
    const user = userEvent.setup()
    render(
      <SubmissionFilePreview
        href="/files/attachments/jawaban.pdf"
        fileName="jawaban.pdf"
      />,
    )

    expect(screen.getByRole('button', { name: /unduh/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /pratinjau/i }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByTitle('jawaban.pdf')).toHaveAttribute('src', 'blob:preview')
  })

  it('menyembunyikan pratinjau untuk tipe berkas yang tidak didukung', () => {
    render(
      <SubmissionFilePreview
        href="/files/attachments/tugas.docx"
        fileName="tugas.docx"
      />,
    )

    expect(screen.queryByRole('button', { name: /pratinjau/i })).not.toBeInTheDocument()
    expect(
      screen.getByText('Pratinjau tidak tersedia untuk tipe berkas ini.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /unduh/i })).toBeInTheDocument()
  })
})
