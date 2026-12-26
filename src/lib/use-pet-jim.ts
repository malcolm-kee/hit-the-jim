import { useEffect, useRef, useState } from 'react';

import { createJimLoveHeart, type JimLoveHeart } from '#/components/jim-love-hearts.tsx';
import { JIM_SPRITES } from '#/domain/jim-sprites.ts';

const STRETCH_PAT_MS = 1400;
const MAX_ACTIVE_HEARTS = 12;

export interface UsePetJimResult {
  readonly petting: boolean;
  readonly petCount: number;
  readonly loveHearts: readonly JimLoveHeart[];
  readonly handlePetJim: () => void;
  readonly removeLoveHeart: (id: number) => void;
}

/**
 * Shared tap-to-pet state machine for `stretch` Jim on Home (and Storybook previews):
 * swaps to `stretch-pat` briefly, fans out floating pixel hearts, and cleans up all
 * timers on unmount.
 */
export function usePetJim(enabled: boolean): UsePetJimResult {
  const [petting, setPetting] = useState(false);
  const [petCount, setPetCount] = useState(0);
  const [loveHearts, setLoveHearts] = useState<readonly JimLoveHeart[]>([]);
  const petTimerRef = useRef<number | null>(null);
  const heartTimersRef = useRef<Map<number, number>>(new Map());
  const nextHeartIdRef = useRef(1);
  const lastHeartAngleRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const preload = new window.Image();
    preload.src = JIM_SPRITES['stretch-pat'].frames[0];
  }, [enabled]);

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

  return { petting, petCount, loveHearts, handlePetJim, removeLoveHeart };
}
