import { createFileRoute, Link } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';

import { ExerciseProgressCard } from '#/components/exercise-progress-card.tsx';
import { progressRepository } from '#/repositories/progress-repository.ts';

export const Route = createFileRoute('/progress/')({ component: ProgressScreen });

function ProgressScreen() {
  const progress = useLiveQuery(
    () => progressRepository.listExerciseProgress(),
    [],
    'loading' as const,
  );

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-6">
      <header className="flex items-center gap-3">
        <Link
          to="/"
          aria-label="Back to home"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-accent"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Exercise progress</h1>
          <p className="text-sm text-muted-foreground">Best logged Set in each finished Workout.</p>
        </div>
      </header>

      {progress === 'loading' ? (
        <div className="flex flex-col gap-3" aria-label="Loading exercise progress">
          <div className="h-28 animate-pulse rounded-lg border bg-muted/30" />
          <div className="h-28 animate-pulse rounded-lg border bg-muted/30" />
        </div>
      ) : progress.length === 0 ? (
        <section className="rounded-lg border bg-card/70 p-5">
          <h2 className="font-semibold">No exercise progress yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Finish a workout with at least one logged Set to start your Exercise history.
          </p>
        </section>
      ) : (
        <ul className="flex flex-col gap-3">
          {progress.map((item) => (
            <li key={item.exerciseId}>
              <ExerciseProgressCard progress={item} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
