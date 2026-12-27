import {
  Check,
  Download,
  EllipsisVertical,
  ExternalLink,
  Share,
  Smartphone,
  SquarePlus,
  X,
} from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { type ComponentType, type CSSProperties, useState } from 'react';

import { Button } from '#/components/ui/button.tsx';
import { JIM_SPRITES } from '#/domain/jim-sprites.ts';
import type { MobileInstallPlatform } from '#/lib/pwa-install.ts';
import { usePwaInstall } from '#/lib/use-pwa-install.ts';
import { cn } from '#/lib/utils.ts';
import { m } from '#/paraglide/messages.js';

interface InstallInstructionStep {
  readonly icon: ComponentType<{ className?: string }>;
  readonly text: string;
}

function getManualInstallSteps(platform: MobileInstallPlatform): readonly InstallInstructionStep[] {
  switch (platform) {
    case 'ios-safari':
      return [
        { icon: Share, text: m.pwaInstallIosSafariStep1() },
        { icon: SquarePlus, text: m.pwaInstallIosSafariStep2() },
        { icon: Check, text: m.pwaInstallIosSafariStep3() },
      ];
    case 'ios-chrome':
      return [
        { icon: Share, text: m.pwaInstallIosChromeStep1() },
        { icon: SquarePlus, text: m.pwaInstallIosChromeStep2() },
        { icon: Check, text: m.pwaInstallIosChromeStep3() },
      ];
    case 'ios-other':
      return [
        { icon: Share, text: m.pwaInstallIosOtherStep1() },
        { icon: SquarePlus, text: m.pwaInstallIosOtherStep2() },
        { icon: Check, text: m.pwaInstallIosOtherStep3() },
      ];
    case 'android-firefox':
      return [
        { icon: EllipsisVertical, text: m.pwaInstallAndroidFirefoxStep1() },
        { icon: Smartphone, text: m.pwaInstallAndroidFirefoxStep2() },
        { icon: Check, text: m.pwaInstallAndroidFirefoxStep3() },
      ];
    case 'in-app-ios':
      return [
        { icon: ExternalLink, text: m.pwaInstallInAppIosStep1() },
        { icon: Share, text: m.pwaInstallInAppIosStep2() },
        { icon: SquarePlus, text: m.pwaInstallInAppIosStep3() },
      ];
    case 'in-app-android':
      return [
        { icon: ExternalLink, text: m.pwaInstallInAppAndroidStep1() },
        { icon: EllipsisVertical, text: m.pwaInstallInAppAndroidStep2() },
        { icon: Download, text: m.pwaInstallInAppAndroidStep3() },
      ];
    case 'android-chromium':
    default:
      return [
        { icon: EllipsisVertical, text: m.pwaInstallAndroidStep1() },
        { icon: Download, text: m.pwaInstallAndroidStep2() },
        { icon: Check, text: m.pwaInstallAndroidStep3() },
      ];
  }
}

export interface PwaInstallCardViewProps {
  readonly platform: MobileInstallPlatform;
  readonly canPromptNatively: boolean;
  readonly prompting?: boolean;
  readonly modalOpen: boolean;
  readonly onModalOpenChange: (open: boolean) => void;
  readonly onPrimaryAction: () => void;
  readonly onDismiss: () => void;
  readonly className?: string;
}

/**
 * Pure presentational view of the Peeking Jim mobile install card and its
 * platform-specific manual instructions modal.
 */
export function PwaInstallCardView({
  platform,
  canPromptNatively,
  prompting = false,
  modalOpen,
  onModalOpenChange,
  onPrimaryAction,
  onDismiss,
  className,
}: PwaInstallCardViewProps) {
  const peekSpec = JIM_SPRITES.peek;
  const actionLabel = canPromptNatively
    ? m.pwaInstallCardActionNative()
    : m.pwaInstallCardActionGuide();
  const steps = getManualInstallSteps(platform);

  return (
    <>
      <aside
        data-slot="pwa-install-card"
        data-platform={platform}
        className={cn(
          'pj-card-soft relative min-h-[126px] bg-[var(--pj-teal-soft)]/85 py-3.5 pr-[78px] pl-4 dark:bg-[var(--pj-teal-soft)]',
          className,
        )}
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label={m.pwaInstallCardDismissAria()}
          className="absolute top-1.5 right-1.5 z-20 inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <X className="size-3.5" />
        </button>

        {/* Peeking Jim: stays clipped at the right card border during the 1s delay,
            slides in right-to-left with an anticlockwise head tilt, settles upright,
            then releases the clip so his paws grip around the right border. */}
        <div className="jim-edge-peek-clip pointer-events-none absolute inset-0 z-10">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            disabled={prompting}
            onClick={onPrimaryAction}
            style={{ width: `${peekSpec.displayWidth}px` }}
            className="pointer-events-auto absolute -right-[6px] bottom-1 cursor-pointer appearance-none border-0 bg-transparent p-0 select-none transition-transform hover:-translate-x-0.5 active:translate-x-0.5"
          >
            <img
              src={peekSpec.frames[0]}
              alt=""
              width={peekSpec.frameWidth}
              height={peekSpec.frameHeight}
              decoding="async"
              className="jim-perch-img jim-edge-peek block h-auto w-full"
            />
          </button>
        </div>

        <div className="flex flex-col items-start gap-2">
          <div className="flex flex-col gap-1">
            <p className="font-pixel text-[11px] leading-snug text-foreground">
              {m.pwaInstallCardTitle()}
            </p>
            <p className="text-xs leading-relaxed font-medium text-muted-foreground">
              {m.pwaInstallCardBody()}
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={prompting}
            onClick={onPrimaryAction}
            className="pj-btn-tactile mt-0.5 h-8 rounded-lg bg-card px-3 text-xs font-bold text-foreground hover:bg-card/90"
          >
            {canPromptNatively ? (
              <Download className="size-3.5 text-primary" />
            ) : (
              <Smartphone className="size-3.5 text-primary" />
            )}
            {actionLabel}
          </Button>
        </div>
      </aside>

      <DialogPrimitive.Root open={modalOpen} onOpenChange={onModalOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay
            data-slot="pwa-install-overlay"
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
          />
          <DialogPrimitive.Content
            data-slot="pwa-install-modal"
            data-platform={platform}
            className={cn(
              'pj-card fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2.5rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-4 overflow-hidden p-6 shadow-[0_5px_0_var(--pj-ink)] duration-200 focus-visible:outline-none',
              'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
            )}
          >
            <DialogPrimitive.Close
              aria-label={m.pwaInstallModalCloseAria()}
              className="absolute top-3 right-3 z-20 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-4" />
            </DialogPrimitive.Close>

            <span className="font-pixel rounded-full border-2 border-[var(--pj-ink)] bg-[var(--pj-teal-soft)] px-3 py-1 text-[9px] tracking-wide text-[var(--pj-teal)] uppercase shadow-[0_2px_0_var(--pj-ink)]">
              {m.pwaInstallModalBadge()}
            </span>

            {/* Visual stage: Home Screen app icon preview + Peeking Jim on the right rim */}
            <div className="relative flex w-full items-center justify-center rounded-xl border-2 border-[var(--pj-ink)]/15 bg-[var(--pj-cream)] px-4 py-4">
              <div className="flex flex-col items-center gap-1.5 pr-6">
                <img
                  src="/pwa-192x192.png"
                  alt=""
                  aria-hidden="true"
                  width={56}
                  height={56}
                  decoding="async"
                  className="size-14 rounded-2xl border-2 border-[var(--pj-ink)] shadow-[0_2.5px_0_var(--pj-ink)]"
                />
                <span className="text-[11px] font-bold text-foreground">{m.appName()}</span>
              </div>

              <div
                aria-hidden="true"
                style={{ '--jim-peek-delay': '0.2s' } as CSSProperties}
                className="jim-edge-peek-clip pointer-events-none absolute inset-0 select-none"
              >
                <div style={{ width: '64px' }} className="absolute -right-[5px] bottom-1">
                  <img
                    src={peekSpec.frames[0]}
                    alt=""
                    width={peekSpec.frameWidth}
                    height={peekSpec.frameHeight}
                    decoding="async"
                    className="jim-perch-img jim-edge-peek block h-auto w-full"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 text-center">
              <DialogPrimitive.Title className="font-pixel text-[13px] leading-snug text-foreground">
                {m.pwaInstallModalTitle()}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-xs leading-relaxed font-medium text-muted-foreground">
                {m.pwaInstallModalSubtitle()}
              </DialogPrimitive.Description>
            </div>

            <ol className="flex w-full flex-col gap-2.5 text-left">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.text}
                    className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/40 px-3 py-2.5"
                  >
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-lg border border-[var(--pj-ink)]/20 bg-card text-primary">
                      <Icon className="size-3.5" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-0.5 text-xs leading-relaxed font-medium text-foreground">
                      <span className="sr-only">{index + 1}. </span>
                      <span>{step.text}</span>
                    </div>
                  </li>
                );
              })}
            </ol>

            <Button
              type="button"
              size="lg"
              onClick={() => onModalOpenChange(false)}
              className="pj-btn-coral mt-0.5 w-full text-sm font-extrabold"
            >
              {m.pwaInstallModalDoneButton()}
            </Button>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}

export function PwaInstallCard() {
  const { visible, platform, canPromptNatively, prompting, promptInstall, dismiss } =
    usePwaInstall();
  const [modalOpen, setModalOpen] = useState(false);

  if (!visible || !platform) return null;

  async function handlePrimaryAction() {
    if (canPromptNatively) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setModalOpen(true);
      }
      return;
    }
    setModalOpen(true);
  }

  return (
    <PwaInstallCardView
      platform={platform}
      canPromptNatively={canPromptNatively}
      prompting={prompting}
      modalOpen={modalOpen}
      onModalOpenChange={setModalOpen}
      onPrimaryAction={handlePrimaryAction}
      onDismiss={dismiss}
    />
  );
}
