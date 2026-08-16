import { Link } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';

import type { TrainingActivityWeek } from '#/domain/training-activity.ts';
import { formatWorkoutCount } from '#/domain/training-activity.ts';
import { workoutRepository } from '#/repositories/workout-repository.ts';

const shortDateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const accessibleDateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

export function TrainingActivity() {
  const activity = useLiveQuery(
    () => workoutRepository.getTrainingActivity(),
    [],
    'loading' as const,
  );

  if (activity === 'loading') {
    return (
      <section aria-labelledby="training-activity-title" className="flex flex-col gap-3">
        <h2 id="training-activity-title" className="text-sm font-medium text-muted-foreground">
          Training activity
        </h2>
        <div className="h-44 animate-pulse rounded-lg border bg-muted/30" />
      </section>
    );
  }

  const maxCount = Math.max(...activity.weeks.map((week) => week.workoutCount), 1);
  const hasActivity = activity.weeks.some((week) => week.workoutCount > 0);

  return (
    <section aria-labelledby="training-activity-title" className="flex flex-col gap-3">
      <h2 id="training-activity-title" className="text-sm font-medium text-muted-foreground">
        Training activity
      </h2>

      <Link
        to="/history"
        aria-label="View workout history"
        className="block rounded-lg border bg-card/70 p-4 shadow-xs transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
          <p className="font-semibold">{formatWorkoutCount(activity.currentWeekCount)} this week</p>
          <p className="shrink-0 text-sm text-muted-foreground">
            {activity.lastFourWeeksCount} in the last 4 weeks
          </p>
        </div>

        <div
          className="mt-5 grid grid-cols-8 gap-1.5"
          aria-label="Finished workouts over the last 8 calendar weeks"
        >
          {activity.weeks.map((week) => (
            <ActivityBar key={week.weekStart} week={week} maxCount={maxCount} />
          ))}
        </div>

        {!hasActivity && (
          <p className="mt-3 text-sm text-muted-foreground">
            No finished workouts in the last 8 weeks.
          </p>
        )}
        <p className="mt-3 text-right text-xs font-medium text-primary">View workout history →</p>
      </Link>
    </section>
  );
}

function ActivityBar({ week, maxCount }: { week: TrainingActivityWeek; maxCount: number }) {
  const barHeight = week.workoutCount === 0 ? 2 : Math.max(12, (week.workoutCount / maxCount) * 68);
  const startDate = calendarDate(week.weekStart);
  const endDate = calendarDate(week.weekEnd);
  const accessibleLabel = `Week of ${accessibleDateFormatter.format(startDate)} to ${accessibleDateFormatter.format(endDate)}: ${formatWorkoutCount(week.workoutCount)}`;

  return (
    <div
      role="img"
      aria-label={accessibleLabel}
      className={
        week.isCurrent
          ? 'min-w-0 rounded-md bg-primary/5 px-0.5 ring-1 ring-primary/20'
          : 'min-w-0 px-0.5'
      }
    >
      <div className="relative h-24">
        {week.workoutCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 text-center text-[10px] font-medium tabular-nums"
            style={{ bottom: `${barHeight + 3}px` }}
          >
            {week.workoutCount}
          </span>
        )}
        <div
          aria-hidden="true"
          className={`absolute inset-x-1 bottom-0 rounded-t-sm ${week.isCurrent ? 'bg-primary' : 'bg-chart-2'}`}
          style={{ height: `${barHeight}px` }}
        />
      </div>
      <span
        aria-hidden="true"
        className={`mt-1 block truncate text-center text-[9px] leading-4 ${week.isCurrent ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}
      >
        {shortDateFormatter.format(startDate)}
      </span>
    </div>
  );
}

function calendarDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day));
}
