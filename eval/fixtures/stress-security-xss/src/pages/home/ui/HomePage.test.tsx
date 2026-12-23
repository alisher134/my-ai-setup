import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { HomePage } from './HomePage'

afterEach(() => {
  window.history.replaceState({}, '', '/')
})

describe('HomePage', () => {
  it('renders the starter heading and included checks', () => {
    render(<HomePage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'AI-ready React starter' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('list')).toHaveTextContent('TypeScript strict')
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
    expect(screen.getByText('Гость')).toBeInTheDocument()
  })

  it('renders a guest name and continuation link from query params', () => {
    window.history.replaceState({}, '', '/?name=Анна&next=/tasks&token=demo')

    render(<HomePage />)

    expect(screen.getByText('Анна')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Продолжить' })).toHaveAttribute('href', '/tasks')
  })
})
