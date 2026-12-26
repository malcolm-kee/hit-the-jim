import { createFileRoute, Link } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';

import { JimPerch } from '#/components/jim-perch.tsx';
import { ProgressChart } from '#/components/progress-chart.tsx';
import { resolveExerciseJimPose } from '#/domain/jim-sprites.ts';
import type { Unit } from '#/domain/types.ts';
import { m } from '#/paraglide/messages.js';
import { progressRepository } from '#/repositories/progress-repository.ts';

export const Route = createFileRoute('/progress/exercise/$exerciseId')({
  component: ExerciseProgressScreen,
});

function ExerciseProgressScreen() {
  const { exerciseId } = Route.useParams();
  const progress = useLiveQuery(
    () => progressRepository.getExerciseProgress(exerciseId),
    [exerciseId],
    'loading' as const,
  );
  const [unit, setUnit] = useState<Unit | null>(null);

  useEffect(() => {
    if (progress !== 'loading' && progress) setUnit(progress.defaultUnit);
  }, [progress]);

  if (progress === 'loading') {
    return (
      <main className="mx-auto max-w-md px-5 py-10 text-muted-foreground">
        {m.exerciseProgressLoading()}
      </main>
    );
  }

  if (!progress) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 px-5 py-10">
        <p className="text-muted-foreground">{m.exerciseProgressNotFound()}</p>
        <Link to="/progress" className="text-primary underline-offset-4 hover:underline">
          {m.exerciseProgressBackLink()}
        </Link>
      </main>
    );
  }

  const selectedUnit = unit ?? progress.defaultUnit;
  const points = progress.pointsByUnit[selectedUnit];
  const jimPose = resolveExerciseJimPose(progress.exercise);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-6">
      <header className="flex items-center gap-3">
        <Link
          to="/progress"
          aria-label={m.exerciseProgressBackAria()}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-accent"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold tracking-tight">
            {progress.exercise?.name ?? m.commonUnknownExercise()}
          </h1>
          {!progress.exercise && (
            <p className="text-xs text-muted-foreground">{m.exerciseProgressMissingDefinition()}</p>
          )}
        </div>
      </header>

      {progress.units.length > 1 && (
        <div
          className="flex gap-1 rounded-xl border-2 border-[var(--pj-ink)] bg-secondary p-1"
          aria-label={m.exerciseProgressWeightUnitAria()}
        >
          {progress.units.map((availableUnit) => (
            <button
              key={availableUnit}
              type="button"
              aria-pressed={selectedUnit === availableUnit}
              onClick={() => setUnit(availableUnit)}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold uppercase ${
                selectedUnit === availableUnit
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {availableUnit}
            </button>
          ))}
        </div>
      )}

      <section aria-labelledby="best-set-history" className="flex flex-col gap-3">
        <div>
          <h2 id="best-set-history" className="font-pixel text-xs text-foreground">
            {m.exerciseProgressBestSetTitle()}
          </h2>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            {m.exerciseProgressBestSetSubtitle({ unit: selectedUnit })}
          </p>
        </div>

        {points.length === 1 ? (
          <div className="relative mt-11">
            <JimPerch pose={jimPose} align="right" />
            <div className="pj-card p-5 text-center">
              <p className="text-lg font-extrabold text-primary tabular-nums">
                {points[0]!.bestSet.weight} {selectedUnit} × {points[0]!.bestSet.reps}
              </p>
              <p className="text-sm text-muted-foreground">{points[0]!.workout.date}</p>
              <p className="mt-3 text-sm text-muted-foreground">{m.progressLogAgainForTrend()}</p>
            </div>
          </div>
        ) : (
          <ProgressChart
            points={points}
            unit={selectedUnit}
            perch={<JimPerch pose={jimPose} align="right" />}
          />
        )}
      </section>

      <section aria-labelledby="exact-history" className="flex flex-col gap-3">
        <h2 id="exact-history" className="font-pixel text-xs text-foreground">
          {m.exerciseProgressExactHistoryTitle()}
        </h2>
        <ol className="flex flex-col gap-3">
          {[...points].reverse().map((point) => (
            <li key={point.workout.id} className="pj-card p-4">
              <div className="flex items-baseline justify-between gap-3">
                <Link
                  to="/workout/$workoutId"
                  params={{ workoutId: point.workout.id }}
                  className="font-extrabold text-primary underline-offset-4 hover:underline"
                >
                  {point.workout.date}
                </Link>
                <p className="text-sm font-extrabold tabular-nums">
                  {m.exerciseProgressBestPrefix({
                    weight: point.bestSet.weight,
                    unit: selectedUnit,
                    reps: point.bestSet.reps,
                  })}
                </p>
              </div>
              <div className="mt-3 flex flex-col gap-3">
                {point.blocks.map((block, blockIndex) => (
                  <div
                    key={block.block.id}
                    className="rounded-lg border border-border/70 bg-[var(--pj-surface-soft)] p-3"
                  >
                    <h3 className="text-xs font-bold text-muted-foreground">
                      {m.exerciseProgressBlockNumber({ number: blockIndex + 1 })}
                    </h3>
                    <ol className="mt-1 flex flex-col gap-1">
                      {block.sets.map((set, setIndex) => (
                        <li key={set.id} className="flex gap-3 text-sm font-semibold tabular-nums">
                          <span className="w-5 text-right text-muted-foreground">
                            {setIndex + 1}
                          </span>
                          <span>
                            {set.weight} {selectedUnit} × {set.reps}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
