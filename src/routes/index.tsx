import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { DataBackupControls } from '#/components/data-backup-controls.tsx';
import { ExerciseProgressCard } from '#/components/exercise-progress-card.tsx';
import {
  createJimLoveHeart,
  type JimLoveHeart,
  JimLoveHearts,
} from '#/components/jim-love-hearts.tsx';
import { JimPerch } from '#/components/jim-perch.tsx';
import { JimThoughtCloud } from '#/components/jim-thought-cloud.tsx';
import { TrainingActivity } from '#/components/training-activity.tsx';
import { Button } from '#/components/ui/button.tsx';
import {
  findLastUndoneExercise,
  JIM_SPRITES,
  resolveExerciseJimPose,
} from '#/domain/jim-sprites.ts';
import { resolveHomeIdleJim } from '#/domain/jim-thoughts.ts';
import { useHomeSubtitle } from '#/lib/use-home-subtitle.ts';
import { progressRepository } from '#/repositories/progress-repository.ts';
import { workoutRepository } from '#/repositories/workout-repository.ts';

const STRETCH_PAT_MS = 1400;
const MAX_ACTIVE_HEARTS = 12;

async function loadHomeData() {
  if (typeof window === 'undefined') return 'loading' as const;
  const [workout, latestFinished] = await Promise.all([
    workoutRepository.getActiveWorkout(),
    workoutRepository.getLatestFinishedWorkout(),
  ]);
  if (!workout) {
    return {
      activeSession: null,
      latestFinished: latestFinished ?? null,
    };
  }
  const view = await workoutRepository.getWorkoutView(workout.id);
  return {
    activeSession: {
      workout,
      activeExercise: view ? findLastUndoneExercise(view.blocks) : null,
    },
    latestFinished: latestFinished ?? null,
  };
}

export const Route = createFileRoute('/')({
  loader: loadHomeData,
  // Local IndexedDB reads take ~1ms; avoid reusing a stale pre-workout snapshot on return
  // so view transitions capture the exact current Jim pose on the first frame.
  gcTime: 0,
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  const initialHomeData = Route.useLoaderData();
  // 'loading' sentinel distinguishes "still reading" from "no in-progress workout".
  const homeData = useLiveQuery(loadHomeData, [], initialHomeData);
  const activeSession = homeData === 'loading' ? 'loading' : homeData.activeSession;
  const active =
    activeSession === 'loading' ? 'loading' : activeSession ? activeSession.workout : null;
  const activeJimPose =
    activeSession && activeSession !== 'loading' && activeSession.activeExercise
      ? resolveExerciseJimPose(activeSession.activeExercise)
      : 'sit';
  const subtitle = useHomeSubtitle(
    homeData === 'loading'
      ? 'loading'
      : {
          activeWorkoutId: homeData.activeSession?.workout.id ?? null,
          latestFinished: homeData.latestFinished,
        },
  );
  const idleJim = resolveHomeIdleJim(subtitle.context);
  const canPetJim = idleJim.pose === 'stretch';
  const [petting, setPetting] = useState(false);
  const [petCount, setPetCount] = useState(0);
  const [loveHearts, setLoveHearts] = useState<readonly JimLoveHeart[]>([]);
  const petTimerRef = useRef<number | null>(null);
  const heartTimersRef = useRef<Map<number, number>>(new Map());
  const nextHeartIdRef = useRef(1);
  const lastHeartAngleRef = useRef<number | null>(null);

  useEffect(() => {
    if (active !== null || idleJim.pose !== 'stretch' || typeof window === 'undefined') return;
    const preload = new window.Image();
    preload.src = JIM_SPRITES['stretch-pat'].frames[0];
  }, [active, idleJim.pose]);

  useEffect(() => {
    const heartTimers = heartTimersRef.current;
    return () => {
      if (petTimerRef.current !== null) {
        window.clearTimeout(petTimerRef.current);
      }
      for (const timer of heartTimers.values()) {
        window.clearTimeout(timer);
      }
      heartTimers.clear();
    };
  }, []);

  function removeLoveHeart(id: number) {
    const timer = heartTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      heartTimersRef.current.delete(id);
    }
    setLoveHearts((current) => current.filter((heart) => heart.id !== id));
  }

  function handlePetJim() {
    setPetting(true);
    setPetCount((count) => count + 1);
    if (petTimerRef.current !== null) {
      window.clearTimeout(petTimerRef.current);
    }
    petTimerRef.current = window.setTimeout(() => {
      setPetting(false);
      petTimerRef.current = null;
    }, STRETCH_PAT_MS);

    const heartId = nextHeartIdRef.current++;
    const heart = createJimLoveHeart(heartId, lastHeartAngleRef.current);
    lastHeartAngleRef.current = heart.angleDeg;
    setLoveHearts((current) => [...current.slice(-(MAX_ACTIVE_HEARTS - 1)), heart]);

    // Safety cleanup if animationend does not fire (e.g., backgrounded tab)
    const fallbackTimer = window.setTimeout(() => {
      removeLoveHeart(heartId);
    }, heart.durationMs + 250);
    heartTimersRef.current.set(heartId, fallbackTimer);
  }

  async function handleStart() {
    const workout = await workoutRepository.startWorkout();
    await navigate({
      to: '/workout/$workoutId',
      params: { workoutId: workout.id },
      viewTransition: true,
    });
  }

  async function handleResume() {
    if (active && active !== 'loading') {
      await navigate({
        to: '/workout/$workoutId',
        params: { workoutId: active.id },
        viewTransition: true,
      });
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-8">
      <header className="flex flex-col gap-3">
        <h1 className="font-pixel text-[19px] leading-snug tracking-tight text-foreground">
          Hit the Jim
        </h1>
        <JimThoughtCloud subtitle={subtitle} />
      </header>

      {active === 'loading' ? (
        <div className="mt-10 h-20 animate-pulse rounded-xl border bg-muted/50" />
      ) : active ? (
        <section className="relative mt-11">
          <JimPerch pose={activeJimPose} align="right" className="[view-transition-name:jim]" />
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
          <JimPerch
            pose={canPetJim && petting ? 'stretch-pat' : idleJim.pose}
            width={idleJim.width}
            animate={canPetJim ? petting : Boolean(idleJim.animate)}
            showZzz={idleJim.showZzz}
            reactionKey={canPetJim ? petCount : undefined}
            align="right"
            onClick={canPetJim ? handlePetJim : undefined}
            ariaLabel={canPetJim ? 'Pet Jim' : undefined}
            overlay={
              canPetJim ? (
                <JimLoveHearts hearts={loveHearts} onHeartDone={removeLoveHeart} />
              ) : undefined
            }
            className="[view-transition-name:jim]"
          />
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

      <DataBackupControls />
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
