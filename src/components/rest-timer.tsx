import { Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '#/components/ui/button.tsx';
import { now } from '#/domain/clock.ts';
import {
  formatRestDuration,
  getRestTimerElapsedMs,
  getRestTimerStorageKey,
  isRestTimerRunning,
  loadRestTimerState,
  parseRestTimerState,
  pauseRestTimer,
  resetRestTimer,
  saveRestTimerState,
  startRestTimer,
  type RestTimerState,
} from '#/domain/rest-timer.ts';
import { cn } from '#/lib/utils.ts';

const TICK_INTERVAL_MS = 250;

/**
 * Sticky bottom count-up rest timer for an in-progress Workout.
 *
 * Manual Start / Pause / Resume / Reset controls, backed by epoch timestamps so
 * locking the phone or switching apps never stalls the count.
 */
export function RestTimer({ workoutId }: { workoutId: string }) {
  const [state, setState] = useState<RestTimerState>(() => loadRestTimerState(workoutId));
  const [nowMs, setNowMs] = useState<number>(() => now());

  const running = isRestTimerRunning(state);

  useEffect(() => {
    if (!running) return;

    const tick = () => setNowMs(now());
    const id = window.setInterval(tick, TICK_INTERVAL_MS);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', tick);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', tick);
    };
  }, [running]);

  useEffect(() => {
    const key = getRestTimerStorageKey(workoutId);
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== key) return;
      setState(parseRestTimerState(event.newValue));
      setNowMs(now());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [workoutId]);

  const elapsedMs = getRestTimerElapsedMs(state, nowMs);
  const hasElapsed = elapsedMs > 0 || running;
  const formatted = formatRestDuration(elapsedMs);

  function handleStart() {
    const ts = now();
    const next = startRestTimer(state, ts);
    setState(next);
    setNowMs(ts);
    saveRestTimerState(workoutId, next);
  }

  function handlePause() {
    const ts = now();
    const next = pauseRestTimer(state, ts);
    setState(next);
    setNowMs(ts);
    saveRestTimerState(workoutId, next);
  }

  function handleReset() {
    const next = resetRestTimer();
    setState(next);
    setNowMs(now());
    saveRestTimerState(workoutId, next);
  }

  return (
    <aside aria-label="Rest timer" className="pointer-events-none fixed inset-x-0 bottom-0 z-30">
      <div className="mx-auto max-w-md px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div
          className={cn(
            'pointer-events-auto flex items-center justify-between gap-3 rounded-xl border bg-background/95 px-4 py-2.5 shadow-lg backdrop-blur-md transition-colors',
            running ? 'border-primary/30' : 'border-border',
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors',
                running ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
              )}
            >
              <Timer className="size-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {running && (
                  <span
                    aria-hidden="true"
                    className="size-1.5 animate-pulse rounded-full bg-emerald-600 dark:bg-emerald-400"
                  />
                )}
                <span className="text-xs font-medium text-muted-foreground">
                  {running ? 'Resting' : hasElapsed ? 'Paused' : 'Rest'}
                </span>
              </div>
              <output
                role="timer"
                aria-label="Rest duration"
                aria-live="off"
                className="block text-xl leading-tight font-semibold tracking-tight tabular-nums"
              >
                {formatted}
              </output>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Reset rest timer"
              disabled={!hasElapsed}
              onClick={handleReset}
            >
              <RotateCcw className="size-4" />
            </Button>
            {running ? (
              <Button
                type="button"
                variant="secondary"
                className="min-w-[5.75rem]"
                onClick={handlePause}
              >
                <Pause className="size-4" />
                Pause
              </Button>
            ) : (
              <Button type="button" className="min-w-[5.75rem]" onClick={handleStart}>
                <Play className="size-4" />
                {hasElapsed ? 'Resume' : 'Start'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
