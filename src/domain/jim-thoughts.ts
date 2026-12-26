import type { JimPose } from '#/domain/jim-sprites.ts';
import type { Category } from '#/domain/types.ts';

export const DEFAULT_IDLE_SUBTITLE = 'Ready when you are.';
export const DEFAULT_ACTIVE_SUBTITLE = 'Workout waiting for you.';

/** How long after finishing a Workout it still counts as "just finished". */
export const JUST_FINISHED_WINDOW_MS = 2 * 60 * 60 * 1000;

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
  | 'post-leg-day'
  | 'long-break'
  | 'early-morning'
  | 'late-night';

export const JIM_THOUGHTS: Readonly<Record<JimThoughtContext, readonly [string, ...string[]]>> = {
  'workout-in-progress': ['I kept the bench warm.'],
  'post-leg-day': ['Good luck with the stairs.'],
  'long-break': ["Oh good, you're here. I found a box."],
  'early-morning': ['We could still go back to bed.'],
  'late-night': ['Finally. My operating hours.'],
};

export interface LatestFinishedWorkoutInfo {
  /** Epoch ms when the most recent finished Workout was completed. */
  readonly finishedAt: number;
  /** Resolved Exercise categories from live Blocks in that Workout (unknown omitted). */
  readonly categories: readonly Category[];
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
  'post-leg-day': { pose: 'sploot' },
  'long-break': { pose: 'box' },
  'early-morning': { pose: 'doze', animate: true, showZzz: true },
  'late-night': { pose: 'prowl' },
};

export function resolveHomeIdleJim(context: JimThoughtContext | 'default'): HomeIdleJimSpec {
  return HOME_IDLE_JIM_BY_CONTEXT[context];
}

export function getDefaultHomeSubtitle(hasActiveWorkout: boolean): string {
  return hasActiveWorkout ? DEFAULT_ACTIVE_SUBTITLE : DEFAULT_IDLE_SUBTITLE;
}

/**
 * Resolves the highest-priority contextual thought for the current Home visit:
 * 1. Active Workout in progress
 * 2. Just-finished Workout that included a legs Exercise
 * 3. Returning after a long break (requires prior finished history)
 * 4. Time of day (early morning or late night, local time)
 */
export function resolveJimThoughtContext(input: JimThoughtInput): JimThoughtContext | null {
  if (input.hasActiveWorkout) {
    return 'workout-in-progress';
  }

  if (input.latestFinished) {
    const elapsedMs = input.now.getTime() - input.latestFinished.finishedAt;

    if (
      elapsedMs >= 0 &&
      elapsedMs <= JUST_FINISHED_WINDOW_MS &&
      input.latestFinished.categories.includes('legs')
    ) {
      return 'post-leg-day';
    }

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

  const lines = JIM_THOUGHTS[context];
  const pickRoll = lines.length > 1 ? Math.min(0.999999, Math.max(0, rng())) : 0;
  const index = Math.floor(pickRoll * lines.length);
  return {
    text: lines[index] ?? lines[0],
    context,
  };
}
