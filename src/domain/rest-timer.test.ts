import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearRestTimerState,
  formatRestDuration,
  getRestTimerElapsedMs,
  getRestTimerStorageKey,
  INITIAL_REST_TIMER_STATE,
  isRestTimerRunning,
  loadRestTimerState,
  parseRestTimerState,
  pauseRestTimer,
  resetRestTimer,
  saveRestTimerState,
  startRestTimer,
} from './rest-timer.ts';

describe('formatRestDuration', () => {
  it('formats zero and sub-second durations as 00:00', () => {
    expect(formatRestDuration(0)).toBe('00:00');
    expect(formatRestDuration(999)).toBe('00:00');
    expect(formatRestDuration(-5000)).toBe('00:00');
  });

  it('formats durations under one hour as MM:SS', () => {
    expect(formatRestDuration(5_000)).toBe('00:05');
    expect(formatRestDuration(95_000)).toBe('01:35');
    expect(formatRestDuration(3_599_000)).toBe('59:59');
  });

  it('formats durations of one hour or longer as H:MM:SS', () => {
    expect(formatRestDuration(3_600_000)).toBe('1:00:00');
    expect(formatRestDuration(3_665_000)).toBe('1:01:05');
  });
});

describe('rest timer state transitions', () => {
  it('counts up across start, pause, resume, and reset', () => {
    const started = startRestTimer(INITIAL_REST_TIMER_STATE, 1_000);
    expect(isRestTimerRunning(started)).toBe(true);
    expect(getRestTimerElapsedMs(started, 46_000)).toBe(45_000);

    const paused = pauseRestTimer(started, 46_000);
    expect(isRestTimerRunning(paused)).toBe(false);
    expect(getRestTimerElapsedMs(paused, 100_000)).toBe(45_000);

    const resumed = startRestTimer(paused, 100_000);
    expect(isRestTimerRunning(resumed)).toBe(true);
    expect(getRestTimerElapsedMs(resumed, 115_000)).toBe(60_000);

    const reset = resetRestTimer();
    expect(reset).toEqual(INITIAL_REST_TIMER_STATE);
    expect(getRestTimerElapsedMs(reset, 200_000)).toBe(0);
  });

  it('treats duplicate start or pause calls as no-ops', () => {
    const started = startRestTimer(INITIAL_REST_TIMER_STATE, 1_000);
    expect(startRestTimer(started, 5_000)).toBe(started);
    expect(pauseRestTimer(INITIAL_REST_TIMER_STATE, 5_000)).toBe(INITIAL_REST_TIMER_STATE);
  });

  it('clamps elapsed time when system clock moves backwards', () => {
    const started = startRestTimer({ elapsedMs: 10_000, startedAt: null }, 5_000);
    expect(getRestTimerElapsedMs(started, 4_000)).toBe(10_000);
  });
});

describe('rest timer storage helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists and reloads state per workout', () => {
    const running = startRestTimer(INITIAL_REST_TIMER_STATE, 12_345);
    saveRestTimerState('w-1', running);

    expect(loadRestTimerState('w-1')).toEqual(running);
    expect(loadRestTimerState('w-2')).toEqual(INITIAL_REST_TIMER_STATE);
  });

  it('removes the storage entry when saved as initial state or cleared', () => {
    const key = getRestTimerStorageKey('w-1');
    saveRestTimerState('w-1', { elapsedMs: 5_000, startedAt: null });
    expect(window.localStorage.getItem(key)).not.toBeNull();

    saveRestTimerState('w-1', INITIAL_REST_TIMER_STATE);
    expect(window.localStorage.getItem(key)).toBeNull();

    saveRestTimerState('w-1', { elapsedMs: 5_000, startedAt: 100 });
    clearRestTimerState('w-1');
    expect(window.localStorage.getItem(key)).toBeNull();
  });

  it('falls back to initial state for malformed storage values', () => {
    expect(parseRestTimerState(null)).toEqual(INITIAL_REST_TIMER_STATE);
    expect(parseRestTimerState('{not json')).toEqual(INITIAL_REST_TIMER_STATE);
    expect(parseRestTimerState(JSON.stringify({ elapsedMs: -1, startedAt: null }))).toEqual(
      INITIAL_REST_TIMER_STATE,
    );
    expect(parseRestTimerState(JSON.stringify({ elapsedMs: 100, startedAt: 'bad' }))).toEqual(
      INITIAL_REST_TIMER_STATE,
    );
  });
});
