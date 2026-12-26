import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockPlayChime, mockUnlockAudio } = vi.hoisted(() => ({
  mockPlayChime: vi.fn(),
  mockUnlockAudio: vi.fn(),
}));

vi.mock('#/lib/rest-timer-audio.ts', () => ({
  playRestMilestoneChime: mockPlayChime,
  unlockRestTimerAudio: mockUnlockAudio,
}));

import { RestTimer } from './rest-timer.tsx';

function installMockWakeLock() {
  const release = vi.fn().mockResolvedValue(undefined);
  const request = vi.fn().mockImplementation(async () => ({
    released: false,
    type: 'screen' as const,
    release,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onrelease: null,
  }));

  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request },
  });

  return { request, release };
}

describe('RestTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T00:00:00.000Z'));
    window.localStorage.clear();
    mockPlayChime.mockReset();
    mockUnlockAudio.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    window.localStorage.clear();
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: undefined,
    });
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
    expect(mockUnlockAudio).toHaveBeenCalledTimes(1);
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

  it('highlights and chimes once each at 3m and 5m, and respects mute toggle', () => {
    render(<RestTimer workoutId="workout-1" />);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    act(() => {
      vi.advanceTimersByTime(179_000);
    });
    expect(screen.queryByText('3m+')).toBeNull();
    expect(mockPlayChime).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('03:00');
    expect(screen.getByText('3m+')).toBeTruthy();
    expect(mockPlayChime).toHaveBeenCalledTimes(1);
    expect(mockPlayChime).toHaveBeenLastCalledWith('3m');

    // Pausing and resuming past 3m must not replay the 3m chime.
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(mockPlayChime).toHaveBeenCalledTimes(1);

    // Crossing 5m triggers the 5m visual badge and chime once.
    act(() => {
      vi.advanceTimersByTime(120_000);
    });
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('05:00');
    expect(screen.getByText('5m+')).toBeTruthy();
    expect(mockPlayChime).toHaveBeenCalledTimes(2);
    expect(mockPlayChime).toHaveBeenLastCalledWith('5m');

    // Resetting clears the milestone; muting via options suppresses future chimes until re-enabled.
    fireEvent.click(screen.getByRole('button', { name: 'Reset rest timer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rest timer options' }));
    fireEvent.click(screen.getByRole('switch', { name: '3m & 5m chime' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    act(() => {
      vi.advanceTimersByTime(185_000);
    });
    expect(screen.getByText('3m+')).toBeTruthy();
    expect(mockPlayChime).toHaveBeenCalledTimes(2);

    // Unmuting after 3m does not retroactively chime for 3m, but will chime for 5m.
    fireEvent.click(screen.getByRole('switch', { name: '3m & 5m chime' }));
    expect(mockPlayChime).toHaveBeenCalledTimes(2);
    act(() => {
      vi.advanceTimersByTime(120_000);
    });
    expect(mockPlayChime).toHaveBeenCalledTimes(3);
    expect(mockPlayChime).toHaveBeenLastCalledWith('5m');
  });

  it('preserves accurate elapsed time across unmount and remount without replaying past chimes', () => {
    const { unmount } = render(<RestTimer workoutId="workout-1" />);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('00:15');

    unmount();

    // Simulate 3m 30s passing while the app was closed.
    vi.setSystemTime(Date.now() + 210_000);

    render(<RestTimer workoutId="workout-1" />);
    expect(screen.getByRole('timer', { name: 'Rest duration' }).textContent).toBe('03:45');
    expect(screen.getByText('3m+')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(mockPlayChime).not.toHaveBeenCalled();
  });

  it('acquires Screen Wake Lock while running and releases on pause or toggle off', async () => {
    const { request, release } = installMockWakeLock();

    render(<RestTimer workoutId="workout-1" />);
    expect(request).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('screen');

    act(() => {
      vi.advanceTimersByTime(1_000);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    });
    expect(release).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    });
    expect(request).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Rest timer options' }));

    await act(async () => {
      fireEvent.click(screen.getByRole('switch', { name: 'Keep screen on' }));
    });
    expect(release).toHaveBeenCalledTimes(2);
  });

  it('perches Jim on the rest timer, animates resting frames, and celebrates logged sets', () => {
    const { container, rerender } = render(<RestTimer workoutId="workout-1" />);

    const getPerch = () => container.querySelector('[data-jim-pose]') as HTMLElement;

    // Idle -> sit
    expect(getPerch().dataset.jimPose).toBe('sit');
    expect(getPerch().dataset.jimFrame).toBe('0');

    // Start resting -> flop with 2-frame stepped animation
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(getPerch().dataset.jimPose).toBe('flop');
    expect(getPerch().dataset.jimFrame).toBe('0');

    act(() => {
      vi.advanceTimersByTime(650);
    });
    expect(getPerch().dataset.jimFrame).toBe('1');

    // Pausing stops frame stepping and settles cleanly on frame 0
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(getPerch().dataset.jimPose).toBe('flop');
    expect(getPerch().dataset.jimFrame).toBe('0');

    // Resuming past 3m switches Jim to doze
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    act(() => {
      vi.advanceTimersByTime(185_000);
    });
    expect(getPerch().dataset.jimPose).toBe('doze');

    // Logging a set briefly switches Jim to squat (generic fallback) with a SET badge, then returns to doze
    rerender(<RestTimer workoutId="workout-1" setLoggedEvent={{ setNumber: 3, nonce: 1 }} />);
    expect(getPerch().dataset.jimPose).toBe('squat');
    expect(screen.getByText('SET 3!')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2_500);
    });
    expect(getPerch().dataset.jimPose).toBe('doze');
    expect(screen.queryByText('SET 3!')).toBeNull();

    // Logging a set for a mapped exercise celebrates with that exercise's custom Jim sprite
    rerender(
      <RestTimer
        workoutId="workout-1"
        setLoggedEvent={{
          setNumber: 4,
          nonce: 2,
          exercise: { id: 'builtin:dumbbell-biceps-curl', name: 'Dumbbell Biceps Curl' },
        }}
      />,
    );
    expect(getPerch().dataset.jimPose).toBe('dumbbell-biceps-curl');
    expect(screen.getByText('SET 4!')).toBeTruthy();
  });

  it('defaults to the last undone exercise when idle and falls back to sit when all are done', () => {
    const { container, rerender } = render(
      <RestTimer
        workoutId="workout-2"
        activeExercise={{ id: 'builtin:dumbbell-row', name: 'Dumbbell Row' }}
      />,
    );

    const getPerch = () => container.querySelector('[data-jim-pose]') as HTMLElement;

    expect(getPerch().dataset.jimPose).toBe('dumbbell-row');

    // Starting rest switches Jim to flop; resetting returns to the active exercise pose
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(getPerch().dataset.jimPose).toBe('flop');

    fireEvent.click(screen.getByRole('button', { name: 'Reset rest timer' }));
    expect(getPerch().dataset.jimPose).toBe('dumbbell-row');

    // Marking all exercises done returns idle Jim to sit
    rerender(<RestTimer workoutId="workout-2" activeExercise={null} />);
    expect(getPerch().dataset.jimPose).toBe('sit');
  });
});
