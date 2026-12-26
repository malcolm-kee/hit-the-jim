import { X } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useEffect, useState } from 'react';

import { Button } from '#/components/ui/button.tsx';
import { JIM_SPRITES } from '#/domain/jim-sprites.ts';
import type { JimSurprise } from '#/domain/jim-surprises.ts';
import { cn } from '#/lib/utils.ts';

export interface JimSurpriseModalProps {
  surprise: JimSurprise | null;
  onDismiss: () => void;
}

export function JimSurpriseModal({ surprise, onDismiss }: JimSurpriseModalProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [frameIndex, setFrameIndex] = useState(0);

  const spec = surprise ? JIM_SPRITES[surprise.id] : null;
  const shouldLoopFrames = Boolean(
    spec && !reducedMotion && spec.frames.length > 1 && spec.fps > 0,
  );

  useEffect(() => {
    setFrameIndex(0);
    if (!shouldLoopFrames || !spec) return;

    const intervalMs = Math.round(1000 / spec.fps);
    const id = window.setInterval(() => {
      setFrameIndex((current) => (current + 1) % spec.frames.length);
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [shouldLoopFrames, spec]);

  if (!surprise || !spec) return null;

  const activeFrame = shouldLoopFrames ? frameIndex % spec.frames.length : 0;

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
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
          className={cn(
            'pj-card fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2.5rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-4 p-6 text-center shadow-[0_5px_0_var(--pj-ink)] duration-200 focus-visible:outline-none',
            'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          )}
        >
          <DialogPrimitive.Close
            aria-label="Close surprise"
            className="absolute top-3 right-3 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>

          <span className="font-pixel rounded-full border-2 border-[var(--pj-ink)] bg-[var(--pj-teal-soft)] px-3 py-1 text-[9px] tracking-wide text-[var(--pj-teal)] uppercase shadow-[0_2px_0_var(--pj-ink)]">
            Workout done!
          </span>

          <div
            data-jim-frame={activeFrame}
            className="flex min-h-44 w-full items-center justify-center rounded-xl border-2 border-[var(--pj-ink)]/15 bg-[var(--pj-cream)] px-4 py-5"
          >
            <div style={{ width: `${spec.displayWidth}px` }} className="max-w-full">
              {spec.frames.map((src, index) => (
                <img
                  key={src}
                  src={src}
                  alt={index === activeFrame ? spec.alt : ''}
                  aria-hidden={index === activeFrame ? undefined : true}
                  width={spec.frameWidth}
                  height={spec.frameHeight}
                  decoding="async"
                  className={cn(
                    'jim-avatar-img h-auto w-full select-none',
                    index === activeFrame ? 'block' : 'hidden',
                  )}
                />
              ))}
            </div>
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
            onClick={onDismiss}
            className="pj-btn-coral mt-1 w-full text-sm font-extrabold"
          >
            {surprise.buttonLabel}
          </Button>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(media.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return reduced;
}
