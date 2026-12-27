import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Play } from 'lucide-react';

import { DataBackupControls } from '#/components/data-backup-controls.tsx';
import { ExerciseProgressCard } from '#/components/exercise-progress-card.tsx';
import { JimLoveHearts } from '#/components/jim-love-hearts.tsx';
import { JimPerch } from '#/components/jim-perch.tsx';
import { HomeAftermathPropView } from '#/components/jim-surprise-art.tsx';
import { JimThoughtCloud } from '#/components/jim-thought-cloud.tsx';
import { LanguageSwitchLink } from '#/components/language-switch-link.tsx';
import { PwaInstallCard } from '#/components/pwa-install-card.tsx';
import { TrainingActivity } from '#/components/training-activity.tsx';
import { Button } from '#/components/ui/button.tsx';
import { findLastUndoneExercise, resolveExerciseJimPose } from '#/domain/jim-sprites.ts';
import {
  clearDailySurpriseAftermath,
  type DailySurpriseAftermath,
  getJimHomeAftermath,
  readDailySurpriseAftermath,
} from '#/domain/jim-surprises.ts';
import { type HomeIdleJimSpec, resolveHomeIdleJim } from '#/domain/jim-thoughts.ts';
import { useDailyAftermath } from '#/lib/use-daily-aftermath.ts';
import { useHomeSubtitle } from '#/lib/use-home-subtitle.ts';
import { usePetJim } from '#/lib/use-pet-jim.ts';
import { m } from '#/paraglide/messages.js';
import { progressRepository } from '#/repositories/progress-repository.ts';
import { workoutRepository } from '#/repositories/workout-repository.ts';

async function loadHomeData() {
  if (typeof window === 'undefined') return 'loading' as const;
  const storedAftermath = readDailySurpriseAftermath();
  const [workout, latestFinished, aftermathWorkoutLive] = await Promise.all([
    workoutRepository.getActiveWorkout(),
    workoutRepository.getLatestFinishedWorkout(),
    storedAftermath
      ? workoutRepository.hasFinishedWorkout(storedAftermath.workoutId)
      : Promise.resolve(false),
  ]);

  let dailyAftermath: DailySurpriseAftermath | null = null;
  if (storedAftermath) {
    if (aftermathWorkoutLive) {
      dailyAftermath = storedAftermath;
    } else {
      clearDailySurpriseAftermath(storedAftermath.workoutId);
    }
  }

  if (!workout) {
    return {
      activeSession: null,
      latestFinished: latestFinished ?? null,
      dailyAftermath,
    };
  }
  const view = await workoutRepository.getWorkoutView(workout.id);
  return {
    activeSession: {
      workout,
      activeExercise: view ? findLastUndoneExercise(view.blocks) : null,
    },
    latestFinished: latestFinished ?? null,
    dailyAftermath,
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
  const dailyAftermath = useDailyAftermath(homeData === 'loading' ? null : homeData.dailyAftermath);
  const aftermathSpec = dailyAftermath ? getJimHomeAftermath(dailyAftermath.surpriseId) : null;
  const contextIdleJim = resolveHomeIdleJim(subtitle.context);
  const idleJim: HomeIdleJimSpec = aftermathSpec
    ? { pose: aftermathSpec.pose, width: aftermathSpec.width, animate: aftermathSpec.animate }
    : contextIdleJim;
  const canPetJim = idleJim.pose === 'stretch';
  const { petting, petCount, loveHearts, handlePetJim, removeLoveHeart } = usePetJim(
    active === null && canPetJim,
  );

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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 overflow-x-clip px-5 py-8">
      <header className="flex flex-col gap-3">
        <h1
          lang="en"
          className="font-pixel text-[19px] leading-snug tracking-tight text-foreground"
        >
          {m.appName()}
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
                {m.homeWorkoutInProgress()}
              </p>
              <p className="text-lg font-extrabold tabular-nums">{active.date}</p>
            </div>
            <Button
              size="lg"
              onClick={handleResume}
              className="pj-btn-coral font-pixel h-12 rounded-xl text-xs"
            >
              <Play className="size-3.5 fill-current" /> {m.homeResumeWorkout()}
            </Button>
          </div>
        </section>
      ) : (
        <section
          className="relative mt-11"
          data-jim-aftermath={dailyAftermath?.surpriseId ?? undefined}
        >
          {aftermathSpec?.prop && <HomeAftermathPropView prop={aftermathSpec.prop} />}
          <JimPerch
            pose={canPetJim && petting ? 'stretch-pat' : idleJim.pose}
            width={idleJim.width}
            animate={canPetJim ? petting : Boolean(idleJim.animate)}
            showZzz={idleJim.showZzz}
            reactionKey={canPetJim ? petCount : undefined}
            align="right"
            onClick={canPetJim ? handlePetJim : undefined}
            ariaLabel={canPetJim ? m.homePetJim() : undefined}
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
            <Play className="size-3.5 fill-current" /> {m.homeStartWorkout()}
          </Button>
        </section>
      )}

      <TrainingActivity />

      <PopularExercises />

      <PwaInstallCard />

      <footer className="mt-auto flex flex-col items-center gap-1 pt-4">
        <DataBackupControls />
        <LanguageSwitchLink />
      </footer>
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
        <h2 className="font-pixel text-xs text-foreground">{m.homePopularExercises()}</h2>
        <Link
          to="/progress"
          className="text-xs font-bold text-primary underline-offset-4 hover:underline"
        >
          {m.homeViewAll()}
        </Link>
      </div>

      {progress === 'loading' ? (
        <div className="h-28 animate-pulse rounded-xl border bg-muted/50" />
      ) : progress.length === 0 ? (
        <div className="pj-card p-4">
          <p className="text-sm text-muted-foreground">{m.homeNoLoggedExercises()}</p>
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
