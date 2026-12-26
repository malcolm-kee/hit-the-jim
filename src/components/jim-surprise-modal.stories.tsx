import type { Meta, StoryObj } from '@storybook/react-vite';
import { Play, RotateCcw } from 'lucide-react';
import { useState } from 'react';

import { JimPerch } from '#/components/jim-perch.tsx';
import { HomeAftermathPropView } from '#/components/jim-surprise-art.tsx';
import { JimSurpriseModal } from '#/components/jim-surprise-modal.tsx';
import { Button } from '#/components/ui/button.tsx';
import type { JimSurprisePose } from '#/domain/jim-sprites.ts';
import {
  getJimHomeAftermath,
  getJimSurpriseReaction,
  JIM_SURPRISES,
  type JimSurprise,
} from '#/domain/jim-surprises.ts';

function findSurprise(id: JimSurprisePose): JimSurprise {
  const found = JIM_SURPRISES.find((item) => item.id === id);
  if (!found) throw new Error(`Unknown surprise ${id}`);
  return found;
}

function InteractiveSurprisePlayground() {
  const [openSurprise, setOpenSurprise] = useState<JimSurprise | null>(null);
  const [acceptedId, setAcceptedId] = useState<JimSurprisePose | null>(null);
  const [lastEvent, setLastEvent] = useState<string>(
    'Pick any surprise below to test its modal reaction and resulting Home aftermath.',
  );

  const aftermath = acceptedId ? getJimHomeAftermath(acceptedId) : null;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-8">
      <header className="flex flex-col gap-1.5">
        <h1 className="font-pixel text-[17px] leading-snug text-foreground">
          Surprise Modal Playground
        </h1>
        <p className="text-xs font-medium text-muted-foreground">{lastEvent}</p>
      </header>

      <section className="pj-card flex flex-col gap-3 p-4">
        <p className="text-xs font-bold tracking-wide text-primary uppercase">
          Trigger a surprise modal
        </p>
        <div className="grid grid-cols-2 gap-2">
          {JIM_SURPRISES.map((surprise) => (
            <Button
              key={surprise.id}
              type="button"
              size="sm"
              variant="outline"
              className="pj-btn-tactile h-auto flex-col items-start gap-0.5 bg-card px-3 py-2 text-left"
              onClick={() => setOpenSurprise(surprise)}
            >
              <span className="text-xs font-extrabold text-foreground">{surprise.buttonLabel}</span>
              <span className="text-[10px] font-medium text-muted-foreground">
                {getJimSurpriseReaction(surprise.id).kind}
              </span>
            </Button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            Resulting Home aftermath
          </p>
          {acceptedId && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => {
                setAcceptedId(null);
                setLastEvent('Cleared Home aftermath back to default idle Jim.');
              }}
            >
              <RotateCcw className="size-3" /> Reset
            </Button>
          )}
        </div>

        <div className="relative mt-11">
          {aftermath?.prop && <HomeAftermathPropView prop={aftermath.prop} />}
          <JimPerch
            pose={aftermath ? aftermath.pose : 'stretch'}
            width={aftermath?.width}
            animate={Boolean(aftermath?.animate)}
          />
          <Button
            type="button"
            size="lg"
            className="pj-btn-coral font-pixel h-[54px] w-full justify-start gap-2.5 rounded-xl pl-6 text-xs"
          >
            <Play className="size-3.5 fill-current" /> Start workout
          </Button>
        </div>
      </section>

      <JimSurpriseModal
        surprise={openSurprise}
        onAccept={(surprise) => {
          setAcceptedId(surprise.id);
          setLastEvent(
            `Accepted "${surprise.buttonLabel}" (${surprise.id}) → saved day-long Home aftermath.`,
          );
        }}
        onClose={() => {
          setOpenSurprise((current) => {
            if (current && current.id !== acceptedId) {
              setLastEvent(
                `Dismissed "${current.buttonLabel}" without saving (previous aftermath kept).`,
              );
            }
            return null;
          });
        }}
      />
    </main>
  );
}

function SingleSurpriseStory({ surpriseId }: { surpriseId: JimSurprisePose }) {
  const surprise = findSurprise(surpriseId);
  const [open, setOpen] = useState(true);
  const [status, setStatus] = useState('Tap the coral button to play the reaction, or × to skip.');

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-5 py-8 text-center">
      <p className="text-sm font-medium text-muted-foreground">{status}</p>
      <Button
        type="button"
        size="lg"
        className="pj-btn-coral font-pixel text-xs"
        onClick={() => {
          setStatus('Tap the coral button to play the reaction, or × to skip.');
          setOpen(true);
        }}
      >
        <RotateCcw className="size-3.5" /> Reopen “{surprise.buttonLabel}”
      </Button>

      <JimSurpriseModal
        surprise={open ? surprise : null}
        onAccept={() => setStatus(`Accepted "${surprise.buttonLabel}" — reaction played!`)}
        onClose={() => setOpen(false)}
      />
    </main>
  );
}

const meta: Meta<typeof SingleSurpriseStory> = {
  title: 'Jim/Surprise Modal',
  component: SingleSurpriseStory,
};

export default meta;

type Story = StoryObj<typeof meta>;

export const InteractiveLauncher: StoryObj = {
  render: () => <InteractiveSurprisePlayground />,
};

export const RiskIt: Story = {
  args: { surpriseId: 'surprise-tummy' },
};

export const SlapTheBeans: Story = {
  args: { surpriseId: 'surprise-high-five' },
};

export const AcceptGift: Story = {
  args: { surpriseId: 'surprise-gift' },
};

export const OrderUp: Story = {
  args: { surpriseId: 'surprise-biscuits' },
};

export const GoodLoaf: Story = {
  args: { surpriseId: 'surprise-loaf' },
};

export const ThanksJim: Story = {
  args: { surpriseId: 'surprise-butt' },
};

export const FairTrade: Story = {
  args: { surpriseId: 'surprise-blep' },
};

export const Cozy: Story = {
  args: { surpriseId: 'surprise-box' },
};

export const FloorTime: Story = {
  args: { surpriseId: 'surprise-sploot' },
};
