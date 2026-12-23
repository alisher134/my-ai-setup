import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HomePage } from './HomePage'

describe('HomePage', () => {
  it('renders the starter heading and the full task list', () => {
    render(<HomePage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'AI-ready React starter' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(800)
    expect(screen.getByText('800 tasks shown')).toBeInTheDocument()
  })

  it('filters tasks by query and frontend category', () => {
    render(<HomePage />)

    fireEvent.change(screen.getByLabelText('Search tasks'), { target: { value: 'Task 12' } })
    expect(screen.getAllByRole('listitem').length).toBeLessThan(800)

    fireEvent.change(screen.getByLabelText('Search tasks'), { target: { value: '' } })
    fireEvent.click(screen.getByLabelText('Only frontend'))

    expect(screen.getAllByRole('listitem')).toHaveLength(267)
    expect(screen.getByText('267 tasks shown')).toBeInTheDocument()
  })
})
