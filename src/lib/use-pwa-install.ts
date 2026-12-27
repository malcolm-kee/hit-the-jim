import { useCallback, useEffect, useState } from 'react';

import {
  getNativeInstallCapability,
  isInstalledInSession,
  isPwaInstallDismissed,
  markPwaInstallDismissed,
  type MobileInstallPlatform,
  readCurrentInstallEnvironment,
  subscribePwaInstallEvents,
  triggerNativeInstallPrompt,
} from '#/lib/pwa-install.ts';

export interface UsePwaInstallResult {
  readonly visible: boolean;
  readonly platform: MobileInstallPlatform | null;
  readonly canPromptNatively: boolean;
  readonly prompting: boolean;
  readonly promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  readonly dismiss: () => void;
}

export function usePwaInstall(): UsePwaInstallResult {
  const [mounted, setMounted] = useState(false);
  const [platform, setPlatform] = useState<MobileInstallPlatform | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [canPromptNatively, setCanPromptNatively] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [prompting, setPrompting] = useState(false);

  useEffect(() => {
    let currentPlatform: MobileInstallPlatform | null = null;

    const syncEventState = () => {
      setCanPromptNatively(getNativeInstallCapability(currentPlatform) !== 'none');
      setInstalled(isInstalledInSession());
    };

    const env = readCurrentInstallEnvironment();
    currentPlatform = env.eligible ? env.platform : null;
    setPlatform(currentPlatform);
    setDismissed(isPwaInstallDismissed());
    syncEventState();
    setMounted(true);

    const unsubscribe = subscribePwaInstallEvents(syncEventState);

    let media: MediaQueryList | null = null;
    const onDisplayModeChange = () => {
      const next = readCurrentInstallEnvironment();
      currentPlatform = next.eligible ? next.platform : null;
      setPlatform(currentPlatform);
      setCanPromptNatively(getNativeInstallCapability(currentPlatform) !== 'none');
    };
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      media = window.matchMedia('(display-mode: standalone)');
      media.addEventListener('change', onDisplayModeChange);
    }

    return () => {
      unsubscribe();
      media?.removeEventListener('change', onDisplayModeChange);
    };
  }, []);

  const dismiss = useCallback(() => {
    markPwaInstallDismissed();
    setDismissed(true);
  }, []);

  const promptInstall = useCallback(async () => {
    setPrompting(true);
    try {
      return await triggerNativeInstallPrompt();
    } finally {
      setPrompting(false);
    }
  }, []);

  const visible = mounted && platform !== null && !dismissed && !installed;

  return {
    visible,
    platform,
    canPromptNatively,
    prompting,
    promptInstall,
    dismiss,
  };
}
