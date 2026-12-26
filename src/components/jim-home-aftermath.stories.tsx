import type { Meta, StoryObj } from '@storybook/react-vite';
import { Play } from 'lucide-react';

import { JimLoveHearts } from '#/components/jim-love-hearts.tsx';
import { JimPerch } from '#/components/jim-perch.tsx';
import { HomeAftermathPropView } from '#/components/jim-surprise-art.tsx';
import { JimThoughtCloud } from '#/components/jim-thought-cloud.tsx';
import { Button } from '#/components/ui/button.tsx';
import type { JimSurprisePose } from '#/domain/jim-sprites.ts';
import { getJimHomeAftermath, JIM_SURPRISES } from '#/domain/jim-surprises.ts';
import {
  DEFAULT_IDLE_SUBTITLE,
  type HomeSubtitleResult,
  JIM_THOUGHTS,
} from '#/domain/jim-thoughts.ts';
import { usePetJim } from '#/lib/use-pet-jim.ts';

function HomeAftermathCard({
  surpriseId,
  subtitle = { context: 'default', text: DEFAULT_IDLE_SUBTITLE },
  caption,
}: {
  surpriseId: JimSurprisePose;
  subtitle?: HomeSubtitleResult;
  caption?: string;
}) {
  const aftermath = getJimHomeAftermath(surpriseId);
  const canPetJim = aftermath.pose === 'stretch';
  const { petting, petCount, loveHearts, handlePetJim, removeLoveHeart } = usePetJim(canPetJim);

  return (
    <div className="flex w-full max-w-[375px] flex-col gap-6 rounded-2xl border border-border/80 bg-background px-5 py-6">
      <header className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-pixel text-[19px] leading-snug tracking-tight text-foreground">
            Hit the Jim
          </h2>
          {caption && (
            <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
              {caption}
            </span>
          )}
        </div>
        <JimThoughtCloud subtitle={subtitle} />
      </header>

      <section className="relative mt-11" data-jim-aftermath={surpriseId}>
        {aftermath.prop && <HomeAftermathPropView prop={aftermath.prop} />}
        <JimPerch
          pose={canPetJim && petting ? 'stretch-pat' : aftermath.pose}
          width={aftermath.width}
          animate={canPetJim ? petting : Boolean(aftermath.animate)}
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

      <p className="text-[11px] font-medium text-muted-foreground">
        {canPetJim
          ? `Pettable stretch + ${aftermath.prop} prop (tap Jim to test hand + hearts)`
          : `Pose-based aftermath (${aftermath.pose}) — non-interactive`}
      </p>
    </div>
  );
}

type SubtitleMode = 'default' | 'early-morning' | 'late-night';

function resolveSubtitle(mode: SubtitleMode): HomeSubtitleResult {
  if (mode === 'early-morning') {
    return { context: 'early-morning', text: JIM_THOUGHTS['early-morning'][0] };
  }
  if (mode === 'late-night') {
    return { context: 'late-night', text: JIM_THOUGHTS['late-night'][0] };
  }
  return { context: 'default', text: DEFAULT_IDLE_SUBTITLE };
}

function SingleAftermathDemo({
  surpriseId,
  subtitleMode,
}: {
  surpriseId: JimSurprisePose;
  subtitleMode: SubtitleMode;
}) {
  const surprise = JIM_SURPRISES.find((s) => s.id === surpriseId);
  return (
    <div className="flex justify-center p-5">
      <HomeAftermathCard
        surpriseId={surpriseId}
        subtitle={resolveSubtitle(subtitleMode)}
        caption={surprise?.buttonLabel}
      />
    </div>
  );
}

const meta: Meta<typeof SingleAftermathDemo> = {
  title: 'Jim/Home Aftermaths',
  component: SingleAftermathDemo,
  argTypes: {
    surpriseId: {
      control: 'select',
      options: JIM_SURPRISES.map((s) => s.id),
    },
    subtitleMode: {
      control: 'inline-radio',
      options: ['default', 'early-morning', 'late-night'],
    },
  },
  args: {
    surpriseId: 'surprise-gift',
    subtitleMode: 'default',
  },
};

export default meta;

type Story = StoryObj<typeof meta>;

export const AllNineAftermaths: StoryObj = {
  render: () => (
    <div className="mx-auto grid max-w-6xl grid-cols-1 justify-items-center gap-6 p-6 md:grid-cols-2 xl:grid-cols-3">
      {JIM_SURPRISES.map((surprise) => (
        <HomeAftermathCard
          key={surprise.id}
          surpriseId={surprise.id}
          caption={surprise.buttonLabel}
        />
      ))}
    </div>
  ),
};

export const PropBasedPettable: StoryObj = {
  render: () => (
    <div className="mx-auto grid max-w-4xl grid-cols-1 justify-items-center gap-6 p-6 md:grid-cols-2">
      {JIM_SURPRISES.filter((s) => Boolean(getJimHomeAftermath(s.id).prop)).map((surprise) => (
        <HomeAftermathCard
          key={surprise.id}
          surpriseId={surprise.id}
          caption={surprise.buttonLabel}
        />
      ))}
    </div>
  ),
};

export const PoseBasedRecovery: StoryObj = {
  render: () => (
    <div className="mx-auto grid max-w-6xl grid-cols-1 justify-items-center gap-6 p-6 md:grid-cols-2 xl:grid-cols-3">
      {JIM_SURPRISES.filter((s) => !getJimHomeAftermath(s.id).prop).map((surprise) => (
        <HomeAftermathCard
          key={surprise.id}
          surpriseId={surprise.id}
          caption={surprise.buttonLabel}
        />
      ))}
    </div>
  ),
};

export const SingleAftermathInspector: Story = {};
