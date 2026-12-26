import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { JimPerch } from '#/components/jim-perch.tsx';
import { HomeAftermathPropView } from '#/components/jim-surprise-art.tsx';
import {
  DAILY_SURPRISE_AFTERMATH_STORAGE_KEY,
  type DailySurpriseAftermath,
  getJimHomeAftermath,
  saveDailySurpriseAftermath,
} from '#/domain/jim-surprises.ts';
import { useDailyAftermath } from '#/lib/use-daily-aftermath.ts';

function HomeAftermathProbe({
  aftermath,
  getNow,
}: {
  aftermath: DailySurpriseAftermath | null;
  getNow: () => Date;
}) {
  const [petCount, setPetCount] = useState(0);
  const active = useDailyAftermath(aftermath, { getNow });
  const spec = active ? getJimHomeAftermath(active.surpriseId) : null;
  const pose = spec ? spec.pose : 'stretch';
  const canPetJim = pose === 'stretch';

  return (
    <section data-jim-aftermath={active?.surpriseId ?? ''}>
      {spec?.prop && <HomeAftermathPropView prop={spec.prop} />}
      <JimPerch
        pose={canPetJim && petCount > 0 ? 'stretch-pat' : pose}
        width={spec?.width}
        onClick={canPetJim ? () => setPetCount((n) => n + 1) : undefined}
        ariaLabel={canPetJim ? 'Pet Jim' : undefined}
      />
      <span data-testid="pet-count">{petCount}</span>
    </section>
  );
}

describe('useDailyAftermath & Home aftermath rendering', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('keeps prop-based aftermaths pettable with stretch-pat and renders their pixel prop', () => {
    const now = new Date(2026, 11, 26, 15, 0, 0, 0);
    const saved = saveDailySurpriseAftermath('surprise-gift', 'workout-1', now);

    const { container } = render(<HomeAftermathProbe aftermath={saved} getNow={() => now} />);

    expect(container.querySelector('[data-jim-aftermath="surprise-gift"]')).toBeTruthy();
    expect(container.querySelector('[data-jim-aftermath-prop="plush-mouse"]')).toBeTruthy();

    const petButton = screen.getByRole('button', { name: 'Pet Jim' });
    expect(petButton.getAttribute('data-jim-pose')).toBe('stretch');
    fireEvent.click(petButton);
    expect(petButton.getAttribute('data-jim-pose')).toBe('stretch-pat');
    expect(screen.getByTestId('pet-count').textContent).toBe('1');
  });

  it('keeps pose-based aftermaths non-interactive (no petting reaction)', () => {
    const now = new Date(2026, 11, 26, 15, 0, 0, 0);
    const saved = saveDailySurpriseAftermath('surprise-loaf', 'workout-1', now);

    const { container } = render(<HomeAftermathProbe aftermath={saved} getNow={() => now} />);

    expect(container.querySelector('[data-jim-pose="surprise-loaf"]')).toBeTruthy();
    expect(container.querySelector('[data-jim-aftermath-prop]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pet Jim' })).toBeNull();
  });

  it('automatically expires and clears localStorage when crossing 12:00 AM local time', () => {
    vi.useFakeTimers();
    const beforeMidnight = new Date(2026, 11, 26, 23, 59, 59, 0);
    vi.setSystemTime(beforeMidnight);

    const saved = saveDailySurpriseAftermath('surprise-biscuits', 'workout-1', beforeMidnight);
    const { container } = render(
      <HomeAftermathProbe aftermath={saved} getNow={() => new Date()} />,
    );

    expect(container.querySelector('[data-jim-pose="surprise-biscuits"]')).toBeTruthy();

    // Advance 1.1 seconds across 12:00:00 AM local time.
    act(() => {
      vi.advanceTimersByTime(1100);
    });

    expect(container.querySelector('[data-jim-pose="stretch"]')).toBeTruthy();
    expect(window.localStorage.getItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY)).toBeNull();
  });

  it('expires on window focus if the device slept across midnight', () => {
    let current = new Date(2026, 11, 26, 22, 0, 0, 0);
    const saved = saveDailySurpriseAftermath('surprise-sploot', 'workout-1', current);

    const { container } = render(<HomeAftermathProbe aftermath={saved} getNow={() => current} />);
    expect(container.querySelector('[data-jim-pose="sploot"]')).toBeTruthy();

    // Simulate waking up the next morning.
    current = new Date(2026, 11, 27, 7, 30, 0, 0);
    fireEvent.focus(window);

    expect(container.querySelector('[data-jim-pose="stretch"]')).toBeTruthy();
    expect(window.localStorage.getItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY)).toBeNull();
  });

  it('reschedules if the midnight timer fires slightly early (e.g. clock adjusted backward)', () => {
    vi.useFakeTimers();
    let current = new Date(2026, 11, 26, 23, 59, 59, 0);
    const saved = saveDailySurpriseAftermath('surprise-loaf', 'workout-1', current);

    const { container } = render(<HomeAftermathProbe aftermath={saved} getNow={() => current} />);
    expect(container.querySelector('[data-jim-pose="surprise-loaf"]')).toBeTruthy();

    // Timer wakes after 1100ms, but system clock was adjusted backward by 1s (still Dec 26).
    current = new Date(2026, 11, 26, 23, 59, 59, 500);
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(container.querySelector('[data-jim-pose="surprise-loaf"]')).toBeTruthy();

    // Now the rescheduled timer fires past midnight and expires the aftermath.
    current = new Date(2026, 11, 27, 0, 0, 1, 0);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(container.querySelector('[data-jim-pose="stretch"]')).toBeTruthy();
    expect(window.localStorage.getItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY)).toBeNull();
  });
});
