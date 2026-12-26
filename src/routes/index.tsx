import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Play } from 'lucide-react';

import { ExerciseProgressCard } from '#/components/exercise-progress-card.tsx';
import { JimPerch } from '#/components/jim-perch.tsx';
import { TrainingActivity } from '#/components/training-activity.tsx';
import { Button } from '#/components/ui/button.tsx';
import { progressRepository } from '#/repositories/progress-repository.ts';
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-pixel text-[19px] leading-snug tracking-tight text-foreground">
          Hit the Jim
        </h1>
        <p className="text-xs font-medium text-muted-foreground">
          {active && active !== 'loading' ? 'Workout waiting for you.' : 'Ready when you are.'}
        </p>
      </header>

      {active === 'loading' ? (
        <div className="mt-10 h-20 animate-pulse rounded-xl border bg-muted/50" />
      ) : active ? (
        <section className="relative mt-8">
          <JimPerch pose="sit" align="right" />
          <div className="pj-card flex flex-col gap-3 p-4">
            <div>
              <p className="text-xs font-bold tracking-wide text-primary uppercase">
                Workout in progress
              </p>
              <p className="text-lg font-extrabold tabular-nums">{active.date}</p>
            </div>
            <Button
              size="lg"
              onClick={handleResume}
              className="pj-btn-coral font-pixel h-12 rounded-xl text-xs"
            >
              <Play className="size-3.5 fill-current" /> Resume workout
            </Button>
          </div>
        </section>
      ) : (
        <section className="relative mt-11">
          <JimPerch pose="stretch" align="right" />
          <Button
            size="lg"
            onClick={handleStart}
            className="pj-btn-coral font-pixel h-[54px] w-full justify-start gap-2.5 rounded-xl pl-6 text-xs"
          >
            <Play className="size-3.5 fill-current" /> Start workout
          </Button>
        </section>
      )}

      <TrainingActivity />

      <PopularExercises />
    </main>
  );
}

function PopularExercises() {
  const progress = useLiveQuery(
    () => progressRepository.listPopularExerciseProgress(5),
    [],
    'loading' as const,
  );

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-pixel text-xs text-foreground">Popular exercises</h2>
        <Link
          to="/progress"
          className="text-xs font-bold text-primary underline-offset-4 hover:underline"
        >
          View all →
        </Link>
      </div>

      {progress === 'loading' ? (
        <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
      ) : progress.length === 0 ? (
        <div className="pj-card p-4">
          <p className="text-sm text-muted-foreground">No logged Exercises yet.</p>
        </div>
      ) : (
        <ul className="pj-card divide-y divide-border/70 overflow-hidden">
          {progress.map((item) => (
            <li key={item.exerciseId}>
              <ExerciseProgressCard progress={item} showWorkoutCount embedded />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
