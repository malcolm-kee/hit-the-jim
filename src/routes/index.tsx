import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Dumbbell, Play } from 'lucide-react';

import { ExerciseProgressCard } from '#/components/exercise-progress-card.tsx';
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
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">Popular exercises</h2>
        <Link to="/progress" className="text-sm text-primary underline-offset-4 hover:underline">
          View all
        </Link>
      </div>

      {progress === 'loading' ? (
        <div className="h-28 animate-pulse rounded-lg border bg-muted/30" />
      ) : progress.length === 0 ? (
        <p className="text-sm text-muted-foreground">No logged Exercises yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {progress.map((item) => (
            <li key={item.exerciseId}>
              <ExerciseProgressCard progress={item} showWorkoutCount />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
