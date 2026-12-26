import { describe, expect, it } from 'vitest';

import { JIM_SPRITES } from '#/domain/jim-sprites.ts';
import {
  DEFAULT_ACTIVE_SUBTITLE,
  DEFAULT_IDLE_SUBTITLE,
  HOME_IDLE_JIM_BY_CONTEXT,
  JIM_THOUGHT_CHANCE,
  JIM_THOUGHTS,
  JUST_FINISHED_WINDOW_MS,
  LONG_BREAK_THRESHOLD_MS,
  resolveHomeIdleJim,
  resolveJimThoughtContext,
  selectHomeSubtitle,
} from '#/domain/jim-thoughts.ts';

/** Constructs a local-time Date so `getHours()` is deterministic in every timezone. */
function localTime(hour: number, minute = 0): Date {
  return new Date(2026, 11, 26, hour, minute, 0, 0);
}

describe('jim-thoughts', () => {
  describe('copy bank', () => {
    it('defines non-empty copy for every contextual thought', () => {
      for (const lines of Object.values(JIM_THOUGHTS)) {
        expect(lines.length).toBeGreaterThan(0);
        for (const line of lines) {
          expect(line.trim().length).toBeGreaterThan(0);
        }
      }
    });
  });

  describe('individual contexts', () => {
    it('picks the active-workout thought when a workout is in progress', () => {
      const result = selectHomeSubtitle(
        {
          hasActiveWorkout: true,
          latestFinished: null,
          now: localTime(14, 0),
        },
        () => 0,
      );

      expect(result).toEqual({
        context: 'workout-in-progress',
        text: 'I kept the bench warm.',
      });
    });

    it('picks the post-leg-day thought when a legs workout just finished', () => {
      const now = localTime(14, 0);
      const result = selectHomeSubtitle(
        {
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: now.getTime() - 15 * 60 * 1000,
            categories: ['chest', 'legs'],
          },
          now,
        },
        () => 0,
      );

      expect(result).toEqual({
        context: 'post-leg-day',
        text: 'Good luck with the stairs.',
      });
    });

    it('skips the post-leg-day thought when the just-finished workout has no legs or unknown categories', () => {
      const now = localTime(14, 0);

      expect(
        selectHomeSubtitle(
          {
            hasActiveWorkout: false,
            latestFinished: {
              finishedAt: now.getTime() - 5 * 60 * 1000,
              categories: ['chest', 'arms'],
            },
            now,
          },
          () => 0,
        ),
      ).toEqual({
        context: 'default',
        text: DEFAULT_IDLE_SUBTITLE,
      });

      expect(
        selectHomeSubtitle(
          {
            hasActiveWorkout: false,
            latestFinished: {
              finishedAt: now.getTime() - 5 * 60 * 1000,
              categories: [],
            },
            now,
          },
          () => 0,
        ),
      ).toEqual({
        context: 'default',
        text: DEFAULT_IDLE_SUBTITLE,
      });
    });

    it('honours the just-finished window boundaries and ignores future timestamps', () => {
      const now = localTime(14, 0);

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: { finishedAt: now.getTime(), categories: ['legs'] },
          now,
        }),
      ).toBe('post-leg-day');

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: now.getTime() - JUST_FINISHED_WINDOW_MS,
            categories: ['legs'],
          },
          now,
        }),
      ).toBe('post-leg-day');

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: now.getTime() - JUST_FINISHED_WINDOW_MS - 1,
            categories: ['legs'],
          },
          now,
        }),
      ).toBeNull();

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: now.getTime() + 60_000,
            categories: ['legs'],
          },
          now,
        }),
      ).toBeNull();
    });

    it('picks the long-break thought when returning after a long gap', () => {
      const now = localTime(14, 0);
      const result = selectHomeSubtitle(
        {
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: now.getTime() - LONG_BREAK_THRESHOLD_MS,
            categories: ['back'],
          },
          now,
        },
        () => 0,
      );

      expect(result).toEqual({
        context: 'long-break',
        text: "Oh good, you're here. I found a box.",
      });
    });

    it('does not trigger long-break just below the threshold or for first-time users', () => {
      const now = localTime(14, 0);

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: now.getTime() - (LONG_BREAK_THRESHOLD_MS - 1),
            categories: ['back'],
          },
          now,
        }),
      ).toBeNull();

      // First-time user (no finished workouts) must never get welcome-back copy.
      expect(
        selectHomeSubtitle(
          {
            hasActiveWorkout: false,
            latestFinished: null,
            now,
          },
          () => 0,
        ),
      ).toEqual({
        context: 'default',
        text: DEFAULT_IDLE_SUBTITLE,
      });
    });

    it('picks early-morning and late-night thoughts based on local hour boundaries', () => {
      expect(
        selectHomeSubtitle(
          { hasActiveWorkout: false, latestFinished: null, now: localTime(5, 0) },
          () => 0,
        ),
      ).toEqual({
        context: 'early-morning',
        text: 'We could still go back to bed.',
      });

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: null,
          now: localTime(7, 59),
        }),
      ).toBe('early-morning');

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: null,
          now: localTime(8, 0),
        }),
      ).toBeNull();

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: null,
          now: localTime(21, 59),
        }),
      ).toBeNull();

      expect(
        selectHomeSubtitle(
          { hasActiveWorkout: false, latestFinished: null, now: localTime(22, 0) },
          () => 0,
        ),
      ).toEqual({
        context: 'late-night',
        text: 'Finally. My operating hours.',
      });

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: null,
          now: localTime(0, 30),
        }),
      ).toBe('late-night');

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: null,
          now: localTime(4, 59),
        }),
      ).toBe('late-night');
    });
  });

  describe('priority order for overlapping conditions', () => {
    it('gives active Workout priority over post-leg-day, long-break, and time of day', () => {
      const earlyMorning = localTime(6, 0);

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: true,
          latestFinished: {
            finishedAt: earlyMorning.getTime() - 10 * 60 * 1000,
            categories: ['legs'],
          },
          now: earlyMorning,
        }),
      ).toBe('workout-in-progress');

      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: true,
          latestFinished: {
            finishedAt: earlyMorning.getTime() - 30 * 24 * 60 * 60 * 1000,
            categories: ['chest'],
          },
          now: localTime(23, 30),
        }),
      ).toBe('workout-in-progress');
    });

    it('gives post-leg-day priority over time of day', () => {
      const lateNight = localTime(23, 15);
      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: lateNight.getTime() - 10 * 60 * 1000,
            categories: ['legs'],
          },
          now: lateNight,
        }),
      ).toBe('post-leg-day');

      const earlyMorning = localTime(6, 30);
      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: earlyMorning.getTime() - 10 * 60 * 1000,
            categories: ['legs'],
          },
          now: earlyMorning,
        }),
      ).toBe('post-leg-day');
    });

    it('gives long-break priority over time of day', () => {
      const earlyMorning = localTime(6, 0);
      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: earlyMorning.getTime() - 21 * 24 * 60 * 60 * 1000,
            categories: ['legs'],
          },
          now: earlyMorning,
        }),
      ).toBe('long-break');

      const lateNight = localTime(23, 0);
      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: lateNight.getTime() - 21 * 24 * 60 * 60 * 1000,
            categories: ['chest'],
          },
          now: lateNight,
        }),
      ).toBe('long-break');
    });

    it('falls through to time of day when a just-finished workout had unknown category', () => {
      const lateNight = localTime(23, 0);
      expect(
        resolveJimThoughtContext({
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: lateNight.getTime() - 5 * 60 * 1000,
            categories: [],
          },
          now: lateNight,
        }),
      ).toBe('late-night');
    });
  });

  describe('fallback probability', () => {
    it('falls back to "Workout waiting for you." when active and roll misses', () => {
      const result = selectHomeSubtitle(
        {
          hasActiveWorkout: true,
          latestFinished: null,
          now: localTime(14, 0),
        },
        () => JIM_THOUGHT_CHANCE,
      );

      expect(result).toEqual({
        context: 'default',
        text: DEFAULT_ACTIVE_SUBTITLE,
      });
    });

    it('falls back to "Ready when you are." when idle context matches and roll misses', () => {
      const now = localTime(23, 30);
      const result = selectHomeSubtitle(
        {
          hasActiveWorkout: false,
          latestFinished: {
            finishedAt: now.getTime() - 10 * 60 * 1000,
            categories: ['legs'],
          },
          now,
        },
        () => 0.99,
      );

      expect(result).toEqual({
        context: 'default',
        text: DEFAULT_IDLE_SUBTITLE,
      });
    });

    it('shows the thought just below the probability threshold', () => {
      const result = selectHomeSubtitle(
        {
          hasActiveWorkout: false,
          latestFinished: null,
          now: localTime(6, 0),
        },
        () => JIM_THOUGHT_CHANCE - 0.001,
      );

      expect(result).toEqual({
        context: 'early-morning',
        text: 'We could still go back to bed.',
      });
    });
  });

  describe('idle Home Jim pose sync', () => {
    it('maps every context to a registered Jim sprite synced with the message', () => {
      for (const spec of Object.values(HOME_IDLE_JIM_BY_CONTEXT)) {
        expect(JIM_SPRITES[spec.pose]).toBeDefined();
      }

      expect(resolveHomeIdleJim('default').pose).toBe('stretch');
      expect(resolveHomeIdleJim('long-break').pose).toBe('box');
      expect(resolveHomeIdleJim('post-leg-day').pose).toBe('sploot');
      expect(resolveHomeIdleJim('early-morning')).toMatchObject({
        pose: 'doze',
        animate: true,
        showZzz: true,
      });
      expect(resolveHomeIdleJim('late-night').pose).toBe('prowl');
    });
  });
});
