import { describe, expect, it } from 'vitest'

import { resolveSubmissionFilePreviewKind } from './submission-file-preview'

describe('resolveSubmissionFilePreviewKind', () => {
  it('mengenali PDF dari nama berkas', () => {
    expect(
      resolveSubmissionFilePreviewKind({ fileName: 'jawaban-siswa.pdf' }),
    ).toBe('pdf')
  })

  it('mengenali gambar dari MIME', () => {
    expect(
      resolveSubmissionFilePreviewKind({
        fileName: 'tanpa-ekstensi',
        mime: 'image/webp',
      }),
    ).toBe('image')
  })

  it('mengenali video dari URL', () => {
    expect(
      resolveSubmissionFilePreviewKind({
        fileName: 'lampiran',
        url: '/files/attachments/rekaman.mp4',
      }),
    ).toBe('video')
  })

  it('menandai berkas lain agar tidak dipratinjau', () => {
    expect(
      resolveSubmissionFilePreviewKind({ fileName: 'tugas.docx' }),
    ).toBe('other')
  })
})
