import type { RestTimerMilestone } from '#/domain/rest-timer.ts';

export type JimExercisePose =
  | 'squat'
  | 'barbell-deadlift'
  | 'cable-lat-pulldown'
  | 'dumbbell-bench-press'
  | 'dumbbell-biceps-curl'
  | 'dumbbell-hammer-curl'
  | 'dumbbell-incline-bench-press'
  | 'dumbbell-lateral-raise'
  | 'dumbbell-romanian-deadlift'
  | 'dumbbell-row'
  | 'dumbbell-shoulder-press'
  | 'lying-tricep-extension'
  | 'seated-shoulder-press';

export type JimSurprisePose =
  | 'surprise-butt'
  | 'surprise-tummy'
  | 'surprise-blep'
  | 'surprise-high-five'
  | 'surprise-loaf'
  | 'surprise-box'
  | 'surprise-gift'
  | 'surprise-biscuits'
  | 'surprise-sploot';

export type JimPose =
  | 'stretch'
  | 'stretch-pat'
  | 'box'
  | 'sploot'
  | 'prowl'
  | 'sit'
  | 'peek'
  | 'flop'
  | 'doze'
  | 'surprise-blep-tuck'
  | 'surprise-box-sink'
  | 'surprise-gift-drop'
  | JimExercisePose
  | JimSurprisePose;

/** Generic workout fallback pose used for exercises without a dedicated custom sprite. */
export const DEFAULT_WORKOUT_JIM_POSE: JimExercisePose = 'squat';

export interface JimExerciseRef {
  readonly id?: string;
  readonly name?: string;
}

export interface JimSpriteSpec {
  readonly id: JimPose;
  /** Ordered frame URLs under `/jim/`. Multi-frame poses share a union-aligned bounding box. */
  readonly frames: readonly [string, ...string[]];
  readonly frameWidth: number;
  readonly frameHeight: number;
  /** Playback rate in frames per second for animated poses; `0` means static. */
  readonly fps: number;
  /**
   * Normalized Y coordinate (`0..1` from top of frame) of the flat horizontal surface contact
   * line where Jim's paws/legs/belly rest on the host element's top border.
   *
   * Anything below `surfaceY` intentionally drapes slightly onto the front edge of the border.
   * Sprites are authored on a 0-degree flat 2D side-view ground plane so front paws, belly,
   * and rear legs all share this horizontal plane without floating limbs.
   */
  readonly surfaceY: number;
  /** Default rendered width in CSS pixels. */
  readonly displayWidth: number;
  readonly alt: string;
}

export const JIM_SPRITES: Readonly<Record<JimPose, JimSpriteSpec>> = {
  stretch: {
    id: 'stretch',
    frames: ['/jim/stretch.webp'],
    frameWidth: 200,
    frameHeight: 169,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 94,
    alt: 'Jim the gym cat stretching',
  },
  'stretch-pat': {
    id: 'stretch-pat',
    frames: ['/jim/stretch-pat.webp'],
    frameWidth: 200,
    frameHeight: 169,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 94,
    alt: 'A hand patting Jim the gym cat while stretching',
  },
  box: {
    id: 'box',
    frames: ['/jim/box.webp'],
    frameWidth: 200,
    frameHeight: 157,
    fps: 0,
    surfaceY: 0.98,
    displayWidth: 84,
    alt: 'Jim the gym cat sitting happily inside a cardboard box',
  },
  sploot: {
    id: 'sploot',
    frames: ['/jim/sploot.webp'],
    frameWidth: 200,
    frameHeight: 59,
    fps: 0,
    surfaceY: 0.93,
    displayWidth: 108,
    alt: 'Jim the gym cat melted flat in a full sploot',
  },
  prowl: {
    id: 'prowl',
    frames: ['/jim/prowl.webp'],
    frameWidth: 200,
    frameHeight: 170,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 94,
    alt: 'Jim the gym cat crouched wide-eyed on the prowl',
  },
  sit: {
    id: 'sit',
    frames: ['/jim/sit.webp'],
    frameWidth: 160,
    frameHeight: 162,
    fps: 0,
    surfaceY: 0.94,
    displayWidth: 52,
    alt: 'Jim the gym cat sitting beside a dumbbell',
  },
  peek: {
    id: 'peek',
    frames: ['/jim/peek.webp'],
    frameWidth: 160,
    frameHeight: 216,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 72,
    alt: 'Jim the gym cat peeking curiously around the edge',
  },
  squat: {
    id: 'squat',
    frames: ['/jim/squat.webp'],
    frameWidth: 200,
    frameHeight: 140,
    fps: 0,
    surfaceY: 0.93,
    displayWidth: 74,
    alt: 'Jim the gym cat attempting a barbell squat',
  },
  'barbell-deadlift': {
    id: 'barbell-deadlift',
    frames: ['/jim/barbell-deadlift.webp'],
    frameWidth: 200,
    frameHeight: 148,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 76,
    alt: 'Jim the gym cat doing a barbell deadlift',
  },
  'cable-lat-pulldown': {
    id: 'cable-lat-pulldown',
    frames: ['/jim/cable-lat-pulldown.webp'],
    frameWidth: 200,
    frameHeight: 248,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 60,
    alt: 'Jim the gym cat doing a cable lat pulldown',
  },
  'dumbbell-bench-press': {
    id: 'dumbbell-bench-press',
    frames: ['/jim/dumbbell-bench-press.webp'],
    frameWidth: 200,
    frameHeight: 163,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 78,
    alt: 'Jim the gym cat doing a dumbbell bench press',
  },
  'dumbbell-biceps-curl': {
    id: 'dumbbell-biceps-curl',
    frames: ['/jim/dumbbell-biceps-curl.webp'],
    frameWidth: 200,
    frameHeight: 198,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 62,
    alt: 'Jim the gym cat doing dumbbell biceps curls',
  },
  'dumbbell-hammer-curl': {
    id: 'dumbbell-hammer-curl',
    frames: ['/jim/dumbbell-hammer-curl.webp'],
    frameWidth: 160,
    frameHeight: 162,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 56,
    alt: 'Jim the gym cat doing dumbbell hammer curls',
  },
  'dumbbell-incline-bench-press': {
    id: 'dumbbell-incline-bench-press',
    frames: ['/jim/dumbbell-incline-bench-press.webp'],
    frameWidth: 200,
    frameHeight: 191,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 68,
    alt: 'Jim the gym cat doing a dumbbell incline bench press',
  },
  'dumbbell-lateral-raise': {
    id: 'dumbbell-lateral-raise',
    frames: ['/jim/dumbbell-lateral-raise.webp'],
    frameWidth: 200,
    frameHeight: 183,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 66,
    alt: 'Jim the gym cat doing dumbbell lateral raises',
  },
  'dumbbell-romanian-deadlift': {
    id: 'dumbbell-romanian-deadlift',
    frames: ['/jim/dumbbell-romanian-deadlift.webp'],
    frameWidth: 160,
    frameHeight: 152,
    fps: 0,
    surfaceY: 0.94,
    displayWidth: 60,
    alt: 'Jim the gym cat doing a dumbbell Romanian deadlift',
  },
  'dumbbell-row': {
    id: 'dumbbell-row',
    frames: ['/jim/dumbbell-row.webp'],
    frameWidth: 200,
    frameHeight: 190,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 66,
    alt: 'Jim the gym cat doing a dumbbell row',
  },
  'dumbbell-shoulder-press': {
    id: 'dumbbell-shoulder-press',
    frames: ['/jim/dumbbell-shoulder-press.webp'],
    frameWidth: 200,
    frameHeight: 195,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 64,
    alt: 'Jim the gym cat doing a dumbbell shoulder press',
  },
  'lying-tricep-extension': {
    id: 'lying-tricep-extension',
    frames: ['/jim/lying-tricep-extension.webp'],
    frameWidth: 200,
    frameHeight: 164,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 78,
    alt: 'Jim the gym cat doing a lying tricep extension',
  },
  'seated-shoulder-press': {
    id: 'seated-shoulder-press',
    frames: ['/jim/seated-shoulder-press.webp'],
    frameWidth: 200,
    frameHeight: 175,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 66,
    alt: 'Jim the gym cat doing a seated shoulder press',
  },
  flop: {
    id: 'flop',
    frames: ['/jim/flop-0.webp', '/jim/flop-1.webp'],
    frameWidth: 200,
    frameHeight: 108,
    fps: 1.6,
    surfaceY: 0.96,
    displayWidth: 96,
    alt: 'Jim the gym cat flopped flat while resting',
  },
  doze: {
    id: 'doze',
    frames: ['/jim/doze-0.webp', '/jim/doze-1.webp'],
    frameWidth: 200,
    frameHeight: 105,
    fps: 1.1,
    surfaceY: 0.94,
    displayWidth: 92,
    alt: 'Jim the gym cat curled up asleep during a long rest',
  },
  'surprise-butt': {
    id: 'surprise-butt',
    frames: ['/jim/surprise-butt.webp'],
    frameWidth: 200,
    frameHeight: 207,
    fps: 0,
    surfaceY: 0.91,
    displayWidth: 168,
    alt: 'Jim the gym cat proudly raising his rump and tail while looking back with a smile',
  },
  'surprise-tummy': {
    id: 'surprise-tummy',
    frames: ['/jim/surprise-tummy.webp'],
    frameWidth: 220,
    frameHeight: 109,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 196,
    alt: 'Jim the gym cat rolled happily onto his back showing his fluffy tummy',
  },
  'surprise-blep': {
    id: 'surprise-blep',
    frames: ['/jim/surprise-blep.webp'],
    frameWidth: 180,
    frameHeight: 218,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 152,
    alt: 'Jim the gym cat tilting his head with a tiny pink blep tongue sticking out',
  },
  'surprise-blep-tuck': {
    id: 'surprise-blep-tuck',
    frames: ['/jim/surprise-blep-tuck.webp'],
    frameWidth: 180,
    frameHeight: 218,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 152,
    alt: 'Jim the gym cat briefly tucking his tongue back into a tidy smile',
  },
  'surprise-high-five': {
    id: 'surprise-high-five',
    frames: ['/jim/surprise-high-five.webp'],
    frameWidth: 180,
    frameHeight: 199,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 156,
    alt: 'Jim the gym cat raising one paw to show his pink toe beans for a high five',
  },
  'surprise-loaf': {
    id: 'surprise-loaf',
    frames: ['/jim/surprise-loaf.webp'],
    frameWidth: 200,
    frameHeight: 135,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 184,
    alt: 'Jim the gym cat tucked into a perfect calico bread loaf with all paws hidden',
  },
  'surprise-box': {
    id: 'surprise-box',
    frames: ['/jim/surprise-box.webp'],
    frameWidth: 200,
    frameHeight: 202,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 168,
    alt: 'Jim the gym cat squeezed snugly inside a tiny cardboard box',
  },
  'surprise-box-sink': {
    id: 'surprise-box-sink',
    frames: ['/jim/surprise-box-sink.webp'],
    frameWidth: 200,
    frameHeight: 202,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 168,
    alt: 'Jim the gym cat sunk deep inside his cardboard box with only his ears peeking out',
  },
  'surprise-gift': {
    id: 'surprise-gift',
    frames: ['/jim/surprise-gift.webp'],
    frameWidth: 180,
    frameHeight: 192,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 156,
    alt: 'Jim the gym cat sitting proudly with a tiny plush toy mouse gift in his mouth',
  },
  'surprise-gift-drop': {
    id: 'surprise-gift-drop',
    frames: ['/jim/surprise-gift-drop.webp'],
    frameWidth: 180,
    frameHeight: 192,
    fps: 0,
    surfaceY: 0.96,
    displayWidth: 156,
    alt: 'Jim the gym cat smiling proudly after dropping his plush toy mouse gift for you',
  },
  'surprise-biscuits': {
    id: 'surprise-biscuits',
    frames: ['/jim/surprise-biscuits-0.webp', '/jim/surprise-biscuits-1.webp'],
    frameWidth: 200,
    frameHeight: 186,
    fps: 2.4,
    surfaceY: 0.96,
    displayWidth: 176,
    alt: 'Jim the gym cat happily making biscuits on a folded blue gym towel',
  },
  'surprise-sploot': {
    id: 'surprise-sploot',
    frames: ['/jim/surprise-sploot.webp'],
    frameWidth: 220,
    frameHeight: 136,
    fps: 0,
    surfaceY: 0.95,
    displayWidth: 196,
    alt: 'Jim the gym cat sprawled flat in a full froggy sploot showing his back toe beans',
  },
};

const WORKOUT_JIM_POSES: ReadonlySet<JimPose> = new Set<JimExercisePose>([
  'squat',
  'barbell-deadlift',
  'cable-lat-pulldown',
  'dumbbell-bench-press',
  'dumbbell-biceps-curl',
  'dumbbell-hammer-curl',
  'dumbbell-incline-bench-press',
  'dumbbell-lateral-raise',
  'dumbbell-romanian-deadlift',
  'dumbbell-row',
  'dumbbell-shoulder-press',
  'lying-tricep-extension',
  'seated-shoulder-press',
]);

const EXERCISE_ID_TO_JIM_POSE: Readonly<Record<string, JimExercisePose>> = {
  'builtin:barbell-back-squat': 'squat',
  'builtin:barbell-deadlift': 'barbell-deadlift',
  'builtin:cable-lat-pulldown': 'cable-lat-pulldown',
  'builtin:dumbbell-bench-press': 'dumbbell-bench-press',
  'builtin:dumbbell-biceps-curl': 'dumbbell-biceps-curl',
  'builtin:dumbbell-hammer-curl': 'dumbbell-hammer-curl',
  'builtin:dumbbell-incline-bench-press': 'dumbbell-incline-bench-press',
  'builtin:dumbbell-lateral-raise': 'dumbbell-lateral-raise',
  'builtin:dumbbell-row': 'dumbbell-row',
  'builtin:dumbbell-shoulder-press': 'dumbbell-shoulder-press',
};

const EXERCISE_NAME_TO_JIM_POSE: Readonly<Record<string, JimExercisePose>> = {
  'barbell back squat': 'squat',
  'barbell deadlift': 'barbell-deadlift',
  'cable lat pulldown': 'cable-lat-pulldown',
  'dumbbell bench press': 'dumbbell-bench-press',
  'dumbbell biceps curl': 'dumbbell-biceps-curl',
  'dumbbell bicep curl': 'dumbbell-biceps-curl',
  'dumbbell hammer curl': 'dumbbell-hammer-curl',
  'dumbbell incline bench press': 'dumbbell-incline-bench-press',
  'dumbbell lateral raise': 'dumbbell-lateral-raise',
  'dumbbell romanian deadlift': 'dumbbell-romanian-deadlift',
  'dumbbell rdl': 'dumbbell-romanian-deadlift',
  'dumbbell row': 'dumbbell-row',
  'dumbbell shoulder press': 'dumbbell-shoulder-press',
  'laying tricep extension': 'lying-tricep-extension',
  'lying tricep extension': 'lying-tricep-extension',
  'laying triceps extension': 'lying-tricep-extension',
  'lying triceps extension': 'lying-tricep-extension',
  'seated shoulder press': 'seated-shoulder-press',
  'seated dumbbell shoulder press': 'seated-shoulder-press',
};

export function isWorkoutJimPose(pose: JimPose): pose is JimExercisePose {
  return WORKOUT_JIM_POSES.has(pose);
}

/**
 * Resolves the custom workout sprite for a given Exercise (built-in by stable id,
 * or custom by normalized name), falling back to the generic workout sprite (`squat`)
 * for any exercise without a dedicated illustration.
 */
export function resolveExerciseJimPose(exercise?: JimExerciseRef | null): JimExercisePose {
  if (!exercise) return DEFAULT_WORKOUT_JIM_POSE;

  if (exercise.id) {
    const byId = EXERCISE_ID_TO_JIM_POSE[exercise.id];
    if (byId) return byId;
  }

  if (exercise.name) {
    const normalized = exercise.name.trim().toLowerCase().replace(/\s+/g, ' ');
    const byName = EXERCISE_NAME_TO_JIM_POSE[normalized];
    if (byName) return byName;
  }

  return DEFAULT_WORKOUT_JIM_POSE;
}

export interface WorkoutBlockJimSource {
  readonly done: boolean;
  readonly exercise?: JimExerciseRef | null;
  readonly block?: { readonly exerciseId: string };
}

/**
 * Returns the Exercise from the last Block in the Workout that is not marked done,
 * or `null` when there are no undone Blocks (fresh session or everything done).
 */
export function findLastUndoneExercise(
  blocks: readonly WorkoutBlockJimSource[],
): JimExerciseRef | null {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const entry = blocks[i];
    if (entry && !entry.done) {
      if (entry.exercise) return entry.exercise;
      if (entry.block?.exerciseId) return { id: entry.block.exerciseId };
      return {};
    }
  }
  return null;
}

export interface RestTimerJimState {
  readonly running: boolean;
  readonly hasElapsed: boolean;
  readonly milestone: RestTimerMilestone;
  readonly celebratingSet: boolean;
  readonly celebratingExercise?: JimExerciseRef | null;
  /** Last undone exercise in the workout — drives Jim's default idle pose when present. */
  readonly activeExercise?: JimExerciseRef | null;
}

/**
 * Resolves which pose Jim takes while perched on the sticky RestTimer bar.
 *
 * A recently logged Set briefly pops Jim into that exercise's workout sprite;
 * while resting Jim transitions `flop` → `doze` (3m+/5m+); when idle at 00:00,
 * Jim performs the workout's last undone exercise (or `sit` if none remain).
 */
export function resolveRestTimerJimPose(state: RestTimerJimState): JimPose {
  if (state.celebratingSet) {
    return resolveExerciseJimPose(state.celebratingExercise ?? state.activeExercise);
  }
  if (state.milestone === '3m' || state.milestone === '5m') return 'doze';
  if (state.running || state.hasElapsed) return 'flop';
  if (state.activeExercise) return resolveExerciseJimPose(state.activeExercise);
  return 'sit';
}
