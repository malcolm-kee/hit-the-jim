import { describe, expect, it } from 'vitest';

import { JIM_SPRITES, resolveRestTimerJimPose } from '#/domain/jim-sprites.ts';

describe('JIM_SPRITES manifest', () => {
  it('defines valid dimensions, normalized surfaceY, and frame rates for every pose', () => {
    for (const [key, spec] of Object.entries(JIM_SPRITES)) {
      expect(spec.id).toBe(key);
      expect(spec.frameWidth).toBeGreaterThan(0);
      expect(spec.frameHeight).toBeGreaterThan(0);
      expect(spec.displayWidth).toBeGreaterThan(0);
      expect(spec.surfaceY).toBeGreaterThan(0);
      expect(spec.surfaceY).toBeLessThanOrEqual(1);
      expect(spec.frames.length).toBeGreaterThanOrEqual(1);
      for (const frame of spec.frames) {
        expect(frame).toMatch(/^\/jim\/.+\.webp$/);
      }
      if (spec.frames.length > 1) {
        expect(spec.fps).toBeGreaterThan(0);
      } else {
        expect(spec.fps).toBe(0);
      }
    }
  });
});

describe('resolveRestTimerJimPose', () => {
  it('sits when the rest timer is idle at 00:00', () => {
    expect(
      resolveRestTimerJimPose({
        running: false,
        hasElapsed: false,
        milestone: 'none',
        celebratingSet: false,
      }),
    ).toBe('sit');
  });

  it('flops while resting or paused below the 3m milestone', () => {
    expect(
      resolveRestTimerJimPose({
        running: true,
        hasElapsed: true,
        milestone: 'none',
        celebratingSet: false,
      }),
    ).toBe('flop');

    expect(
      resolveRestTimerJimPose({
        running: false,
        hasElapsed: true,
        milestone: 'none',
        celebratingSet: false,
      }),
    ).toBe('flop');
  });

  it('dozes at the 3m and 5m milestones', () => {
    expect(
      resolveRestTimerJimPose({
        running: true,
        hasElapsed: true,
        milestone: '3m',
        celebratingSet: false,
      }),
    ).toBe('doze');

    expect(
      resolveRestTimerJimPose({
        running: true,
        hasElapsed: true,
        milestone: '5m',
        celebratingSet: false,
      }),
    ).toBe('doze');
  });

  it('prioritizes squat during a brief set-logged celebration', () => {
    expect(
      resolveRestTimerJimPose({
        running: true,
        hasElapsed: true,
        milestone: '3m',
        celebratingSet: true,
      }),
    ).toBe('squat');
  });
});
