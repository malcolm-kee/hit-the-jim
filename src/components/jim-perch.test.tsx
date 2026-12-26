import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { JimPerch } from './jim-perch.tsx';

describe('JimPerch', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: undefined,
    });
  });

  it('renders a non-interactive decorative container by default', () => {
    const { container } = render(<JimPerch pose="stretch" />);

    expect(screen.queryByRole('button')).toBeNull();
    const perch = container.querySelector('[data-jim-pose="stretch"]');
    expect(perch?.tagName).toBe('DIV');
    expect(perch?.getAttribute('aria-hidden')).toBe('true');
    expect(perch?.className).toContain('pointer-events-none');
  });

  it('renders an interactive button when onClick is provided', () => {
    const onPet = vi.fn();
    render(<JimPerch pose="stretch" onClick={onPet} ariaLabel="Pet Jim" />);

    const button = screen.getByRole('button', { name: 'Pet Jim' });
    expect(button.getAttribute('data-jim-pose')).toBe('stretch');
    expect(button.className).toContain('pointer-events-auto');

    fireEvent.click(button);
    expect(onPet).toHaveBeenCalledTimes(1);
  });

  it('applies the pat bounce class for animated stretch-pat unless reduced motion is active', () => {
    const { container } = render(
      <JimPerch
        pose="stretch-pat"
        animate
        reactionKey={1}
        onClick={() => {}}
        ariaLabel="Pet Jim"
      />,
    );

    const img = container.querySelector('img');
    expect(img?.getAttribute('src')).toBe('/jim/stretch-pat.webp');
    expect(img?.className).toContain('jim-pat-bounce');

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    cleanup();
    const reduced = render(
      <JimPerch
        pose="stretch-pat"
        animate
        reactionKey={2}
        onClick={() => {}}
        ariaLabel="Pet Jim"
      />,
    );
    expect(reduced.container.querySelector('img')?.className).not.toContain('jim-pat-bounce');
  });

  it('applies the workout rep bounce animation for custom exercise poses when animated', () => {
    const { container } = render(<JimPerch pose="dumbbell-biceps-curl" animate />);
    const img = container.querySelector('img');
    expect(img?.getAttribute('src')).toBe('/jim/dumbbell-biceps-curl.webp');
    expect(img?.className).toContain('jim-squat-rep');
  });
});
