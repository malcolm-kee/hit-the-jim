import type { RestTimerMilestone } from '#/domain/rest-timer.ts';

export type JimPose = 'stretch' | 'stretch-pat' | 'sit' | 'squat' | 'flop' | 'doze';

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
};

export interface RestTimerJimState {
  readonly running: boolean;
  readonly hasElapsed: boolean;
  readonly milestone: RestTimerMilestone;
  readonly celebratingSet: boolean;
}

/**
 * Resolves which pose Jim takes while perched on the sticky RestTimer bar.
 *
 * A recently logged Set briefly pops Jim into `squat`; otherwise Jim reflects
 * the rest timer's state (`sit` idle → `flop` resting → `doze` at 3m+/5m+).
 */
export function resolveRestTimerJimPose(state: RestTimerJimState): JimPose {
  if (state.celebratingSet) return 'squat';
  if (state.milestone === '3m' || state.milestone === '5m') return 'doze';
  if (state.running || state.hasElapsed) return 'flop';
  return 'sit';
}
