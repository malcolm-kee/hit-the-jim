import { createFileRoute, Link } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, ChevronRight } from 'lucide-react';

import { workoutRepository } from '#/repositories/workout-repository.ts';

export const Route = createFileRoute('/history')({ component: WorkoutHistoryScreen });

function WorkoutHistoryScreen() {
  const summaries = useLiveQuery(
    () => workoutRepository.listFinishedWorkouts(),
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
          <h1 className="font-pixel text-sm leading-snug text-foreground">Workout history</h1>
          <p className="mt-0.5 text-xs font-medium text-muted-foreground">All finished Workouts.</p>
        </div>
      </header>

      {summaries === 'loading' ? (
        <div className="flex flex-col gap-2" aria-label="Loading workout history">
          <div className="h-20 animate-pulse rounded-xl border bg-muted/50" />
          <div className="h-20 animate-pulse rounded-xl border bg-muted/50" />
        </div>
      ) : summaries.length === 0 ? (
        <section className="pj-card p-5">
          <h2 className="font-extrabold">No finished Workouts yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Finished Workouts will appear here.</p>
        </section>
      ) : (
        <ul className="pj-card divide-y divide-border/70 overflow-hidden">
          {summaries.map(({ workout, blockCount, setCount }) => (
            <li key={workout.id}>
              <Link
                to="/workout/$workoutId"
                params={{ workoutId: workout.id }}
                className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-accent/40"
              >
                <div>
                  <p className="font-extrabold tabular-nums">{workout.date}</p>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {plural(blockCount, 'exercise')} · {plural(setCount, 'set')}
                  </p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
