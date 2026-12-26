import { Pause, Play, RotateCcw, SlidersHorizontal, Sun, Timer, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { JimPerch } from '#/components/jim-perch.tsx';
import { Button } from '#/components/ui/button.tsx';
import { Switch } from '#/components/ui/switch.tsx';
import { now } from '#/domain/clock.ts';
import { resolveRestTimerJimPose, type JimExerciseRef } from '#/domain/jim-sprites.ts';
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
import { m } from '#/paraglide/messages.js';

const TICK_INTERVAL_MS = 250;
const SET_CELEBRATION_MS = 2400;

export interface SetLoggedEvent {
  /** 1-based set number inside the Block where the Set was logged. */
  readonly setNumber: number;
  /** Monotonic token distinguishing consecutive logged Sets. */
  readonly nonce: number;
  /** Exercise for which the Set was logged (selects Jim's celebration workout pose). */
  readonly exercise?: JimExerciseRef | null;
}

/**
 * Sticky bottom count-up rest timer for an in-progress Workout.
 *
 * Keeps a compact single-row footprint with Start / Pause / Resume / Reset,
 * highlights 3m and 5m milestones visually, tucks optional chime & screen
 * wake lock settings into a lightweight popover above the bar, and hosts Jim
 * perched along the bar's top border.
 */
export function RestTimer({
  workoutId,
  setLoggedEvent = null,
  activeExercise = null,
  hideJim,
}: {
  workoutId: string;
  setLoggedEvent?: SetLoggedEvent | null;
  activeExercise?: JimExerciseRef | null;
  hideJim?: boolean;
}) {
  const [state, setState] = useState<RestTimerState>(() => loadRestTimerState(workoutId));
  const [nowMs, setNowMs] = useState<number>(() => now());
  const [prefs, setPrefs] = useState<RestTimerPreferences>(() => loadRestTimerPreferences());
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [celebratingNonce, setCelebratingNonce] = useState<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  const running = isRestTimerRunning(state);
  const elapsedMs = getRestTimerElapsedMs(state, nowMs);
  const hasElapsed = elapsedMs > 0 || running;
  const formatted = formatRestDuration(elapsedMs);
  const milestone = getRestTimerMilestone(elapsedMs);
  const wakeLockSupported = isWakeLockSupported();
  const celebratingSet = setLoggedEvent !== null && celebratingNonce === setLoggedEvent.nonce;
  const jimPose = resolveRestTimerJimPose({
    running,
    hasElapsed,
    milestone,
    celebratingSet,
    celebratingExercise: setLoggedEvent?.exercise,
    activeExercise,
  });

  // Track the last seen milestone so we chime exactly once when crossing 3m or 5m,
  // never on initial page reload and never retroactively when unmuting.
  const prevMilestoneRef = useRef<RestTimerMilestone>(milestone);

  useWakeLock(running && prefs.wakeLockEnabled);

  useEffect(() => {
    if (!setLoggedEvent) return;
    setCelebratingNonce(setLoggedEvent.nonce);
    const id = window.setTimeout(() => {
      setCelebratingNonce((current) => (current === setLoggedEvent.nonce ? null : current));
    }, SET_CELEBRATION_MS);
    return () => window.clearTimeout(id);
  }, [setLoggedEvent]);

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
    <aside
      aria-label={m.restTimerAria()}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30"
    >
      <div
        ref={containerRef}
        className="mx-auto max-w-md px-4 pt-14 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        style={{
          background:
            'linear-gradient(180deg, transparent 0%, color-mix(in oklab, var(--background) 88%, transparent) 46%, var(--background) 100%)',
        }}
      >
        {optionsOpen && (
          <div
            role="region"
            aria-label={m.restTimerOptionsAria()}
            className="pj-card pointer-events-auto relative z-30 mb-3 flex flex-col gap-2.5 px-4 py-3"
          >
            <label className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <Volume2 className="size-4 text-muted-foreground" aria-hidden="true" />
                {m.restTimerChimeLabel()}
              </span>
              <Switch
                size="sm"
                aria-label={m.restTimerChimeLabel()}
                checked={prefs.chimeEnabled}
                onCheckedChange={handleChimeChange}
              />
            </label>

            {wakeLockSupported && (
              <label className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <Sun className="size-4 text-muted-foreground" aria-hidden="true" />
                  {m.restTimerWakeLockLabel()}
                </span>
                <Switch
                  size="sm"
                  aria-label={m.restTimerWakeLockLabel()}
                  checked={prefs.wakeLockEnabled}
                  onCheckedChange={handleWakeLockChange}
                />
              </label>
            )}
          </div>
        )}

        <div className="pointer-events-auto relative">
          {!hideJim && !optionsOpen && (
            <JimPerch
              pose={jimPose}
              animate={celebratingSet || running}
              align="left"
              badge={
                celebratingSet && setLoggedEvent
                  ? m.restTimerSetBadge({ number: setLoggedEvent.setNumber })
                  : null
              }
              showZzz={jimPose === 'doze' && running}
              className="[view-transition-name:jim]"
            />
          )}

          <div
            data-milestone={milestone}
            className={cn(
              'flex items-center justify-between gap-2 rounded-2xl border-[2.5px] border-[var(--pj-ink)] px-3.5 py-2.5 shadow-[0_3.5px_0_var(--pj-ink)] transition-colors',
              milestone === '5m'
                ? 'bg-rose-100 dark:bg-rose-950/95'
                : milestone === '3m'
                  ? 'bg-amber-100 dark:bg-amber-950/95'
                  : 'bg-card',
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--pj-ink)] transition-colors',
                  milestone === '5m'
                    ? running
                      ? 'bg-rose-600 text-white'
                      : 'bg-rose-200/80 text-rose-900 dark:bg-rose-900 dark:text-rose-100'
                    : milestone === '3m'
                      ? running
                        ? 'bg-amber-500 text-white'
                        : 'bg-amber-200/80 text-amber-900 dark:bg-amber-900 dark:text-amber-100'
                      : running
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-background text-foreground',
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
                        'size-1.5 animate-pulse rounded-[2px]',
                        milestone === '5m'
                          ? 'bg-rose-600 dark:bg-rose-400'
                          : milestone === '3m'
                            ? 'bg-amber-600 dark:bg-amber-400'
                            : 'bg-emerald-600 dark:bg-emerald-400',
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      'text-xs font-bold',
                      milestone === '5m'
                        ? 'text-rose-900 dark:text-rose-200'
                        : milestone === '3m'
                          ? 'text-amber-900 dark:text-amber-200'
                          : 'text-muted-foreground',
                    )}
                  >
                    {running
                      ? m.restTimerStateResting()
                      : hasElapsed
                        ? m.restTimerStatePaused()
                        : m.restTimerStateRest()}
                  </span>
                  {milestone !== 'none' && (
                    <span
                      className={cn(
                        'rounded-full border px-1.5 py-0.5 text-[10px] leading-none font-extrabold',
                        milestone === '5m'
                          ? 'border-rose-700 bg-rose-200 text-rose-900 dark:border-rose-400 dark:bg-rose-900 dark:text-rose-100'
                          : 'border-amber-700 bg-amber-200 text-amber-950 dark:border-amber-400 dark:bg-amber-900 dark:text-amber-100',
                      )}
                    >
                      {milestone === '5m' ? m.restTimerMilestone5m() : m.restTimerMilestone3m()}
                    </span>
                  )}
                </div>
                <output
                  role="timer"
                  aria-label={m.restTimerDurationAria()}
                  aria-live="off"
                  className={cn(
                    'block text-2xl leading-tight font-extrabold tracking-tight tabular-nums',
                    milestone === '5m'
                      ? 'text-rose-950 dark:text-rose-100'
                      : milestone === '3m'
                        ? 'text-amber-950 dark:text-amber-100'
                        : 'text-foreground',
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
                aria-label={m.restTimerOptionsAria()}
                aria-expanded={optionsOpen}
                onClick={() => setOptionsOpen((open) => !open)}
              >
                <SlidersHorizontal className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={m.restTimerResetAria()}
                disabled={!hasElapsed}
                onClick={handleReset}
              >
                <RotateCcw className="size-4" />
              </Button>
              {running ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="pj-btn-tactile min-w-[5.5rem] bg-background font-extrabold"
                  onClick={handlePause}
                >
                  <Pause className="size-4" />
                  {m.restTimerPause()}
                </Button>
              ) : (
                <Button
                  type="button"
                  className="pj-btn-tactile min-w-[5.5rem] font-extrabold"
                  onClick={handleStart}
                >
                  <Play className="size-4" />
                  {hasElapsed ? m.restTimerResume() : m.restTimerStart()}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
