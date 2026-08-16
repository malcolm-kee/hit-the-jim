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
          <h1 className="text-xl font-bold tracking-tight">Workout history</h1>
          <p className="text-sm text-muted-foreground">All finished Workouts.</p>
        </div>
      </header>

      {summaries === 'loading' ? (
        <div className="flex flex-col gap-2" aria-label="Loading workout history">
          <div className="h-20 animate-pulse rounded-lg border bg-muted/30" />
          <div className="h-20 animate-pulse rounded-lg border bg-muted/30" />
        </div>
      ) : summaries.length === 0 ? (
        <section className="rounded-lg border bg-card/70 p-5">
          <h2 className="font-semibold">No finished Workouts yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Finished Workouts will appear here.</p>
        </section>
      ) : (
        <ul className="flex flex-col gap-2">
          {summaries.map(({ workout, blockCount, setCount }) => (
            <li key={workout.id}>
              <Link
                to="/workout/$workoutId"
                params={{ workoutId: workout.id }}
                className="flex items-center justify-between gap-3 rounded-lg border bg-card/70 p-4 transition-colors hover:bg-accent"
              >
                <div>
                  <p className="font-semibold">{workout.date}</p>
                  <p className="text-sm text-muted-foreground">
                    {plural(blockCount, 'exercise')} · {plural(setCount, 'set')}
                  </p>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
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
