import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  DEFAULT_WORKOUT_JIM_POSE,
  findLastUndoneExercise,
  isWorkoutJimPose,
  JIM_SPRITES,
  resolveExerciseJimPose,
  resolveRestTimerJimPose,
} from '#/domain/jim-sprites.ts';

describe('JIM_SPRITES manifest', () => {
  it('defines valid dimensions, normalized surfaceY, existing files, and frame rates for every pose', () => {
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
        expect(existsSync(resolve(process.cwd(), 'public', frame.slice(1)))).toBe(true);
      }
      if (spec.frames.length > 1) {
        expect(spec.fps).toBeGreaterThan(0);
      } else {
        expect(spec.fps).toBe(0);
      }
    }
  });
});

describe('resolveExerciseJimPose', () => {
  it('maps built-in exercises with custom sprites by stable id', () => {
    expect(resolveExerciseJimPose({ id: 'builtin:barbell-back-squat' })).toBe('squat');
    expect(resolveExerciseJimPose({ id: 'builtin:barbell-deadlift' })).toBe('barbell-deadlift');
    expect(resolveExerciseJimPose({ id: 'builtin:cable-lat-pulldown' })).toBe('cable-lat-pulldown');
    expect(resolveExerciseJimPose({ id: 'builtin:dumbbell-bench-press' })).toBe(
      'dumbbell-bench-press',
    );
    expect(resolveExerciseJimPose({ id: 'builtin:dumbbell-biceps-curl' })).toBe(
      'dumbbell-biceps-curl',
    );
    expect(resolveExerciseJimPose({ id: 'builtin:dumbbell-hammer-curl' })).toBe(
      'dumbbell-hammer-curl',
    );
    expect(resolveExerciseJimPose({ id: 'builtin:dumbbell-incline-bench-press' })).toBe(
      'dumbbell-incline-bench-press',
    );
    expect(resolveExerciseJimPose({ id: 'builtin:dumbbell-lateral-raise' })).toBe(
      'dumbbell-lateral-raise',
    );
    expect(resolveExerciseJimPose({ id: 'builtin:dumbbell-row' })).toBe('dumbbell-row');
    expect(resolveExerciseJimPose({ id: 'builtin:dumbbell-shoulder-press' })).toBe(
      'dumbbell-shoulder-press',
    );
  });

  it('maps custom exercises by normalized name regardless of generated id', () => {
    expect(
      resolveExerciseJimPose({
        id: '019f583a-d549-7a08-9f0e-b37234c93f61',
        name: 'Laying Tricep Extension',
      }),
    ).toBe('lying-tricep-extension');
    expect(resolveExerciseJimPose({ id: 'other-id', name: '  lying   tricep extension ' })).toBe(
      'lying-tricep-extension',
    );
    expect(
      resolveExerciseJimPose({
        id: '019f5846-07ba-71c5-af87-d836a9a35ad0',
        name: 'Dumbbell Romanian Deadlift',
      }),
    ).toBe('dumbbell-romanian-deadlift');
    expect(
      resolveExerciseJimPose({
        id: '019f6e9f-e703-726f-bb04-a79720114aa6',
        name: 'Seated Shoulder Press',
      }),
    ).toBe('seated-shoulder-press');
  });

  it('falls back to the generic workout pose for other or missing exercises', () => {
    expect(resolveExerciseJimPose({ id: 'builtin:cable-fly', name: 'Cable Fly' })).toBe(
      DEFAULT_WORKOUT_JIM_POSE,
    );
    expect(resolveExerciseJimPose({ id: 'custom-uuid', name: 'Kettlebell Swing' })).toBe(
      DEFAULT_WORKOUT_JIM_POSE,
    );
    expect(resolveExerciseJimPose(null)).toBe(DEFAULT_WORKOUT_JIM_POSE);
    expect(resolveExerciseJimPose(undefined)).toBe(DEFAULT_WORKOUT_JIM_POSE);
  });
});

describe('isWorkoutJimPose', () => {
  it('distinguishes workout poses from resting and home poses', () => {
    expect(isWorkoutJimPose('squat')).toBe(true);
    expect(isWorkoutJimPose('dumbbell-biceps-curl')).toBe(true);
    expect(isWorkoutJimPose('lying-tricep-extension')).toBe(true);
    expect(isWorkoutJimPose('sit')).toBe(false);
    expect(isWorkoutJimPose('stretch')).toBe(false);
    expect(isWorkoutJimPose('stretch-pat')).toBe(false);
    expect(isWorkoutJimPose('box')).toBe(false);
    expect(isWorkoutJimPose('sploot')).toBe(false);
    expect(isWorkoutJimPose('prowl')).toBe(false);
    expect(isWorkoutJimPose('flop')).toBe(false);
    expect(isWorkoutJimPose('doze')).toBe(false);
  });
});

describe('findLastUndoneExercise', () => {
  it('returns null when there are no blocks or all blocks are done', () => {
    expect(findLastUndoneExercise([])).toBeNull();
    expect(
      findLastUndoneExercise([
        {
          done: true,
          exercise: { id: 'builtin:dumbbell-biceps-curl', name: 'Dumbbell Biceps Curl' },
        },
      ]),
    ).toBeNull();
  });

  it('returns the last undone block exercise even when later blocks are done', () => {
    expect(
      findLastUndoneExercise([
        {
          done: false,
          exercise: { id: 'builtin:dumbbell-biceps-curl', name: 'Dumbbell Biceps Curl' },
        },
        { done: false, exercise: { id: 'builtin:dumbbell-row', name: 'Dumbbell Row' } },
        { done: true, exercise: { id: 'builtin:barbell-back-squat', name: 'Barbell Back Squat' } },
      ]),
    ).toEqual({ id: 'builtin:dumbbell-row', name: 'Dumbbell Row' });
  });

  it('falls back to block.exerciseId when exercise metadata is missing', () => {
    expect(
      findLastUndoneExercise([
        { done: false, exercise: undefined, block: { exerciseId: 'builtin:cable-lat-pulldown' } },
      ]),
    ).toEqual({ id: 'builtin:cable-lat-pulldown' });
  });
});

describe('resolveRestTimerJimPose', () => {
  it('sits when idle with no active exercise, and performs the active exercise when one is undone', () => {
    expect(
      resolveRestTimerJimPose({
        running: false,
        hasElapsed: false,
        milestone: 'none',
        celebratingSet: false,
      }),
    ).toBe('sit');

    expect(
      resolveRestTimerJimPose({
        running: false,
        hasElapsed: false,
        milestone: 'none',
        celebratingSet: false,
        activeExercise: { id: 'builtin:dumbbell-bench-press', name: 'Dumbbell Bench Press' },
      }),
    ).toBe('dumbbell-bench-press');

    expect(
      resolveRestTimerJimPose({
        running: false,
        hasElapsed: false,
        milestone: 'none',
        celebratingSet: false,
        activeExercise: { id: 'builtin:cable-fly', name: 'Cable Fly' },
      }),
    ).toBe('squat');
  });

  it('flops while resting or paused below the 3m milestone even with an active exercise', () => {
    expect(
      resolveRestTimerJimPose({
        running: true,
        hasElapsed: true,
        milestone: 'none',
        celebratingSet: false,
        activeExercise: { id: 'builtin:dumbbell-bench-press', name: 'Dumbbell Bench Press' },
      }),
    ).toBe('flop');

    expect(
      resolveRestTimerJimPose({
        running: false,
        hasElapsed: true,
        milestone: 'none',
        celebratingSet: false,
        activeExercise: { id: 'builtin:dumbbell-bench-press', name: 'Dumbbell Bench Press' },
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

  it('prioritizes the logged exercise pose (or generic squat fallback) during set celebration', () => {
    expect(
      resolveRestTimerJimPose({
        running: true,
        hasElapsed: true,
        milestone: '3m',
        celebratingSet: true,
      }),
    ).toBe('squat');

    expect(
      resolveRestTimerJimPose({
        running: true,
        hasElapsed: true,
        milestone: '3m',
        celebratingSet: true,
        celebratingExercise: {
          id: 'builtin:dumbbell-lateral-raise',
          name: 'Dumbbell Lateral Raise',
        },
      }),
    ).toBe('dumbbell-lateral-raise');

    expect(
      resolveRestTimerJimPose({
        running: true,
        hasElapsed: true,
        milestone: 'none',
        celebratingSet: true,
        celebratingExercise: { id: 'builtin:machine-leg-press', name: 'Machine Leg Press' },
      }),
    ).toBe('squat');
  });
});
