import { describe, expect, it } from 'vitest';

import { aggregateTrainingActivity, formatWorkoutCount } from './training-activity.ts';
import type { Workout } from './types.ts';

function workout(date: string, overrides: Partial<Workout> = {}): Workout {
  return {
    id: `workout-${date}`,
    date,
    finishedAt: 1,
    unit: 'kg',
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
    ...overrides,
  };
}

describe('aggregateTrainingActivity', () => {
  it('uses Monday-to-Sunday boundaries and includes the current week', () => {
    const result = aggregateTrainingActivity(
      [workout('2026-08-09'), workout('2026-08-10'), workout('2026-08-16')],
      '2026-08-12',
    );

    expect(result.weeks).toHaveLength(8);
    expect(result.weeks.at(-2)).toMatchObject({
      weekStart: '2026-08-03',
      weekEnd: '2026-08-09',
      workoutCount: 1,
      isCurrent: false,
    });
    expect(result.weeks.at(-1)).toMatchObject({
      weekStart: '2026-08-10',
      weekEnd: '2026-08-16',
      workoutCount: 2,
      isCurrent: true,
    });
  });

  it('handles year boundaries without moving calendar dates between days', () => {
    const result = aggregateTrainingActivity(
      [workout('2025-12-28'), workout('2025-12-29'), workout('2026-01-04')],
      '2026-01-01',
    );

    expect(result.weeks.at(-2)).toMatchObject({
      weekStart: '2025-12-22',
      weekEnd: '2025-12-28',
      workoutCount: 1,
    });
    expect(result.weeks.at(-1)).toMatchObject({
      weekStart: '2025-12-29',
      weekEnd: '2026-01-04',
      workoutCount: 2,
    });
  });

  it('zero-fills all weeks and keeps the current week as the rightmost entry', () => {
    const result = aggregateTrainingActivity([], '2026-08-16');

    expect(result.weeks.map((week) => week.workoutCount)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(result.weeks.at(-1)).toMatchObject({
      weekStart: '2026-08-10',
      isCurrent: true,
    });
    expect(result.currentWeekCount).toBe(0);
    expect(result.lastFourWeeksCount).toBe(0);
  });

  it('summarises this week and the trailing four calendar weeks', () => {
    const result = aggregateTrainingActivity(
      [
        workout('2026-07-19'),
        workout('2026-07-20'),
        workout('2026-07-27'),
        workout('2026-08-03'),
        workout('2026-08-10'),
      ],
      '2026-08-12',
    );

    expect(result.currentWeekCount).toBe(1);
    expect(result.lastFourWeeksCount).toBe(4);
  });
});

describe('formatWorkoutCount', () => {
  it('uses singular and plural workout labels', () => {
    expect(formatWorkoutCount(0)).toBe('0 workouts');
    expect(formatWorkoutCount(1)).toBe('1 workout');
    expect(formatWorkoutCount(2)).toBe('2 workouts');
  });
});
