import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Dumbbell, Play } from 'lucide-react';

import { TrainingActivity } from '#/components/training-activity.tsx';
import { Button } from '#/components/ui/button.tsx';
import { workoutRepository } from '#/repositories/workout-repository.ts';

export const Route = createFileRoute('/')({ component: Home });

function Home() {
  const navigate = useNavigate();
  // 'loading' sentinel distinguishes "still reading" from "no in-progress workout".
  const active = useLiveQuery(() => workoutRepository.getActiveWorkout(), [], 'loading' as const);

  async function handleStart() {
    const workout = await workoutRepository.startWorkout();
    await navigate({ to: '/workout/$workoutId', params: { workoutId: workout.id } });
  }

  async function handleResume() {
    if (active && active !== 'loading') {
      await navigate({ to: '/workout/$workoutId', params: { workoutId: active.id } });
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-10">
      <header className="flex items-center gap-2">
        <Dumbbell className="size-6 text-primary" />
        <h1 className="text-2xl font-bold tracking-tight">Hit the Jim</h1>
      </header>

      {active === 'loading' ? (
        <div className="h-24 animate-pulse rounded-lg border bg-muted/30" />
      ) : active ? (
        <section className="flex flex-col gap-3 rounded-lg border p-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Workout in progress</p>
            <p className="text-lg font-semibold">{active.date}</p>
          </div>
          <Button size="lg" onClick={handleResume}>
            Resume workout
          </Button>
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <p className="text-muted-foreground">No workout in progress.</p>
          <Button size="lg" onClick={handleStart}>
            <Play /> Start workout
          </Button>
        </section>
      )}

      <TrainingActivity />

      <History />
    </main>
  );
}

function History() {
  // 'loading' sentinel distinguishes "still reading" from "no finished workouts".
  const summaries = useLiveQuery(
    () => workoutRepository.listFinishedWorkouts(),
    [],
    'loading' as const,
  );

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-muted-foreground">History</h2>

      {summaries === 'loading' ? (
        <div className="h-16 animate-pulse rounded-lg border bg-muted/30" />
      ) : summaries.length === 0 ? (
        <p className="text-sm text-muted-foreground">No finished workouts yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {summaries.map(({ workout, blockCount, setCount }) => (
            <li key={workout.id}>
              <Link
                to="/workout/$workoutId"
                params={{ workoutId: workout.id }}
                className="flex items-center justify-between gap-3 rounded-lg border p-4 hover:bg-accent"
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
    </section>
  );
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}
