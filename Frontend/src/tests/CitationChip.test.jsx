import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import CitationChip from '../pages/Chat/components/CitationChip';

describe('CitationChip Component', () => {
  it('renders nothing if citation prop is missing', () => {
    const { container } = render(<CitationChip citation={null} onClick={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders citation number and company name', () => {
    const citation = {
      n: 2,
      title: 'TCS NQT Interview Experience',
      company: 'TCS',
      year: 2024,
    };

    render(<CitationChip citation={citation} onClick={vi.fn()} />);

    expect(screen.getByText('[2]')).toBeInTheDocument();
    expect(screen.getByText('TCS')).toBeInTheDocument();
  });

  it('triggers onClick handler when clicked', () => {
    const handleClick = vi.fn();
    const citation = {
      n: 1,
      title: 'Operating Systems Guide',
    };

    render(<CitationChip citation={citation} onClick={handleClick} />);

    const chip = screen.getByRole('button');
    fireEvent.click(chip);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
