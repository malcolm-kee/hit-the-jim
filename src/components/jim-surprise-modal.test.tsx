import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { JIM_SURPRISES } from '#/domain/jim-surprises.ts';

import { JimSurpriseModal } from './jim-surprise-modal.tsx';

function getSurprise(id: (typeof JIM_SURPRISES)[number]['id']) {
  const found = JIM_SURPRISES.find((item) => item.id === id);
  if (!found) throw new Error(`Missing surprise ${id}`);
  return found;
}

describe('JimSurpriseModal', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: undefined,
    });
  });

  it('renders nothing when surprise is null', () => {
    const { container } = render(<JimSurpriseModal surprise={null} onDismiss={() => {}} />);
    expect(container.innerHTML).toBe('');
  });

  it('shows the surprise image, cheeky copy, and calls onDismiss when the action button is clicked', () => {
    const onDismiss = vi.fn();
    const surprise = getSurprise('surprise-butt');
    render(<JimSurpriseModal surprise={surprise} onDismiss={onDismiss} />);

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText(surprise.title)).toBeTruthy();
    expect(screen.getByText(surprise.message)).toBeTruthy();

    const img = screen.getByRole('img');
    expect(img.getAttribute('src')).toBe('/jim/surprise-butt.webp');

    fireEvent.click(screen.getByRole('button', { name: surprise.buttonLabel }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('animates 2-frame biscuits sprite and respects prefers-reduced-motion', () => {
    vi.useFakeTimers();
    const biscuits = getSurprise('surprise-biscuits');
    render(<JimSurpriseModal surprise={biscuits} onDismiss={() => {}} />);

    const dialog = screen.getByRole('dialog');
    const stage = dialog.querySelector('[data-jim-frame]');
    expect(stage?.getAttribute('data-jim-frame')).toBe('0');

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(stage?.getAttribute('data-jim-frame')).toBe('1');

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(stage?.getAttribute('data-jim-frame')).toBe('0');

    cleanup();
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

    render(<JimSurpriseModal surprise={biscuits} onDismiss={() => {}} />);
    const reducedStage = screen.getByRole('dialog').querySelector('[data-jim-frame]');
    expect(reducedStage?.getAttribute('data-jim-frame')).toBe('0');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(reducedStage?.getAttribute('data-jim-frame')).toBe('0');
  });
});
