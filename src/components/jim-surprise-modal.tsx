import { X } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useCallback, useEffect, useRef, useState } from 'react';

import { PixelClawScratchesSvg, PlushMouseImg } from '#/components/jim-surprise-art.tsx';
import { Button } from '#/components/ui/button.tsx';
import { JIM_SPRITES, type JimPose } from '#/domain/jim-sprites.ts';
import {
  getJimSurpriseReaction,
  type JimSurprise,
  type JimSurpriseReactionKind,
} from '#/domain/jim-surprises.ts';
import { usePrefersReducedMotion } from '#/lib/use-prefers-reduced-motion.ts';
import { cn } from '#/lib/utils.ts';
import { m } from '#/paraglide/messages.js';

export interface JimSurpriseModalProps {
  surprise: JimSurprise | null;
  /**
   * Fired at most once when the user taps the primary surprise button (never on
   * Close, Escape, or backdrop dismissal). Runs immediately so the day-long
   * aftermath is recorded even if the user skips mid-reaction.
   */
  onAccept?: (surprise: JimSurprise) => void;
  /**
   * Fired at most once when the modal finishes and should return Home:
   * immediately on dismissal or mid-reaction skip, or automatically once the
   * primary button's reaction completes.
   */
  onClose: () => void;
}

const BLEP_TUCK_HOLD_MS = 340;

interface ReactionPresentation {
  /** Alternate pixel-exact frame shown during the reaction (pre-mounted for zero flicker). */
  readonly swapPose?: JimPose;
  /** When true, briefly shows `swapPose` then pops back to frame 0 (`blep → tucked → blep`). */
  readonly popBack?: boolean;
  /** CSS class applied to the sprite wrapper during the reaction (or on pop-back when `popBack` is set). */
  readonly spriteClass?: string;
  /** Multiplier applied to multi-frame loop speed during the reaction. */
  readonly fpsBoost?: number;
  /** Shakes the stage container when motion is enabled. */
  readonly stageShake?: boolean;
}

const REACTION_PRESENTATION: Readonly<Record<JimSurpriseReactionKind, ReactionPresentation>> = {
  'tail-flick': { spriteClass: 'jim-react-tail-flick' },
  'paw-swipe': { stageShake: true },
  'tongue-boop': {
    swapPose: 'surprise-blep-tuck',
    popBack: true,
    spriteClass: 'jim-react-blep-pop-back',
  },
  'bean-slap': { spriteClass: 'jim-react-bean-pop' },
  'loaf-tuck': { spriteClass: 'jim-react-loaf-tuck' },
  'box-sink': { swapPose: 'surprise-box-sink', spriteClass: 'jim-react-box-settle' },
  'gift-drop': { swapPose: 'surprise-gift-drop', spriteClass: 'jim-react-gift-hop' },
  'biscuit-pop': { spriteClass: 'jim-react-biscuit-knead', fpsBoost: 2.5 },
  'floor-melt': { spriteClass: 'jim-react-floor-melt' },
};

export function JimSurpriseModal({ surprise, onAccept, onClose }: JimSurpriseModalProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [frameIndex, setFrameIndex] = useState(0);
  const [activeReaction, setActiveReaction] = useState<JimSurpriseReactionKind | null>(null);
  const [swapHoldActive, setSwapHoldActive] = useState(false);

  const reactionTimerRef = useRef<number | null>(null);
  const popBackTimerRef = useRef<number | null>(null);
  const hasAcceptedRef = useRef(false);
  const hasClosedRef = useRef(false);
  const onAcceptRef = useRef(onAccept);
  const onCloseRef = useRef(onClose);
  onAcceptRef.current = onAccept;
  onCloseRef.current = onClose;

  const clearTimers = useCallback(() => {
    if (reactionTimerRef.current !== null) {
      window.clearTimeout(reactionTimerRef.current);
      reactionTimerRef.current = null;
    }
    if (popBackTimerRef.current !== null) {
      window.clearTimeout(popBackTimerRef.current);
      popBackTimerRef.current = null;
    }
  }, []);

  const closeOnce = useCallback(() => {
    if (hasClosedRef.current) return;
    hasClosedRef.current = true;
    clearTimers();
    onCloseRef.current();
  }, [clearTimers]);

  // Reset per-open state whenever a new surprise is shown or cleared.
  useEffect(() => {
    clearTimers();
    hasAcceptedRef.current = false;
    hasClosedRef.current = false;
    setActiveReaction(null);
    setSwapHoldActive(false);
    return clearTimers;
  }, [surprise?.id, clearTimers]);

  const spec = surprise ? JIM_SPRITES[surprise.id] : null;
  const reactionSpec = surprise ? getJimSurpriseReaction(surprise.id) : null;
  const presentation = reactionSpec ? REACTION_PRESENTATION[reactionSpec.kind] : null;
  const activePresentation = activeReaction ? REACTION_PRESENTATION[activeReaction] : null;

  const shouldLoopFrames = Boolean(
    spec && !reducedMotion && spec.frames.length > 1 && spec.fps > 0,
  );

  useEffect(() => {
    setFrameIndex(0);
    if (!shouldLoopFrames || !spec) return;

    const effectiveFps = spec.fps * (activePresentation?.fpsBoost ?? 1);
    const intervalMs = Math.round(1000 / effectiveFps);
    const id = window.setInterval(() => {
      setFrameIndex((current) => (current + 1) % spec.frames.length);
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [shouldLoopFrames, spec, activePresentation?.fpsBoost]);

  if (!surprise || !spec || !reactionSpec || !presentation) return null;

  const activeFrame = shouldLoopFrames ? frameIndex % spec.frames.length : 0;
  const isReacting = activeReaction !== null;

  function handlePrimaryAction() {
    if (!surprise || !reactionSpec || !presentation) return;
    if (hasAcceptedRef.current || hasClosedRef.current) return;
    hasAcceptedRef.current = true;

    onAcceptRef.current?.(surprise);

    const duration = reducedMotion ? reactionSpec.reducedMotionDurationMs : reactionSpec.durationMs;
    if (duration <= 0) {
      closeOnce();
      return;
    }

    setActiveReaction(reactionSpec.kind);
    if (presentation.swapPose) {
      setSwapHoldActive(true);
      if (presentation.popBack && !reducedMotion) {
        popBackTimerRef.current = window.setTimeout(() => {
          popBackTimerRef.current = null;
          setSwapHoldActive(false);
        }, BLEP_TUCK_HOLD_MS);
      }
    }

    reactionTimerRef.current = window.setTimeout(() => {
      reactionTimerRef.current = null;
      closeOnce();
    }, duration);
  }

  const swapFrameSrc = presentation.swapPose ? JIM_SPRITES[presentation.swapPose].frames[0] : null;
  const showSwapFrame = Boolean(swapFrameSrc && isReacting && swapHoldActive);
  const spriteReactionClass =
    activePresentation && (!activePresentation.popBack || !swapHoldActive)
      ? activePresentation.spriteClass
      : undefined;

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) closeOnce();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          data-slot="jim-surprise-overlay"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
        />
        <DialogPrimitive.Content
          data-slot="jim-surprise-modal"
          data-jim-surprise={surprise.id}
          data-jim-reaction={activeReaction ?? undefined}
          className={cn(
            'pj-card fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2.5rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-4 overflow-hidden p-6 text-center shadow-[0_5px_0_var(--pj-ink)] duration-200 focus-visible:outline-none',
            'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          )}
        >
          <DialogPrimitive.Close
            aria-label={m.surpriseModalCloseAria()}
            className="absolute top-3 right-3 z-20 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>

          <span className="font-pixel rounded-full border-2 border-[var(--pj-ink)] bg-[var(--pj-teal-soft)] px-3 py-1 text-[9px] tracking-wide text-[var(--pj-teal)] uppercase shadow-[0_2px_0_var(--pj-ink)]">
            {m.surpriseModalBadge()}
          </span>

          <div
            data-jim-frame={activeFrame}
            data-jim-swap-frame={showSwapFrame ? 'true' : undefined}
            className={cn(
              'relative flex min-h-44 w-full items-center justify-center overflow-hidden rounded-xl border-2 border-[var(--pj-ink)]/15 bg-[var(--pj-cream)] px-4 py-5',
              activePresentation?.stageShake && !reducedMotion && 'jim-react-stage-shake',
            )}
          >
            <div
              style={{ width: `${spec.displayWidth}px` }}
              className={cn('relative max-w-full [view-transition-name:jim]', spriteReactionClass)}
            >
              {spec.frames.map((src, index) => {
                const visible = !showSwapFrame && index === activeFrame;
                return (
                  <img
                    key={src}
                    src={src}
                    alt={visible ? spec.alt : ''}
                    aria-hidden={visible ? undefined : true}
                    width={spec.frameWidth}
                    height={spec.frameHeight}
                    decoding="async"
                    className={cn(
                      'jim-avatar-img h-auto w-full select-none',
                      visible ? 'block' : 'hidden',
                    )}
                  />
                );
              })}

              {swapFrameSrc && (
                <img
                  src={swapFrameSrc}
                  alt={showSwapFrame ? spec.alt : ''}
                  aria-hidden={showSwapFrame ? undefined : true}
                  width={spec.frameWidth}
                  height={spec.frameHeight}
                  decoding="async"
                  className={cn(
                    'jim-avatar-img h-auto w-full select-none',
                    showSwapFrame ? 'block' : 'hidden',
                  )}
                />
              )}
            </div>

            {activeReaction === 'paw-swipe' && (
              <div
                aria-hidden="true"
                data-reaction-effect="paw-swipe"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <PixelClawScratchesSvg className="jim-react-scratches-in h-20 w-24" />
              </div>
            )}

            {activeReaction === 'gift-drop' && (
              <div
                aria-hidden="true"
                data-reaction-effect="gift-drop"
                className="pointer-events-none absolute bottom-4 left-7"
              >
                <PlushMouseImg className="jim-react-mouse-drop w-[44px]" />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5 px-1">
            <DialogPrimitive.Title className="font-pixel text-[14px] leading-snug text-foreground">
              {surprise.title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-sm leading-relaxed font-medium text-muted-foreground">
              {surprise.message}
            </DialogPrimitive.Description>
          </div>

          <Button
            type="button"
            size="lg"
            disabled={isReacting}
            onClick={handlePrimaryAction}
            className="pj-btn-coral mt-1 w-full text-sm font-extrabold"
          >
            {surprise.buttonLabel}
          </Button>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
