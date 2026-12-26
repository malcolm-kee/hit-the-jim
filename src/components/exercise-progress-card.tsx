import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

import { JimExerciseAvatar } from '#/components/jim-exercise-avatar.tsx';
import type { ExerciseProgress } from '#/repositories/progress-repository.ts';

import { Sparkline } from './progress-chart.tsx';

export function ExerciseProgressCard({
  progress,
  showWorkoutCount = false,
  embedded = false,
}: {
  progress: ExerciseProgress;
  showWorkoutCount?: boolean;
  /** When true, renders as a flush row inside a parent `.pj-card` list. */
  embedded?: boolean;
}) {
  const unit = progress.defaultUnit;
  const series = progress.pointsByUnit[unit];
  const latest = progress.latestPoint;
  const workoutCount = progress.pointsByUnit.kg.length + progress.pointsByUnit.lb.length;

  return (
    <Link
      to="/progress/exercise/$exerciseId"
      params={{ exerciseId: progress.exerciseId }}
      className={
        embedded
          ? 'flex items-center gap-2.5 py-2.5 pr-3.5 pl-2.5 transition-colors hover:bg-accent/40'
          : 'pj-card flex items-center gap-2.5 py-2.5 pr-3.5 pl-2.5 transition-colors hover:bg-accent/40'
      }
    >
      <JimExerciseAvatar exercise={progress.exercise ?? { id: progress.exerciseId }} />
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[14px] font-extrabold text-foreground">
          {progress.exercise?.name ?? 'Unknown exercise'}
        </h3>
        <p className="mt-0.5 text-[17px] leading-tight font-extrabold text-primary tabular-nums">
          {latest.bestSet.weight} {latest.workout.unit} × {latest.bestSet.reps}
        </p>
        <p className="mt-0.5 text-xs font-semibold text-muted-foreground tabular-nums">
          {latest.workout.date}
          {showWorkoutCount && ` · ${plural(workoutCount, 'workout')}`}
        </p>
        {series.length === 1 && (
          <p className="mt-1.5 text-xs text-muted-foreground">
            Log this exercise again to see a trend.
          </p>
        )}
      </div>
      {series.length >= 2 && <Sparkline points={series} unit={unit} />}
      <ChevronRight className="size-4 shrink-0 text-foreground" />
    </Link>
  );
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
