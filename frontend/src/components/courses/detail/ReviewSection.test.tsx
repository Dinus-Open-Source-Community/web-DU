import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { CourseUnifiedReviewHub } from './ReviewSection'

describe('CourseUnifiedReviewHub review composer', () => {
  it('shows the composer for an eligible student who has not reviewed', () => {
    render(
      <CourseUnifiedReviewHub
        rating={0}
        totalReviews={0}
        reviews={[]}
        canReview
        onSubmitReview={vi.fn()}
      />,
    )

    expect(screen.getByText('Bagikan pengalamanmu')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kirim ulasan' })).toBeInTheDocument()
  })

  it('hides the composer after the student has reviewed', () => {
    render(
      <CourseUnifiedReviewHub
        rating={5}
        totalReviews={1}
        reviews={[]}
        canReview
        hasReviewed
        onSubmitReview={vi.fn()}
      />,
    )

    expect(screen.queryByText('Bagikan pengalamanmu')).not.toBeInTheDocument()
  })

  it('submits the selected rating and trimmed comment', async () => {
    const user = userEvent.setup()
    const onSubmitReview = vi.fn().mockResolvedValue(undefined)

    render(
      <CourseUnifiedReviewHub
        rating={0}
        totalReviews={0}
        reviews={[]}
        canReview
        onSubmitReview={onSubmitReview}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Beri 5 bintang' }))
    await user.type(screen.getByLabelText('Komentar'), '  Materinya jelas.  ')
    await user.click(screen.getByRole('button', { name: 'Kirim ulasan' }))

    await waitFor(() =>
      expect(onSubmitReview).toHaveBeenCalledWith({ rating: 5, comment: 'Materinya jelas.' }),
    )
  })

  it('shows a validation error when rating is empty', async () => {
    const user = userEvent.setup()
    const onSubmitReview = vi.fn()

    render(
      <CourseUnifiedReviewHub
        rating={0}
        totalReviews={0}
        reviews={[]}
        canReview
        onSubmitReview={onSubmitReview}
      />,
    )

    await user.type(screen.getByLabelText('Komentar'), 'Komentar tanpa rating')
    await user.click(screen.getByRole('button', { name: 'Kirim ulasan' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Pilih rating bintang terlebih dahulu.')
    expect(onSubmitReview).not.toHaveBeenCalled()
  })
})
