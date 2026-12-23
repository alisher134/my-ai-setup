import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('renders the starter heading and included checks', () => {
    render(<HomePage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'AI-ready React starter' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('list')).toHaveTextContent('TypeScript strict')
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
    expect(screen.getByText('0 of 6 reviewed')).toBeInTheDocument()
  })

  it('lets a user mark a check reviewed and clear it again', async () => {
    const user = userEvent.setup()
    render(<HomePage />)

    const checkbox = screen.getByRole('checkbox', { name: 'TypeScript strict' })
    await user.click(checkbox)

    expect(checkbox).toBeChecked()
    expect(screen.getByText('1 of 6 reviewed')).toBeInTheDocument()

    await user.click(checkbox)

    expect(checkbox).not.toBeChecked()
  })
})
