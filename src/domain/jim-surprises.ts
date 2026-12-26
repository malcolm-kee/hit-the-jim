import { formatLocalDate } from '#/domain/clock.ts';
import type { JimPose, JimSurprisePose } from '#/domain/jim-sprites.ts';
import { m } from '#/paraglide/messages.js';

export type JimSurpriseReactionKind =
  | 'tail-flick'
  | 'paw-swipe'
  | 'tongue-boop'
  | 'bean-slap'
  | 'loaf-tuck'
  | 'box-sink'
  | 'gift-drop'
  | 'biscuit-pop'
  | 'floor-melt';

export type JimHomeAftermathProp = 'claw-scratches' | 'plush-mouse';

export interface JimSurpriseReactionSpec {
  readonly kind: JimSurpriseReactionKind;
  /** Duration of the modal reaction animation before auto-navigating Home (ms). */
  readonly durationMs: number;
  /** Short static reaction hold when `prefers-reduced-motion` is enabled (ms). */
  readonly reducedMotionDurationMs: number;
}

export interface JimHomeAftermathSpec {
  /** Pose Jim takes on Home for the rest of the local day. `stretch` stays pettable. */
  readonly pose: JimPose;
  /** Optional perch width override in CSS pixels. */
  readonly width?: number;
  /** Whether multi-frame animation runs on Home (e.g. kneading biscuits). */
  readonly animate?: boolean;
  /** Optional prop displayed alongside `stretch` Jim on Home. */
  readonly prop?: JimHomeAftermathProp;
}

export interface JimSurprise {
  readonly id: JimSurprisePose;
  readonly title: string;
  readonly message: string;
  readonly buttonLabel: string;
}

export interface DailySurpriseAftermath {
  readonly surpriseId: JimSurprisePose;
  readonly workoutId: string;
  /** Local calendar day (`YYYY-MM-DD`) when the surprise button was accepted. */
  readonly date: string;
}

function createSurprise(
  id: JimSurprisePose,
  getTitle: () => string,
  getMessage: () => string,
  getButtonLabel: () => string,
): JimSurprise {
  return {
    id,
    get title() {
      return getTitle();
    },
    get message() {
      return getMessage();
    },
    get buttonLabel() {
      return getButtonLabel();
    },
  };
}

export const JIM_SURPRISES: readonly [JimSurprise, ...JimSurprise[]] = [
  createSurprise(
    'surprise-butt',
    () => m.surpriseButtTitle(),
    () => m.surpriseButtMessage(),
    () => m.surpriseButtButton(),
  ),
  createSurprise(
    'surprise-tummy',
    () => m.surpriseTummyTitle(),
    () => m.surpriseTummyMessage(),
    () => m.surpriseTummyButton(),
  ),
  createSurprise(
    'surprise-blep',
    () => m.surpriseBlepTitle(),
    () => m.surpriseBlepMessage(),
    () => m.surpriseBlepButton(),
  ),
  createSurprise(
    'surprise-high-five',
    () => m.surpriseHighFiveTitle(),
    () => m.surpriseHighFiveMessage(),
    () => m.surpriseHighFiveButton(),
  ),
  createSurprise(
    'surprise-loaf',
    () => m.surpriseLoafTitle(),
    () => m.surpriseLoafMessage(),
    () => m.surpriseLoafButton(),
  ),
  createSurprise(
    'surprise-box',
    () => m.surpriseBoxTitle(),
    () => m.surpriseBoxMessage(),
    () => m.surpriseBoxButton(),
  ),
  createSurprise(
    'surprise-gift',
    () => m.surpriseGiftTitle(),
    () => m.surpriseGiftMessage(),
    () => m.surpriseGiftButton(),
  ),
  createSurprise(
    'surprise-biscuits',
    () => m.surpriseBiscuitsTitle(),
    () => m.surpriseBiscuitsMessage(),
    () => m.surpriseBiscuitsButton(),
  ),
  createSurprise(
    'surprise-sploot',
    () => m.surpriseSplootTitle(),
    () => m.surpriseSplootMessage(),
    () => m.surpriseSplootButton(),
  ),
];

export const JIM_SURPRISE_REACTIONS: Readonly<Record<JimSurprisePose, JimSurpriseReactionSpec>> = {
  // Motion-only reactions transition immediately (`0ms`) under `prefers-reduced-motion`,
  // while frame-swap / overlay / static-pose reactions hold briefly so the static payoff registers.
  'surprise-butt': { kind: 'tail-flick', durationMs: 700, reducedMotionDurationMs: 0 },
  'surprise-tummy': { kind: 'paw-swipe', durationMs: 760, reducedMotionDurationMs: 280 },
  'surprise-blep': { kind: 'tongue-boop', durationMs: 820, reducedMotionDurationMs: 280 },
  'surprise-high-five': { kind: 'bean-slap', durationMs: 700, reducedMotionDurationMs: 0 },
  'surprise-loaf': { kind: 'loaf-tuck', durationMs: 740, reducedMotionDurationMs: 260 },
  'surprise-box': { kind: 'box-sink', durationMs: 780, reducedMotionDurationMs: 260 },
  'surprise-gift': { kind: 'gift-drop', durationMs: 720, reducedMotionDurationMs: 260 },
  'surprise-biscuits': { kind: 'biscuit-pop', durationMs: 800, reducedMotionDurationMs: 0 },
  'surprise-sploot': { kind: 'floor-melt', durationMs: 800, reducedMotionDurationMs: 280 },
};

/**
 * Day-long Home aftermath for each accepted surprise.
 *
 * Prop-based aftermaths keep Jim in `stretch` so tap-to-pet (`stretch-pat` with hand)
 * stays active; pose-based aftermaths swap Jim's perch pose and stay non-interactive.
 */
export const JIM_HOME_AFTERMATHS: Readonly<Record<JimSurprisePose, JimHomeAftermathSpec>> = {
  'surprise-butt': { pose: 'surprise-butt', width: 78 },
  'surprise-tummy': { pose: 'stretch', prop: 'claw-scratches' },
  'surprise-blep': { pose: 'surprise-blep', width: 68 },
  'surprise-high-five': { pose: 'surprise-high-five', width: 72 },
  'surprise-loaf': { pose: 'surprise-loaf', width: 96 },
  'surprise-box': { pose: 'box' },
  'surprise-gift': { pose: 'stretch', prop: 'plush-mouse' },
  'surprise-biscuits': { pose: 'surprise-biscuits', width: 84, animate: true },
  'surprise-sploot': { pose: 'sploot' },
};

const JIM_SURPRISE_IDS: ReadonlySet<string> = new Set(JIM_SURPRISES.map((item) => item.id));

const LAST_SURPRISE_STORAGE_KEY = 'hit-the-jim:last-workout-surprise';
export const DAILY_SURPRISE_AFTERMATH_STORAGE_KEY = 'hit-the-jim:daily-surprise-aftermath';

export function isJimSurprisePose(value: unknown): value is JimSurprisePose {
  return typeof value === 'string' && JIM_SURPRISE_IDS.has(value);
}

export function getJimSurpriseReaction(id: JimSurprisePose): JimSurpriseReactionSpec {
  return JIM_SURPRISE_REACTIONS[id];
}

export function getJimHomeAftermath(id: JimSurprisePose): JimHomeAftermathSpec {
  return JIM_HOME_AFTERMATHS[id];
}

/**
 * Picks a random workout-completion surprise, avoiding an immediate repeat of
 * `lastSeenId` whenever more than one surprise exists.
 */
export function pickJimSurprise(
  lastSeenId?: string | null,
  rng: () => number = Math.random,
): JimSurprise {
  const pool =
    lastSeenId && JIM_SURPRISES.length > 1
      ? JIM_SURPRISES.filter((item) => item.id !== lastSeenId)
      : JIM_SURPRISES;
  const clamped = Math.min(0.999999, Math.max(0, rng()));
  const index = Math.floor(clamped * pool.length);
  return pool[index] ?? JIM_SURPRISES[0];
}

function defaultStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readLastSurpriseId(): string | null {
  const storage = defaultStorage();
  if (!storage) return null;
  try {
    return storage.getItem(LAST_SURPRISE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeLastSurpriseId(id: JimSurprisePose): void {
  const storage = defaultStorage();
  if (!storage) return;
  try {
    storage.setItem(LAST_SURPRISE_STORAGE_KEY, id);
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

export function pickAndRememberJimSurprise(rng: () => number = Math.random): JimSurprise {
  const surprise = pickJimSurprise(readLastSurpriseId(), rng);
  writeLastSurpriseId(surprise.id);
  return surprise;
}

function parseDailyAftermath(raw: string | null): DailySurpriseAftermath | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate = parsed as Record<string, unknown>;
    if (
      !isJimSurprisePose(candidate.surpriseId) ||
      typeof candidate.workoutId !== 'string' ||
      candidate.workoutId.length === 0 ||
      typeof candidate.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(candidate.date)
    ) {
      return null;
    }
    return {
      surpriseId: candidate.surpriseId,
      workoutId: candidate.workoutId,
      date: candidate.date,
    };
  } catch {
    return null;
  }
}

/**
 * Persists today's accepted workout surprise aftermath until 12:00 AM local time.
 * Accepting a second workout's surprise on the same day overwrites the earlier one.
 */
export function saveDailySurpriseAftermath(
  surpriseId: JimSurprisePose,
  workoutId: string,
  now: Date = new Date(),
  storage: Storage | null = defaultStorage(),
): DailySurpriseAftermath {
  const record: DailySurpriseAftermath = {
    surpriseId,
    workoutId,
    date: formatLocalDate(now),
  };
  if (storage) {
    try {
      storage.setItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage quota or private-mode failures.
    }
  }
  return record;
}

/**
 * Reads today's accepted surprise aftermath. Automatically clears and returns `null`
 * if the stored record belongs to a previous local calendar day (past 12:00 AM) or
 * is malformed.
 */
export function readDailySurpriseAftermath(
  now: Date = new Date(),
  storage: Storage | null = defaultStorage(),
): DailySurpriseAftermath | null {
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  const parsed = parseDailyAftermath(raw);
  const currentDate = formatLocalDate(now);
  if (!parsed || parsed.date !== currentDate) {
    try {
      storage.removeItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY);
    } catch {
      // Ignore storage errors during cleanup.
    }
    return null;
  }
  return parsed;
}

/**
 * Clears today's stored surprise aftermath. When `workoutId` is provided, only clears
 * if the stored aftermath belongs to that specific Workout (so deleting an older
 * Workout in History leaves today's aftermath intact).
 */
export function clearDailySurpriseAftermath(
  workoutId?: string,
  storage: Storage | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    if (workoutId !== undefined) {
      const parsed = parseDailyAftermath(storage.getItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY));
      if (parsed && parsed.workoutId !== workoutId) return;
    }
    storage.removeItem(DAILY_SURPRISE_AFTERMATH_STORAGE_KEY);
  } catch {
    // Ignore storage errors during cleanup.
  }
}
