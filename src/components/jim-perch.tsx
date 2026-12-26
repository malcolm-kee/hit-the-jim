import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';

import { isWorkoutJimPose, JIM_SPRITES, type JimPose } from '#/domain/jim-sprites.ts';
import { cn } from '#/lib/utils.ts';

export interface JimPerchProps {
  pose: JimPose;
  /** Enables multi-frame sprite playback (e.g. flop/doze) or squat bounce while active. */
  animate?: boolean;
  /** Horizontal side of the host element's top border to perch on. */
  align?: 'left' | 'right';
  /** Optional width override in CSS pixels (defaults to the manifest's `displayWidth`). */
  width?: number;
  /** Optional micro pixel badge shown next to Jim (e.g. `SET 3!`). */
  badge?: string | null;
  /** Displays stepped pixel `z Z` above Jim while sleeping. */
  showZzz?: boolean;
  /** Optional click handler to make Jim interactive (e.g. tap-to-pet easter egg). */
  onClick?: () => void;
  /** Accessible label used when `onClick` makes Jim an interactive button. */
  ariaLabel?: string;
  /** Optional counter that replays one-shot CSS reactions (e.g. pat bounce) on repeated taps. */
  reactionKey?: number;
  /** Optional non-interactive visual overlay anchored to Jim's sprite box (e.g. floating hearts). */
  overlay?: ReactNode;
  className?: string;
}

/**
 * Perches Jim directly onto the top border of a `position: relative` host surface
 * (button, card, or sticky RestTimer bar).
 *
 * Vertical placement is derived purely from each sprite's `surfaceY` metadata
 * (`transform: translateY(calc(-100% * var(--jim-surface-y)))`), so no caller
 * ever hardcodes negative pixel offsets.
 */
export function JimPerch({
  pose,
  animate = false,
  align = 'right',
  width,
  badge,
  showZzz = false,
  onClick,
  ariaLabel,
  reactionKey,
  overlay,
  className,
}: JimPerchProps) {
  const spec = JIM_SPRITES[pose];
  const reducedMotion = usePrefersReducedMotion();
  const shouldLoopFrames = animate && !reducedMotion && spec.frames.length > 1 && spec.fps > 0;
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(() => {
    setFrameIndex(0);
    if (!shouldLoopFrames) return;

    const intervalMs = Math.round(1000 / spec.fps);
    const id = window.setInterval(() => {
      setFrameIndex((current) => (current + 1) % spec.frames.length);
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [shouldLoopFrames, spec.fps, spec.frames.length, pose]);

  const activeFrame = shouldLoopFrames ? frameIndex % spec.frames.length : 0;
  const renderedWidth = width ?? spec.displayWidth;
  const playWorkoutBounce = isWorkoutJimPose(pose) && animate && !reducedMotion;
  const playPatBounce = pose === 'stretch-pat' && animate && !reducedMotion;

  const style = {
    width: `${renderedWidth}px`,
    '--jim-surface-y': spec.surfaceY,
  } as CSSProperties;

  const content = (
    <>
      {spec.frames.map((src, index) => (
        <img
          key={playPatBounce && reactionKey !== undefined ? `${src}-${reactionKey}` : src}
          src={src}
          alt=""
          width={spec.frameWidth}
          height={spec.frameHeight}
          decoding="async"
          className={cn(
            'jim-perch-img block h-auto w-full',
            index === activeFrame ? 'block' : 'hidden',
            playWorkoutBounce && 'jim-squat-rep',
            playPatBounce && 'jim-pat-bounce',
          )}
        />
      ))}

      {badge && (
        <span className="font-pixel absolute -top-2 -right-12 rounded-md border-[1.5px] border-[var(--pj-ink)] bg-[#fffdf7] px-1.5 py-1 text-[8px] leading-none whitespace-nowrap text-[#156850] shadow-[0_1.5px_0_var(--pj-ink)]">
          {badge}
        </span>
      )}

      {showZzz && (
        <span
          className={cn(
            'font-pixel absolute -top-2 -right-6 text-[9px] leading-none whitespace-nowrap text-amber-900 dark:text-amber-200',
            animate && !reducedMotion && 'jim-zzz-step',
          )}
          style={{ textShadow: '1.5px 1.5px 0 var(--background)' }}
        >
          z Z
        </span>
      )}

      {overlay}
    </>
  );

  const sharedClassName = cn(
    'jim-perch absolute top-0 z-20 select-none',
    align === 'left' ? 'left-4' : 'right-4',
    onClick
      ? 'pointer-events-auto cursor-pointer appearance-none rounded-md border-0 bg-transparent p-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
      : 'pointer-events-none',
    className,
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel ?? spec.alt}
        data-jim-pose={pose}
        data-jim-frame={activeFrame}
        data-jim-surface-y={spec.surfaceY}
        style={style}
        className={sharedClassName}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      aria-hidden="true"
      data-jim-pose={pose}
      data-jim-frame={activeFrame}
      data-jim-surface-y={spec.surfaceY}
      style={style}
      className={sharedClassName}
    >
      {content}
    </div>
  );
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return reduced;
}
