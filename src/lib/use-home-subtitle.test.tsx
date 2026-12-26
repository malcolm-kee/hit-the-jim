import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { JimPerch } from '#/components/jim-perch.tsx';
import { HitTheJimDB } from '#/db/schema.ts';
import {
  DEFAULT_ACTIVE_SUBTITLE,
  DEFAULT_IDLE_SUBTITLE,
  resolveHomeIdleJim,
} from '#/domain/jim-thoughts.ts';
import { type HomeSubtitleData, useHomeSubtitle } from '#/lib/use-home-subtitle.ts';
import { createWorkoutRepository } from '#/repositories/workout-repository.ts';

function localTime(hour: number, minute = 0): Date {
  return new Date(2026, 11, 26, hour, minute, 0, 0);
}

function SubtitleProbe({
  data,
  getNow,
  rng,
}: {
  data: HomeSubtitleData | 'loading';
  getNow: () => Date;
  rng: () => number;
}) {
  const [petCount, setPetCount] = useState(0);
  const subtitle = useHomeSubtitle(data, { getNow, rng });
  const idleJim = resolveHomeIdleJim(subtitle.context);
  const canPetJim = idleJim.pose === 'stretch';
  const petting = canPetJim && petCount > 0;

  return (
    <div>
      <p data-testid="subtitle">{subtitle.text}</p>
      <p data-testid="context">{subtitle.context}</p>
      <JimPerch
        pose={petting ? 'stretch-pat' : idleJim.pose}
        width={idleJim.width}
        animate={canPetJim ? petting : Boolean(idleJim.animate)}
        showZzz={idleJim.showZzz}
        reactionKey={canPetJim ? petCount : undefined}
        onClick={canPetJim ? () => setPetCount((n) => n + 1) : undefined}
        ariaLabel={canPetJim ? 'Pet Jim' : undefined}
      />
      <span data-testid="pet-count">{petCount}</span>
    </div>
  );
}

describe('useHomeSubtitle', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('waits until data finishes loading, then chooses once and stays stable through re-renders and live updates', async () => {
    const now = localTime(6, 30);
    const rng = vi.fn().mockReturnValueOnce(0).mockReturnValue(0.99);

    const { container, rerender } = render(
      <SubtitleProbe data="loading" getNow={() => now} rng={rng} />,
    );

    expect(screen.getByTestId('subtitle').textContent).toBe(DEFAULT_IDLE_SUBTITLE);
    expect(screen.getByTestId('context').textContent).toBe('default');
    expect(rng).not.toHaveBeenCalled();

    rerender(
      <SubtitleProbe
        data={{ activeWorkoutId: null, latestFinished: null }}
        getNow={() => now}
        rng={rng}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('subtitle').textContent).toBe('We could still go back to bed.');
    });
    expect(screen.getByTestId('context').textContent).toBe('early-morning');
    // Non-stretch contextual poses stay decorative (petting is reserved for the default stretch pose).
    expect(container.querySelector('[data-jim-pose="doze"]')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pet Jim' })).toBeNull();
    expect(rng).toHaveBeenCalledTimes(1);

    // Subsequent live-query updates with the same activeWorkoutId must keep the line stable.
    rerender(
      <SubtitleProbe
        data={{
          activeWorkoutId: null,
          latestFinished: { finishedAt: now.getTime() - 30 * 24 * 60 * 60 * 1000 },
        }}
        getNow={() => now}
        rng={rng}
      />,
    );
    expect(screen.getByTestId('subtitle').textContent).toBe('We could still go back to bed.');
    expect(rng).toHaveBeenCalledTimes(1);
  });

  it('keeps petting interactive and subtitle stable on the default stretch pose', () => {
    const now = localTime(14, 0);
    const rng = vi.fn(() => 0);

    render(
      <SubtitleProbe
        data={{ activeWorkoutId: null, latestFinished: null }}
        getNow={() => now}
        rng={rng}
      />,
    );

    expect(screen.getByTestId('subtitle').textContent).toBe(DEFAULT_IDLE_SUBTITLE);
    const petButton = screen.getByRole('button', { name: 'Pet Jim' });
    expect(petButton.getAttribute('data-jim-pose')).toBe('stretch');

    fireEvent.click(petButton);
    fireEvent.click(petButton);
    expect(screen.getByTestId('pet-count').textContent).toBe('2');
    expect(petButton.getAttribute('data-jim-pose')).toBe('stretch-pat');
    expect(screen.getByTestId('subtitle').textContent).toBe(DEFAULT_IDLE_SUBTITLE);
  });

  it('selects synchronously on mount when route loader data is already available and syncs Jim pose', () => {
    const now = localTime(23, 0);
    const rng = vi.fn(() => 0);

    const { container } = render(
      <SubtitleProbe
        data={{ activeWorkoutId: null, latestFinished: null }}
        getNow={() => now}
        rng={rng}
      />,
    );

    expect(screen.getByTestId('subtitle').textContent).toBe('Finally. My operating hours.');
    expect(screen.getByTestId('context').textContent).toBe('late-night');
    expect(container.querySelector('[data-jim-pose="prowl"]')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pet Jim' })).toBeNull();
    expect(rng).toHaveBeenCalledTimes(1);
  });

  it('re-selects when the active Workout changes and restores pettable stretch on fallback', async () => {
    const now = localTime(14, 0);
    // 1st selection (idle, long-break): 0 → shows box thought + box pose (non-pettable)
    // 2nd selection (active workout w-1): 0 → shows active thought
    // 3rd selection (active workout w-2): 0.99 → falls back to default active copy
    // 4th selection (back to idle): 0.99 → falls back to default idle copy + pettable stretch
    const rng = vi
      .fn()
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.99)
      .mockReturnValueOnce(0.99);

    const longBreak = {
      finishedAt: now.getTime() - 21 * 24 * 60 * 60 * 1000,
    };

    const { container, rerender } = render(
      <SubtitleProbe
        data={{ activeWorkoutId: null, latestFinished: longBreak }}
        getNow={() => now}
        rng={rng}
      />,
    );
    expect(screen.getByTestId('subtitle').textContent).toBe("Oh good, you're here. I found a box.");
    expect(container.querySelector('[data-jim-pose="box"]')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pet Jim' })).toBeNull();

    rerender(
      <SubtitleProbe
        data={{ activeWorkoutId: 'w-1', latestFinished: longBreak }}
        getNow={() => now}
        rng={rng}
      />,
    );
    await waitFor(() => {
      expect(screen.getByTestId('subtitle').textContent).toBe('I kept the bench warm.');
    });

    rerender(
      <SubtitleProbe
        data={{ activeWorkoutId: 'w-2', latestFinished: longBreak }}
        getNow={() => now}
        rng={rng}
      />,
    );
    await waitFor(() => {
      expect(screen.getByTestId('subtitle').textContent).toBe(DEFAULT_ACTIVE_SUBTITLE);
    });

    rerender(
      <SubtitleProbe
        data={{ activeWorkoutId: null, latestFinished: longBreak }}
        getNow={() => now}
        rng={rng}
      />,
    );
    await waitFor(() => {
      expect(screen.getByTestId('subtitle').textContent).toBe(DEFAULT_IDLE_SUBTITLE);
    });
    expect(screen.getByRole('button', { name: 'Pet Jim' }).getAttribute('data-jim-pose')).toBe(
      'stretch',
    );

    expect(rng).toHaveBeenCalledTimes(4);
  });

  it('stays stable across live Dexie updates until the active Workout changes', async () => {
    const db = new HitTheJimDB(`home-subtitle-live-${Date.now()}`);
    const repo = createWorkoutRepository(db);
    const now = localTime(14, 0);
    const rng = vi.fn(() => 0);

    try {
      // Seed a finished workout from 21 days ago (long break).
      const finished = await repo.startWorkout();
      await repo.addBlock(finished.id, 'builtin:barbell-back-squat');
      await repo.finishWorkout(finished.id);
      await db.workouts.update(finished.id, {
        finishedAt: now.getTime() - 21 * 24 * 60 * 60 * 1000,
      });

      function LiveHomeHarness() {
        const data = useLiveQuery(
          async () => {
            const [active, latestFinished] = await Promise.all([
              repo.getActiveWorkout(),
              repo.getLatestFinishedWorkout(),
            ]);
            return {
              activeWorkoutId: active?.id ?? null,
              latestFinished: latestFinished ?? null,
            };
          },
          [],
          'loading' as const,
        );
        const subtitle = useHomeSubtitle(data, { getNow: () => now, rng });
        return <p data-testid="live-subtitle">{subtitle.text}</p>;
      }

      render(<LiveHomeHarness />);

      await waitFor(() => {
        expect(screen.getByTestId('live-subtitle').textContent).toBe(
          "Oh good, you're here. I found a box.",
        );
      });
      expect(rng).toHaveBeenCalledTimes(1);

      // Mutate the finished workout in IndexedDB so useLiveQuery re-emits while activeWorkoutId stays null.
      await repo.updateWorkoutNote(finished.id, 'back in the saddle');
      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(screen.getByTestId('live-subtitle').textContent).toBe(
        "Oh good, you're here. I found a box.",
      );
      expect(rng).toHaveBeenCalledTimes(1);

      // Starting a new Workout changes activeWorkoutId from null → new id.
      await repo.startWorkout();
      await waitFor(() => {
        expect(screen.getByTestId('live-subtitle').textContent).toBe('I kept the bench warm.');
      });
      expect(rng).toHaveBeenCalledTimes(2);
    } finally {
      cleanup();
      db.close();
      await db.delete();
    }
  });
});
