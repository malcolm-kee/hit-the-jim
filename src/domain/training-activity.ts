import { m } from '#/paraglide/messages.js';

import type { Workout } from './types.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface TrainingActivityWeek {
  /** Monday that begins this calendar week, as `YYYY-MM-DD`. */
  weekStart: string;
  /** Sunday that ends this calendar week, as `YYYY-MM-DD`. */
  weekEnd: string;
  workoutCount: number;
  isCurrent: boolean;
}

export interface TrainingActivityData {
  weeks: TrainingActivityWeek[];
  currentWeekCount: number;
  lastFourWeeksCount: number;
}

/**
 * Builds a fixed calendar-week series ending in the week containing `referenceDate`.
 * Workout dates are calendar values rather than instants, so all arithmetic uses UTC
 * only as a timezone-neutral calendar calculator. This avoids parsing `YYYY-MM-DD`
 * into local instants that can shift to the previous or next day.
 */
export function aggregateTrainingActivity(
  workouts: readonly Workout[],
  referenceDate: string,
  weekCount = 8,
): TrainingActivityData {
  if (!Number.isInteger(weekCount) || weekCount < 1) {
    throw new Error('weekCount must be a positive integer');
  }

  const referenceDay = toCalendarDay(referenceDate);
  const referenceWeekday = new Date(referenceDay * DAY_MS).getUTCDay();
  const daysSinceMonday = (referenceWeekday + 6) % 7;
  const currentWeekStart = referenceDay - daysSinceMonday;
  const firstWeekStart = currentWeekStart - (weekCount - 1) * 7;
  const counts = Array.from({ length: weekCount }, () => 0);

  for (const workout of workouts) {
    if (workout.finishedAt === null || workout.deletedAt !== null) continue;

    const workoutDay = toCalendarDay(workout.date);
    const weekIndex = Math.floor((workoutDay - firstWeekStart) / 7);
    if (weekIndex >= 0 && weekIndex < weekCount) counts[weekIndex]! += 1;
  }

  const weeks = counts.map((workoutCount, index): TrainingActivityWeek => {
    const weekStartDay = firstWeekStart + index * 7;
    return {
      weekStart: fromCalendarDay(weekStartDay),
      weekEnd: fromCalendarDay(weekStartDay + 6),
      workoutCount,
      isCurrent: index === weekCount - 1,
    };
  });

  return {
    weeks,
    currentWeekCount: counts.at(-1) ?? 0,
    lastFourWeeksCount: counts.slice(-4).reduce((total, count) => total + count, 0),
  };
}

export function formatWorkoutCount(count: number): string {
  return m.trainingWorkoutCount({ count });
}

function toCalendarDay(date: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Invalid calendar date: ${date}`);

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${date}`);
  }
  return timestamp / DAY_MS;
}

function fromCalendarDay(calendarDay: number): string {
  const date = new Date(calendarDay * DAY_MS);
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${date.getUTCFullYear()}-${month}-${day}`;
}
