import type { Meta, StoryObj } from '@storybook/react-vite';
import { Play } from 'lucide-react';

import { JimLoveHearts } from '#/components/jim-love-hearts.tsx';
import { JimPerch } from '#/components/jim-perch.tsx';
import { JimThoughtCloud } from '#/components/jim-thought-cloud.tsx';
import { Button } from '#/components/ui/button.tsx';
import {
  DEFAULT_ACTIVE_SUBTITLE,
  DEFAULT_IDLE_SUBTITLE,
  type HomeSubtitleResult,
  JIM_THOUGHTS,
  type JimThoughtContext,
  resolveHomeIdleJim,
} from '#/domain/jim-thoughts.ts';
import { usePetJim } from '#/lib/use-pet-jim.ts';

function HomeContextCard({
  label,
  subtitle,
  activeWorkout = false,
}: {
  label: string;
  subtitle: HomeSubtitleResult;
  activeWorkout?: boolean;
}) {
  const idleJim = resolveHomeIdleJim(subtitle.context);
  const canPetJim = !activeWorkout && idleJim.pose === 'stretch';
  const { petting, petCount, loveHearts, handlePetJim, removeLoveHeart } = usePetJim(canPetJim);

  return (
    <div className="flex w-full max-w-[375px] flex-col gap-6 rounded-2xl border border-border/80 bg-background px-5 py-6">
      <header className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-pixel text-[19px] leading-snug tracking-tight text-foreground">
            Hit the Jim
          </h2>
          <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
            {label}
          </span>
        </div>
        <JimThoughtCloud subtitle={subtitle} />
      </header>

      {activeWorkout ? (
        <section className="relative mt-11">
          <JimPerch pose="squat" align="right" />
          <div className="pj-card flex flex-col gap-3 p-4">
            <div>
              <p className="text-xs font-bold tracking-wide text-primary uppercase">
                Workout in progress
              </p>
              <p className="text-lg font-extrabold tabular-nums">2026-12-26</p>
            </div>
            <Button
              type="button"
              size="lg"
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
          />
          <Button
            type="button"
            size="lg"
            className="pj-btn-coral font-pixel h-[54px] w-full justify-start gap-2.5 rounded-xl pl-6 text-xs"
          >
            <Play className="size-3.5 fill-current" /> Start workout
          </Button>
        </section>
      )}
    </div>
  );
}

const CONTEXT_STORIES: ReadonlyArray<{
  label: string;
  subtitle: HomeSubtitleResult;
  activeWorkout?: boolean;
}> = [
  { label: 'default', subtitle: { context: 'default', text: DEFAULT_IDLE_SUBTITLE } },
  {
    label: 'workout-in-progress',
    subtitle: { context: 'workout-in-progress', text: JIM_THOUGHTS['workout-in-progress'][0] },
    activeWorkout: true,
  },
  {
    label: 'workout-in-progress (fallback)',
    subtitle: { context: 'default', text: DEFAULT_ACTIVE_SUBTITLE },
    activeWorkout: true,
  },
  {
    label: 'long-break',
    subtitle: { context: 'long-break', text: JIM_THOUGHTS['long-break'][0] },
  },
  {
    label: 'early-morning',
    subtitle: { context: 'early-morning', text: JIM_THOUGHTS['early-morning'][0] },
  },
  {
    label: 'late-night',
    subtitle: { context: 'late-night', text: JIM_THOUGHTS['late-night'][0] },
  },
];

const meta: Meta = {
  title: 'Jim/Home Contextual States',
};

export default meta;

export const AllContextualStates: StoryObj = {
  render: () => (
    <div className="mx-auto grid max-w-6xl grid-cols-1 justify-items-center gap-6 p-6 md:grid-cols-2 xl:grid-cols-3">
      {CONTEXT_STORIES.map((item) => (
        <HomeContextCard
          key={item.label}
          label={item.label}
          subtitle={item.subtitle}
          activeWorkout={item.activeWorkout}
        />
      ))}
    </div>
  ),
};

export const ThoughtCloudsOnly: StoryObj = {
  render: () => {
    const contexts: readonly JimThoughtContext[] = [
      'workout-in-progress',
      'long-break',
      'early-morning',
      'late-night',
    ];
    return (
      <div className="mx-auto flex max-w-md flex-col gap-6 p-6">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold text-muted-foreground uppercase">default</span>
          <JimThoughtCloud subtitle={{ context: 'default', text: DEFAULT_IDLE_SUBTITLE }} />
        </div>
        {contexts.map((context) => (
          <div key={context} className="flex flex-col gap-1">
            <span className="text-[11px] font-bold text-muted-foreground uppercase">{context}</span>
            <JimThoughtCloud subtitle={{ context, text: JIM_THOUGHTS[context][0] }} />
          </div>
        ))}
      </div>
    );
  },
};
