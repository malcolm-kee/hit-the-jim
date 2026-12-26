import { JIM_SPRITES, resolveExerciseJimPose, type JimExerciseRef } from '#/domain/jim-sprites.ts';
import { cn } from '#/lib/utils.ts';

export interface JimExerciseAvatarProps {
  exercise?: JimExerciseRef | null;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Framed pixel-art thumbnail showing Jim performing a specific Exercise
 * (or the generic workout fallback for unmapped Exercises).
 */
export function JimExerciseAvatar({ exercise, size = 'md', className }: JimExerciseAvatarProps) {
  const pose = resolveExerciseJimPose(exercise);
  const spec = JIM_SPRITES[pose];

  return (
    <span
      aria-hidden="true"
      data-jim-pose={pose}
      className={cn(
        'inline-flex shrink-0 items-end justify-center overflow-hidden bg-[var(--pj-teal-soft)] select-none',
        size === 'sm'
          ? 'size-9 rounded-lg border-[1.5px] border-[var(--pj-ink)] px-0.5 pt-0.5 pb-0'
          : 'size-15 rounded-xl border-2 border-[var(--pj-ink)] px-0.5 pt-0.5 pb-0 shadow-[0_2px_0_var(--pj-ink)]',
        className,
      )}
    >
      <img
        src={spec.frames[0]}
        alt=""
        width={spec.frameWidth}
        height={spec.frameHeight}
        loading="lazy"
        decoding="async"
        className="jim-avatar-img max-h-full max-w-full object-contain"
      />
    </span>
  );
}
