import type { JimSurprisePose } from '#/domain/jim-sprites.ts';

export interface JimSurprise {
  readonly id: JimSurprisePose;
  readonly title: string;
  readonly message: string;
  readonly buttonLabel: string;
}

export const JIM_SURPRISES: readonly [JimSurprise, ...JimSurprise[]] = [
  {
    id: 'surprise-butt',
    title: 'Highest honor',
    message: "Jim trusts you so much he's showing you his butt. Don't make it weird.",
    buttonLabel: 'Thanks, Jim',
  },
  {
    id: 'surprise-tummy',
    title: "It's a trap",
    message: 'You earned two belly rubs. A third one is entirely at your own risk.',
    buttonLabel: 'Risk it',
  },
  {
    id: 'surprise-blep',
    title: 'No thoughts, just gains',
    message: 'You lifted heavy things. Jim forgot to put his tongue back in.',
    buttonLabel: 'Fair trade',
  },
  {
    id: 'surprise-high-five',
    title: 'Bean slap!',
    message: 'High five! Please wash your hands before touching the toe beans.',
    buttonLabel: 'Slap the beans',
  },
  {
    id: 'surprise-loaf',
    title: 'Fresh out the oven',
    message: "Workout's done. Jim has officially retracted all limbs for recovery.",
    buttonLabel: 'Good loaf',
  },
  {
    id: 'surprise-box',
    title: 'If I fits, I sits',
    message: 'Zero personal space, maximum pride. Great session, human.',
    buttonLabel: 'Cozy',
  },
  {
    id: 'surprise-gift',
    title: 'A trophy for you',
    message: 'You did the lifting, so Jim hunted this plush mouse for your post-workout protein.',
    buttonLabel: 'Accept gift',
  },
  {
    id: 'surprise-biscuits',
    title: "Biscuit factory's open",
    message: "Jim's kneading your gym towel to help with the muscle soreness. You're welcome.",
    buttonLabel: 'Order up',
  },
  {
    id: 'surprise-sploot',
    title: 'Full sploot mode',
    message: 'Legs cooked. Spine optional. Jim recommends lying on the floor for 10 minutes.',
    buttonLabel: 'Floor time',
  },
];

const LAST_SURPRISE_STORAGE_KEY = 'hit-the-jim:last-workout-surprise';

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

function readLastSurpriseId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LAST_SURPRISE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeLastSurpriseId(id: JimSurprisePose): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_SURPRISE_STORAGE_KEY, id);
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

export function pickAndRememberJimSurprise(rng: () => number = Math.random): JimSurprise {
  const surprise = pickJimSurprise(readLastSurpriseId(), rng);
  writeLastSurpriseId(surprise.id);
  return surprise;
}
