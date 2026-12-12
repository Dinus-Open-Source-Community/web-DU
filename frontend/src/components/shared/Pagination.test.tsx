import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Pagination } from './Pagination'

describe('Pagination mobile jump', () => {
  it('offers the jump control and moves to the typed page', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()

    render(
      <Pagination currentPage={1} totalPages={5} onPageChange={onPageChange} alwaysShow />,
    )

    await user.click(screen.getByRole('button', { name: /Lompat ke halaman/i }))

    const input = await screen.findByLabelText('Nomor halaman')
    await user.clear(input)
    await user.type(input, '4')
    await user.click(screen.getByRole('button', { name: 'Pergi' }))

    expect(onPageChange).toHaveBeenCalledWith(4)
  })
})
