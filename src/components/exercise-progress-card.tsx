import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

import type { ExerciseProgress } from '#/repositories/progress-repository.ts';

import { Sparkline } from './progress-chart.tsx';

export function ExerciseProgressCard({
  progress,
  showWorkoutCount = false,
}: {
  progress: ExerciseProgress;
  showWorkoutCount?: boolean;
}) {
  const unit = progress.defaultUnit;
  const series = progress.pointsByUnit[unit];
  const latest = progress.latestPoint;
  const workoutCount = progress.pointsByUnit.kg.length + progress.pointsByUnit.lb.length;

  return (
    <Link
      to="/progress/exercise/$exerciseId"
      params={{ exerciseId: progress.exerciseId }}
      className="flex items-center gap-3 rounded-lg border bg-card/70 p-4 shadow-xs transition-colors hover:bg-accent"
    >
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-semibold">{progress.exercise?.name ?? 'Unknown exercise'}</h3>
        <p className="mt-1 text-lg font-medium tabular-nums">
          {latest.bestSet.weight} {latest.workout.unit} × {latest.bestSet.reps}
        </p>
        <p className="text-xs text-muted-foreground">
          {latest.workout.date}
          {showWorkoutCount && ` · ${plural(workoutCount, 'workout')}`}
        </p>
        {series.length === 1 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Log this exercise again to see a trend.
          </p>
        )}
      </div>
      {series.length >= 2 && <Sparkline points={series} unit={unit} />}
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
