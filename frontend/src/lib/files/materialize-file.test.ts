import { describe, expect, it } from 'vitest'

import { MATERIALIZE_FILE_ERROR_MESSAGE, materializeFile } from './materialize-file'

describe('materializeFile', () => {
  it('clones file content and metadata into a new File', async () => {
    const original = new File(['isi-pdf'], 'tugas.pdf', {
      type: 'application/pdf',
      lastModified: 1700000000000,
    })

    const clone = await materializeFile(original)

    expect(clone).not.toBe(original)
    expect(clone.name).toBe('tugas.pdf')
    expect(clone.type).toBe('application/pdf')
    expect(clone.lastModified).toBe(1700000000000)
    expect(clone.size).toBe(original.size)
    expect(await clone.text()).toBe('isi-pdf')
  })

  it('throws a user-facing message when the file cannot be read', async () => {
    const unreadable = new File([''], 'cloud.pdf', { type: 'application/pdf' })
    Object.defineProperty(unreadable, 'arrayBuffer', {
      value: () => Promise.reject(new DOMException('The file could not be read', 'NotReadableError')),
    })

    await expect(materializeFile(unreadable)).rejects.toThrow(MATERIALIZE_FILE_ERROR_MESSAGE)
  })
})
