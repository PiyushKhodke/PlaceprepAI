import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import ScoreGauge from '../pages/Resume/components/ScoreGauge';

describe('ScoreGauge Component', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders "Interview Ready" badge for scores >= 80', () => {
    render(<ScoreGauge score={85} />);

    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(screen.getByText('85')).toBeInTheDocument();
    expect(screen.getByText('ATS Score')).toBeInTheDocument();
    expect(screen.getByText('Interview Ready')).toBeInTheDocument();
  });

  it('renders "Competitive" badge for scores between 60 and 79', () => {
    render(<ScoreGauge score={68} />);

    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(screen.getByText('68')).toBeInTheDocument();
    expect(screen.getByText('Competitive')).toBeInTheDocument();
  });

  it('renders "Needs Work" badge for scores below 60', () => {
    render(<ScoreGauge score={45} />);

    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(screen.getByText('45')).toBeInTheDocument();
    expect(screen.getByText('Needs Work')).toBeInTheDocument();
  });
});
