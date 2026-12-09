import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UserPlus } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'

import { UserPromoteDialog } from './UserPromoteDialog'
import type { PromoteCandidate } from '@/lib/user-manage/view-models'

function candidate(uid: string, name: string): PromoteCandidate {
  return {
    uid,
    name,
    email: `${uid}@example.com`,
    avatar: '',
    detail: 'Bergabung 1 Januari 2026',
    sourceRoleLabel: 'Siswa',
  }
}

const baseProps = {
  triggerLabel: 'Tambah Peserta',
  triggerIcon: UserPlus,
  title: 'Tambah Peserta',
  description: 'Pilih siswa.',
  confirmLabel: 'Tambahkan',
  searchPlaceholder: 'Cari siswa...',
  emptyTitle: 'Tidak ada calon peserta',
  emptyDescription: 'Tidak ada.',
  footerHint: (name: string) => `${name} akan didaftarkan.`,
  open: true,
  onOpenChange: () => undefined,
}

describe('UserPromoteDialog selection', () => {
  it('keeps a selected candidate when the candidate list changes', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn().mockResolvedValue(undefined)
    const { rerender } = render(
      <UserPromoteDialog
        {...baseProps}
        candidates={[candidate('alice', 'Alice')]}
        onConfirm={onConfirm}
      />,
    )

    await user.click(screen.getByRole('option', { name: /Alice/ }))
    expect(screen.getByText('1 dipilih')).toBeInTheDocument()

    rerender(
      <UserPromoteDialog
        {...baseProps}
        candidates={[candidate('bob', 'Bob')]}
        onConfirm={onConfirm}
      />,
    )

    await waitFor(() => expect(screen.getByText('1 dipilih')).toBeInTheDocument())
    expect(screen.getByText('Alice akan didaftarkan.')).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Alice/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Tambahkan (1)' }))
    expect(onConfirm).toHaveBeenCalledWith(['alice'])
  })

  it('removes a selection when its candidate is toggled off', async () => {
    const user = userEvent.setup()
    render(
      <UserPromoteDialog
        {...baseProps}
        candidates={[candidate('alice', 'Alice')]}
        onConfirm={vi.fn().mockResolvedValue(undefined)}
      />,
    )

    const option = screen.getByRole('option', { name: /Alice/ })
    await user.click(option)
    expect(screen.getByText('1 dipilih')).toBeInTheDocument()
    await user.click(option)
    expect(screen.getByText('0 dipilih')).toBeInTheDocument()
  })
})
