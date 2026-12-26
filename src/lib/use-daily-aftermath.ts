import { useEffect, useRef, useState } from 'react';

import { formatLocalDate, msUntilNextLocalMidnight } from '#/domain/clock.ts';
import {
  clearDailySurpriseAftermath,
  type DailySurpriseAftermath,
} from '#/domain/jim-surprises.ts';

export interface UseDailyAftermathOptions {
  readonly getNow?: () => Date;
  readonly storage?: Storage | null;
}

const defaultGetNow = () => new Date();

/**
 * Guards a verified daily surprise aftermath against local 12:00 AM midnight rollover
 * while Home stays open (and when the app returns to foreground after overnight sleep).
 */
export function useDailyAftermath(
  aftermath: DailySurpriseAftermath | null,
  options?: UseDailyAftermathOptions,
): DailySurpriseAftermath | null {
  const getNow = options?.getNow ?? defaultGetNow;
  const storage = options?.storage;
  const getNowRef = useRef(getNow);
  const storageRef = useRef(storage);
  getNowRef.current = getNow;
  storageRef.current = storage;

  const [expiredKey, setExpiredKey] = useState<string | null>(null);
  const aftermathWorkoutId = aftermath?.workoutId ?? null;
  const aftermathDate = aftermath?.date ?? null;
  const currentKey = aftermath
    ? `${aftermath.workoutId}:${aftermath.surpriseId}:${aftermath.date}`
    : null;

  const isAlreadyPastMidnight =
    aftermathDate !== null && aftermathDate !== formatLocalDate(getNow());

  useEffect(() => {
    if (!aftermathWorkoutId || !aftermathDate || !currentKey) return;

    let timer: number | null = null;

    function expireIfPastMidnight(): boolean {
      if (aftermathDate === formatLocalDate(getNowRef.current())) {
        return false;
      }
      clearDailySurpriseAftermath(aftermathWorkoutId!, storageRef.current);
      setExpiredKey(currentKey);
      return true;
    }

    function scheduleNextCheck() {
      if (timer !== null) window.clearTimeout(timer);
      const delayMs = msUntilNextLocalMidnight(getNowRef.current()) + 50;
      timer = window.setTimeout(() => {
        timer = null;
        if (!expireIfPastMidnight()) {
          // Reschedule if the timer woke slightly early (e.g. timer drift or clock adjustment).
          scheduleNextCheck();
        }
      }, delayMs);
    }

    if (expireIfPastMidnight()) return;
    scheduleNextCheck();

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!expireIfPastMidnight()) {
        scheduleNextCheck();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [aftermathWorkoutId, aftermathDate, currentKey]);

  if (!aftermath || isAlreadyPastMidnight || expiredKey === currentKey) {
    return null;
  }
  return aftermath;
}
