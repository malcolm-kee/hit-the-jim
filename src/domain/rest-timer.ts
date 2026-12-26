// Ephemeral count-up rest timer for an in-progress Workout.
//
// Tracks elapsed time via epoch timestamps (`startedAt` + accumulated `elapsedMs`)
// rather than counting interval ticks, so the timer stays accurate even when a
// phone screen locks or a mobile browser suspends JavaScript in the background.
// State is persisted per Workout in localStorage (not Dexie) because rest time is
// a live-session utility, not synced workout history (CONTEXT.md / ADR 0001).

export interface RestTimerState {
  /** Accumulated elapsed milliseconds prior to the current running span. */
  elapsedMs: number;
  /** Epoch ms when the current running span started, or null when idle/paused. */
  startedAt: number | null;
}

export const INITIAL_REST_TIMER_STATE: RestTimerState = {
  elapsedMs: 0,
  startedAt: null,
};

export function isRestTimerRunning(state: RestTimerState): boolean {
  return state.startedAt !== null;
}

export function getRestTimerElapsedMs(state: RestTimerState, nowMs: number): number {
  const runningMs = state.startedAt !== null ? Math.max(0, nowMs - state.startedAt) : 0;
  return Math.max(0, state.elapsedMs) + runningMs;
}

export function startRestTimer(state: RestTimerState, nowMs: number): RestTimerState {
  if (state.startedAt !== null) return state;
  return {
    elapsedMs: Math.max(0, state.elapsedMs),
    startedAt: nowMs,
  };
}

export function pauseRestTimer(state: RestTimerState, nowMs: number): RestTimerState {
  if (state.startedAt === null) return state;
  return {
    elapsedMs: getRestTimerElapsedMs(state, nowMs),
    startedAt: null,
  };
}

export function resetRestTimer(): RestTimerState {
  return INITIAL_REST_TIMER_STATE;
}

/**
 * Formats an elapsed duration in whole seconds as `MM:SS` under one hour
 * (e.g. `00:00`, `01:45`) and `H:MM:SS` at one hour or longer (e.g. `1:02:05`).
 */
export function formatRestDuration(elapsedMs: number): string {
  const totalSeconds = Math.floor(Math.max(0, elapsedMs) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const REST_MILESTONE_3M_MS = 3 * 60 * 1000;
export const REST_MILESTONE_5M_MS = 5 * 60 * 1000;

export type RestTimerMilestone = 'none' | '3m' | '5m';

export function getRestTimerMilestone(elapsedMs: number): RestTimerMilestone {
  if (elapsedMs >= REST_MILESTONE_5M_MS) return '5m';
  if (elapsedMs >= REST_MILESTONE_3M_MS) return '3m';
  return 'none';
}

export interface RestTimerPreferences {
  chimeEnabled: boolean;
  wakeLockEnabled: boolean;
}

export const DEFAULT_REST_TIMER_PREFERENCES: RestTimerPreferences = {
  chimeEnabled: true,
  wakeLockEnabled: true,
};

const STORAGE_KEY_PREFIX = 'hit-the-jim:rest-timer:';
const PREFERENCES_STORAGE_KEY = 'hit-the-jim:rest-timer-prefs';

export function getRestTimerStorageKey(workoutId: string): string {
  return `${STORAGE_KEY_PREFIX}${workoutId}`;
}

export function parseRestTimerState(raw: string | null): RestTimerState {
  if (!raw) return INITIAL_REST_TIMER_STATE;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return INITIAL_REST_TIMER_STATE;
    const candidate = parsed as Record<string, unknown>;
    const elapsedMs = candidate.elapsedMs;
    const startedAt = candidate.startedAt;
    const validElapsed =
      typeof elapsedMs === 'number' && Number.isFinite(elapsedMs) && elapsedMs >= 0;
    const validStartedAt =
      startedAt === null || (typeof startedAt === 'number' && Number.isFinite(startedAt));
    if (!validElapsed || !validStartedAt) return INITIAL_REST_TIMER_STATE;
    return { elapsedMs, startedAt };
  } catch {
    return INITIAL_REST_TIMER_STATE;
  }
}

export function loadRestTimerState(workoutId: string): RestTimerState {
  if (typeof window === 'undefined') return INITIAL_REST_TIMER_STATE;
  try {
    return parseRestTimerState(window.localStorage.getItem(getRestTimerStorageKey(workoutId)));
  } catch {
    return INITIAL_REST_TIMER_STATE;
  }
}

export function saveRestTimerState(workoutId: string, state: RestTimerState): void {
  if (typeof window === 'undefined') return;
  try {
    const key = getRestTimerStorageKey(workoutId);
    if (state.elapsedMs === 0 && state.startedAt === null) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Ignore storage failures (e.g. private browsing quota restrictions).
  }
}

export function clearRestTimerState(workoutId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getRestTimerStorageKey(workoutId));
  } catch {
    // Ignore storage failures.
  }
}

export function parseRestTimerPreferences(raw: string | null): RestTimerPreferences {
  if (!raw) return DEFAULT_REST_TIMER_PREFERENCES;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_REST_TIMER_PREFERENCES;
    const candidate = parsed as Record<string, unknown>;
    return {
      chimeEnabled:
        typeof candidate.chimeEnabled === 'boolean'
          ? candidate.chimeEnabled
          : DEFAULT_REST_TIMER_PREFERENCES.chimeEnabled,
      wakeLockEnabled:
        typeof candidate.wakeLockEnabled === 'boolean'
          ? candidate.wakeLockEnabled
          : DEFAULT_REST_TIMER_PREFERENCES.wakeLockEnabled,
    };
  } catch {
    return DEFAULT_REST_TIMER_PREFERENCES;
  }
}

export function loadRestTimerPreferences(): RestTimerPreferences {
  if (typeof window === 'undefined') return DEFAULT_REST_TIMER_PREFERENCES;
  try {
    return parseRestTimerPreferences(window.localStorage.getItem(PREFERENCES_STORAGE_KEY));
  } catch {
    return DEFAULT_REST_TIMER_PREFERENCES;
  }
}

export function saveRestTimerPreferences(prefs: RestTimerPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage failures.
  }
}
