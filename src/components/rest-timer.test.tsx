import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RestTimer } from './rest-timer.tsx';

describe('RestTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T00:00:00.000Z'));
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    window.localStorage.clear();
  });

  it('starts at 00:00 with Start enabled and Reset disabled', () => {
    render(<RestTimer workoutId="workout-1" />);

    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('00:00');
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Reset rest timer' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('counts up on Start, pauses, resumes, and resets manually', () => {
    render(<RestTimer workoutId="workout-1" />);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Reset rest timer' }) as HTMLButtonElement).disabled,
    ).toBe(false);

    act(() => {
      vi.advanceTimersByTime(65_000);
    });
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('01:05');

    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('01:05');

    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('01:15');

    fireEvent.click(screen.getByRole('button', { name: 'Reset rest timer' }));
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('00:00');
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Reset rest timer' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('preserves accurate elapsed time across unmount and remount', () => {
    const { unmount } = render(<RestTimer workoutId="workout-1" />);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('00:15');

    unmount();

    // Simulate 90 seconds passing while the phone was locked or app closed.
    vi.setSystemTime(Date.now() + 90_000);

    render(<RestTimer workoutId="workout-1" />);
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('01:45');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });
});
