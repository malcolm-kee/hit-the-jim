import { useEffect } from 'react';

export function isWakeLockSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof navigator.wakeLock?.request === 'function'
  );
}

/**
 * Holds a Screen Wake Lock while `active` is true so the phone doesn't auto-lock
 * mid-rest. Automatically re-acquires the lock when the page becomes visible
 * again (browsers release wake locks whenever a tab goes into the background)
 * and releases cleanly on pause, toggle off, or unmount.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !isWakeLockSupported()) return;

    let cancelled = false;
    let sentinel: WakeLockSentinel | null = null;

    async function acquire() {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void next.release().catch(() => {});
          return;
        }
        sentinel = next;
        sentinel.addEventListener(
          'release',
          () => {
            if (sentinel === next) sentinel = null;
          },
          { once: true },
        );
      } catch {
        // Wake Lock can be rejected (e.g. low battery mode or permissions policy).
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !sentinel) {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel) {
        const toRelease = sentinel;
        sentinel = null;
        void toRelease.release().catch(() => {});
      }
    };
  }, [active]);
}
