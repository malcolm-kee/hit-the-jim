import { Link } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';

import type { TrainingActivityWeek } from '#/domain/training-activity.ts';
import { formatWorkoutCount } from '#/domain/training-activity.ts';
import { getIntlLocale } from '#/lib/locale.ts';
import { m } from '#/paraglide/messages.js';
import { workoutRepository } from '#/repositories/workout-repository.ts';

const MAX_VISIBLE_SEGMENTS = 7;

const CAT_FOOD_CAN_SRC = '/jim/cat-food-can.webp';
const CAT_FOOD_CAN_CURRENT_SRC = '/jim/cat-food-can-current.webp';
const CAT_FOOD_CAN_WIDTH = 24;
const CAT_FOOD_CAN_HEIGHT = 15;

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat(getIntlLocale(), {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function formatAccessibleDate(date: Date): string {
  return new Intl.DateTimeFormat(getIntlLocale(), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function TrainingActivity() {
  const activity = useLiveQuery(
    () => workoutRepository.getTrainingActivity(),
    [],
    'loading' as const,
  );

  if (activity === 'loading') {
    return (
      <section aria-labelledby="training-activity-title" className="flex flex-col gap-2.5">
        <h2 id="training-activity-title" className="font-pixel text-xs text-foreground">
          {m.trainingActivityTitle()}
        </h2>
        <div className="h-44 animate-pulse rounded-xl border bg-muted/50" />
      </section>
    );
  }

  const hasActivity = activity.weeks.some((week) => week.workoutCount > 0);

  return (
    <section aria-labelledby="training-activity-title" className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="training-activity-title" className="font-pixel text-xs text-foreground">
          {m.trainingActivityTitle()}
        </h2>
        <Link
          to="/history"
          className="text-xs font-bold text-primary underline-offset-4 hover:underline"
        >
          {m.trainingActivityHistoryLink()}
        </Link>
      </div>

      <Link
        to="/history"
        aria-label={m.trainingActivityViewHistoryAria()}
        className="pj-card block p-3.5 transition-colors hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
          <p className="text-sm font-extrabold text-foreground tabular-nums">
            {m.trainingActivityThisWeek({
              countLabel: formatWorkoutCount(activity.currentWeekCount),
            })}
          </p>
          <p className="shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">
            {m.trainingActivityLastFourWeeks({ count: activity.lastFourWeeksCount })}
          </p>
        </div>

        <div
          className="mt-4 grid min-h-[104px] grid-cols-8 items-end gap-1"
          aria-label={m.trainingActivityChartAria()}
        >
          {activity.weeks.map((week) => (
            <ActivityBar key={week.weekStart} week={week} />
          ))}
        </div>

        {!hasActivity && (
          <p className="mt-3 text-xs text-muted-foreground">{m.trainingActivityEmpty()}</p>
        )}
      </Link>
    </section>
  );
}

export function ActivityBar({ week }: { week: TrainingActivityWeek }) {
  const segmentCount = Math.min(week.workoutCount, MAX_VISIBLE_SEGMENTS);
  const startDate = calendarDate(week.weekStart);
  const endDate = calendarDate(week.weekEnd);
  const accessibleLabel = m.trainingActivityWeekAria({
    startDate: formatAccessibleDate(startDate),
    endDate: formatAccessibleDate(endDate),
    countLabel: formatWorkoutCount(week.workoutCount),
  });

  return (
    <div
      role="img"
      aria-label={accessibleLabel}
      className="flex min-w-0 flex-col items-center gap-1"
    >
      {week.workoutCount > 0 ? (
        <span
          aria-hidden="true"
          className={`text-[11px] leading-none tabular-nums ${
            week.isCurrent ? 'font-extrabold text-primary' : 'font-bold text-muted-foreground'
          }`}
        >
          {week.workoutCount}
        </span>
      ) : (
        <span aria-hidden="true" className="h-[11px]" />
      )}

      <div
        aria-hidden="true"
        className="flex w-full max-w-[24px] flex-col-reverse [&>img:not(:first-child)]:-mb-px"
      >
        {segmentCount === 0 ? (
          <div className="h-[3px] rounded-[2px] bg-border" />
        ) : (
          Array.from({ length: segmentCount }, (_, idx) => (
            <img
              key={idx}
              src={week.isCurrent ? CAT_FOOD_CAN_CURRENT_SRC : CAT_FOOD_CAN_SRC}
              alt=""
              width={CAT_FOOD_CAN_WIDTH}
              height={CAT_FOOD_CAN_HEIGHT}
              decoding="async"
              draggable={false}
              className="jim-avatar-img block h-auto w-full select-none"
            />
          ))
        )}
      </div>

      <span
        aria-hidden="true"
        className={`mt-0.5 block w-full truncate text-center text-[9.5px] leading-4 tracking-tight ${
          week.isCurrent ? 'font-extrabold text-primary' : 'font-semibold text-muted-foreground'
        }`}
      >
        {formatShortDate(startDate)}
      </span>
    </div>
  );
}

function calendarDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day));
}
