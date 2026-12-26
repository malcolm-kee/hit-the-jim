import { Pause, Play, RotateCcw, SlidersHorizontal, Sun, Timer, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '#/components/ui/button.tsx';
import { Switch } from '#/components/ui/switch.tsx';
import { now } from '#/domain/clock.ts';
import {
  formatRestDuration,
  getRestTimerElapsedMs,
  getRestTimerMilestone,
  getRestTimerStorageKey,
  isRestTimerRunning,
  loadRestTimerPreferences,
  loadRestTimerState,
  parseRestTimerState,
  pauseRestTimer,
  resetRestTimer,
  saveRestTimerPreferences,
  saveRestTimerState,
  startRestTimer,
  type RestTimerMilestone,
  type RestTimerPreferences,
  type RestTimerState,
} from '#/domain/rest-timer.ts';
import { playRestMilestoneChime, unlockRestTimerAudio } from '#/lib/rest-timer-audio.ts';
import { isWakeLockSupported, useWakeLock } from '#/lib/use-wake-lock.ts';
import { cn } from '#/lib/utils.ts';

const TICK_INTERVAL_MS = 250;

/**
 * Sticky bottom count-up rest timer for an in-progress Workout.
 *
 * Keeps a compact single-row footprint with Start / Pause / Resume / Reset,
 * highlights 3m and 5m milestones visually, and tucks optional chime & screen
 * wake lock settings into a lightweight popover above the bar.
 */
export function RestTimer({ workoutId }: { workoutId: string }) {
  const [state, setState] = useState<RestTimerState>(() => loadRestTimerState(workoutId));
  const [nowMs, setNowMs] = useState<number>(() => now());
  const [prefs, setPrefs] = useState<RestTimerPreferences>(() => loadRestTimerPreferences());
  const [optionsOpen, setOptionsOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const running = isRestTimerRunning(state);
  const elapsedMs = getRestTimerElapsedMs(state, nowMs);
  const hasElapsed = elapsedMs > 0 || running;
  const formatted = formatRestDuration(elapsedMs);
  const milestone = getRestTimerMilestone(elapsedMs);
  const wakeLockSupported = isWakeLockSupported();

  // Track the last seen milestone so we chime exactly once when crossing 3m or 5m,
  // never on initial page reload and never retroactively when unmuting.
  const prevMilestoneRef = useRef<RestTimerMilestone>(milestone);

  useWakeLock(running && prefs.wakeLockEnabled);

  useEffect(() => {
    if (milestone === prevMilestoneRef.current) return;
    prevMilestoneRef.current = milestone;
    if (running && prefs.chimeEnabled && (milestone === '3m' || milestone === '5m')) {
      playRestMilestoneChime(milestone);
    }
  }, [milestone, running, prefs.chimeEnabled]);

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
      const next = parseRestTimerState(event.newValue);
      const ts = now();
      setState(next);
      setNowMs(ts);
      prevMilestoneRef.current = getRestTimerMilestone(getRestTimerElapsedMs(next, ts));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [workoutId]);

  useEffect(() => {
    if (!optionsOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOptionsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOptionsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [optionsOpen]);

  function handleStart() {
    if (prefs.chimeEnabled) {
      unlockRestTimerAudio();
    }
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
    prevMilestoneRef.current = 'none';
    setState(next);
    setNowMs(now());
    saveRestTimerState(workoutId, next);
  }

  function handleChimeChange(checked: boolean) {
    if (checked) {
      unlockRestTimerAudio();
    }
    const nextPrefs: RestTimerPreferences = { ...prefs, chimeEnabled: checked };
    setPrefs(nextPrefs);
    saveRestTimerPreferences(nextPrefs);
  }

  function handleWakeLockChange(checked: boolean) {
    const nextPrefs: RestTimerPreferences = { ...prefs, wakeLockEnabled: checked };
    setPrefs(nextPrefs);
    saveRestTimerPreferences(nextPrefs);
  }

  return (
    <aside aria-label="Rest timer" className="pointer-events-none fixed inset-x-0 bottom-0 z-30">
      <div
        ref={containerRef}
        className="mx-auto max-w-md px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        {optionsOpen && (
          <div
            role="region"
            aria-label="Rest timer options"
            className="pointer-events-auto mb-2 flex flex-col gap-2.5 rounded-xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur-md"
          >
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <Volume2 className="size-4 text-muted-foreground" aria-hidden="true" />
                3m &amp; 5m chime
              </span>
              <Switch
                size="sm"
                aria-label="3m & 5m chime"
                checked={prefs.chimeEnabled}
                onCheckedChange={handleChimeChange}
              />
            </label>

            {wakeLockSupported && (
              <label className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <Sun className="size-4 text-muted-foreground" aria-hidden="true" />
                  Keep screen on
                </span>
                <Switch
                  size="sm"
                  aria-label="Keep screen on"
                  checked={prefs.wakeLockEnabled}
                  onCheckedChange={handleWakeLockChange}
                />
              </label>
            )}
          </div>
        )}

        <div
          data-milestone={milestone}
          className={cn(
            'pointer-events-auto flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 shadow-lg backdrop-blur-md transition-colors',
            milestone === '5m'
              ? 'border-rose-500/70 bg-rose-50/95 dark:border-rose-400/60 dark:bg-rose-950/90'
              : milestone === '3m'
                ? 'border-amber-500/60 bg-amber-50/95 dark:border-amber-400/50 dark:bg-amber-950/90'
                : running
                  ? 'border-primary/30 bg-background/95'
                  : 'border-border bg-background/95',
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors',
                milestone === '5m'
                  ? running
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-500/20 text-rose-800 dark:text-rose-200'
                  : milestone === '3m'
                    ? running
                      ? 'bg-amber-500 text-white'
                      : 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    : running
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground',
              )}
            >
              <Timer className="size-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {running && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-1.5 animate-pulse rounded-full',
                      milestone === '5m'
                        ? 'bg-rose-600 dark:bg-rose-400'
                        : milestone === '3m'
                          ? 'bg-amber-500 dark:bg-amber-400'
                          : 'bg-emerald-600 dark:bg-emerald-400',
                    )}
                  />
                )}
                <span className="text-xs font-medium text-muted-foreground">
                  {running ? 'Resting' : hasElapsed ? 'Paused' : 'Rest'}
                </span>
                {milestone !== 'none' && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold',
                      milestone === '5m'
                        ? 'bg-rose-500/15 text-rose-800 dark:text-rose-200'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-200',
                    )}
                  >
                    {milestone === '5m' ? '5m+' : '3m+'}
                  </span>
                )}
              </div>
              <output
                role="timer"
                aria-label="Rest duration"
                aria-live="off"
                className={cn(
                  'block text-xl leading-tight font-semibold tracking-tight tabular-nums',
                  milestone === '5m'
                    ? 'text-rose-950 dark:text-rose-100'
                    : milestone === '3m'
                      ? 'text-amber-950 dark:text-amber-100'
                      : undefined,
                )}
              >
                {formatted}
              </output>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              size="icon-sm"
              variant={optionsOpen ? 'secondary' : 'ghost'}
              aria-label="Rest timer options"
              aria-expanded={optionsOpen}
              onClick={() => setOptionsOpen((open) => !open)}
            >
              <SlidersHorizontal className="size-4" />
            </Button>
            <Button
              type="button"
              size="icon-sm"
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
                className="min-w-[5.5rem]"
                onClick={handlePause}
              >
                <Pause className="size-4" />
                Pause
              </Button>
            ) : (
              <Button type="button" className="min-w-[5.5rem]" onClick={handleStart}>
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
