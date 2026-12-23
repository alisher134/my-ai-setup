import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('loads items and filters them by query', async () => {
    render(<HomePage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'AI-ready React starter' }),
    ).toBeInTheDocument()
    await screen.findByText('Alpha')

    fireEvent.change(screen.getByLabelText('Search items'), { target: { value: 'al' } })
    await waitFor(() => expect(screen.queryByText('Beta')).not.toBeInTheDocument())
    expect(screen.getByText('Alpine')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Search items'), { target: { value: 'zzz' } })
    await screen.findByText('No items found.')
  })
})
