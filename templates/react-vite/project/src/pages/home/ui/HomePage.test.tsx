import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  it('renders the starter heading and included checks', () => {
    render(<HomePage />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'AI-ready React starter' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('list')).toHaveTextContent('TypeScript strict');
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
  });
});
