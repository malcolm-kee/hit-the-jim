import type { JimPose } from '#/domain/jim-sprites.ts';
import { m } from '#/paraglide/messages.js';

export const DEFAULT_IDLE_SUBTITLE = m.jimSubtitleIdle();
export const DEFAULT_ACTIVE_SUBTITLE = m.jimSubtitleActive();

/** Minimum gap since the most recent finished Workout to count as a long break. */
export const LONG_BREAK_THRESHOLD_MS = 14 * 24 * 60 * 60 * 1000;

/** Local hour range for early morning: [5, 8) → 05:00–07:59. */
export const EARLY_MORNING_START_HOUR = 5;
export const EARLY_MORNING_END_HOUR = 8;

/** Local hour range for late night: >= 22 or < 5 → 22:00–04:59. */
export const LATE_NIGHT_START_HOUR = 22;
export const LATE_NIGHT_END_HOUR = 5;

/**
 * Chance of showing a matching contextual Jim thought instead of the default Home
 * subtitle. Keeping this below 1 leaves room for "Ready when you are." and
 * "Workout waiting for you." even when a context matches.
 */
export const JIM_THOUGHT_CHANCE = 0.65;

export type JimThoughtContext =
  | 'workout-in-progress'
  | 'long-break'
  | 'early-morning'
  | 'late-night';

const JIM_THOUGHT_GETTERS: Readonly<
  Record<JimThoughtContext, readonly [() => string, ...(() => string)[]]>
> = {
  'workout-in-progress': [() => m.jimThoughtWorkoutInProgress()],
  'long-break': [() => m.jimThoughtLongBreak()],
  'early-morning': [() => m.jimThoughtEarlyMorning()],
  'late-night': [() => m.jimThoughtLateNight()],
};

export const JIM_THOUGHTS: Readonly<Record<JimThoughtContext, readonly [string, ...string[]]>> = {
  'workout-in-progress': [m.jimThoughtWorkoutInProgress()],
  'long-break': [m.jimThoughtLongBreak()],
  'early-morning': [m.jimThoughtEarlyMorning()],
  'late-night': [m.jimThoughtLateNight()],
};

export interface LatestFinishedWorkoutInfo {
  /** Epoch ms when the most recent finished Workout was completed. */
  readonly finishedAt: number;
}

export interface JimThoughtInput {
  readonly hasActiveWorkout: boolean;
  readonly latestFinished?: LatestFinishedWorkoutInfo | null;
  readonly now: Date;
}

export interface HomeSubtitleResult {
  readonly text: string;
  readonly context: JimThoughtContext | 'default';
}

export interface HomeIdleJimSpec {
  readonly pose: JimPose;
  /** Optional perch width override in CSS pixels (defaults to the sprite's `displayWidth`). */
  readonly width?: number;
  /** Whether multi-frame animation runs continuously while idle (e.g. sleeping). */
  readonly animate?: boolean;
  /** Whether to show floating pixel `z Z` above Jim. */
  readonly showZzz?: boolean;
}

/**
 * Syncs Jim's idle pose above "Start workout" with the active Home subtitle context.
 * Active-workout ("Resume workout") Home state keeps using the Workout's latest exercise pose.
 */
export const HOME_IDLE_JIM_BY_CONTEXT: Readonly<
  Record<JimThoughtContext | 'default', HomeIdleJimSpec>
> = {
  default: { pose: 'stretch' },
  'workout-in-progress': { pose: 'stretch' },
  'long-break': { pose: 'box' },
  'early-morning': { pose: 'doze', animate: true, showZzz: true },
  'late-night': { pose: 'prowl' },
};

export function resolveHomeIdleJim(context: JimThoughtContext | 'default'): HomeIdleJimSpec {
  return HOME_IDLE_JIM_BY_CONTEXT[context];
}

export function getDefaultHomeSubtitle(hasActiveWorkout: boolean): string {
  return hasActiveWorkout ? m.jimSubtitleActive() : m.jimSubtitleIdle();
}

/**
 * Resolves the highest-priority contextual thought for the current Home visit:
 * 1. Active Workout in progress
 * 2. Returning after a long break (requires prior finished history)
 * 3. Time of day (early morning or late night, local time)
 */
export function resolveJimThoughtContext(input: JimThoughtInput): JimThoughtContext | null {
  if (input.hasActiveWorkout) {
    return 'workout-in-progress';
  }

  if (input.latestFinished) {
    const elapsedMs = input.now.getTime() - input.latestFinished.finishedAt;

    if (elapsedMs >= LONG_BREAK_THRESHOLD_MS) {
      return 'long-break';
    }
  }

  const hour = input.now.getHours();
  if (hour >= EARLY_MORNING_START_HOUR && hour < EARLY_MORNING_END_HOUR) {
    return 'early-morning';
  }
  if (hour >= LATE_NIGHT_START_HOUR || hour < LATE_NIGHT_END_HOUR) {
    return 'late-night';
  }

  return null;
}

/**
 * Selects the subtitle line for Home, occasionally falling back to the baseline
 * copy even when a contextual thought matches.
 */
export function selectHomeSubtitle(
  input: JimThoughtInput,
  rng: () => number = Math.random,
  thoughtChance: number = JIM_THOUGHT_CHANCE,
): HomeSubtitleResult {
  const defaultText = getDefaultHomeSubtitle(input.hasActiveWorkout);
  const context = resolveJimThoughtContext(input);
  if (context === null) {
    return { text: defaultText, context: 'default' };
  }

  if (rng() >= thoughtChance) {
    return { text: defaultText, context: 'default' };
  }

  const lines = JIM_THOUGHT_GETTERS[context];
  const pickRoll = lines.length > 1 ? Math.min(0.999999, Math.max(0, rng())) : 0;
  const index = Math.floor(pickRoll * lines.length);
  const pick = lines[index] ?? lines[0];
  return {
    text: pick(),
    context,
  };
}
