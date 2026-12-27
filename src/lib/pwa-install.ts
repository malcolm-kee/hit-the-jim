export const PWA_INSTALL_DISMISSED_STORAGE_KEY = 'hit-the-jim:pwa-install-dismissed';

export type MobileInstallPlatform =
  | 'ios-safari'
  | 'ios-chrome'
  | 'ios-other'
  | 'android-chromium'
  | 'android-firefox'
  | 'in-app-ios'
  | 'in-app-android';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: readonly string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export interface NavigatorWithInstall extends Navigator {
  install?: (options?: { manifest?: string; manifestId?: string }) => Promise<unknown>;
}

export interface InstallEnvironmentInput {
  readonly userAgent: string;
  readonly maxTouchPoints?: number;
  readonly isStandalone: boolean;
}

export type InstallEnvironment =
  | { readonly eligible: false; readonly reason: 'standalone' | 'desktop' }
  | { readonly eligible: true; readonly platform: MobileInstallPlatform };

export type NativeInstallCapability = 'web-install' | 'beforeinstallprompt' | 'none';

const IN_APP_BROWSER_RE =
  /FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|WeChat|Line\/|Snapchat|TikTok|BytedanceWebview|LinkedInApp|Pinterest|GSA\/|Threads|Reddit/i;

export function detectStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;

  if (typeof window.matchMedia === 'function') {
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches
    ) {
      return true;
    }
  }

  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;

  if (typeof document !== 'undefined' && document.referrer.startsWith('android-app://')) {
    return true;
  }

  return false;
}

/**
 * Classifies whether the current browser is an eligible mobile browser
 * (never desktop, never an already-installed standalone PWA) and identifies
 * the exact mobile platform so manual instructions match the user's UI.
 */
export function resolveMobileInstallEnvironment(
  input: InstallEnvironmentInput,
): InstallEnvironment {
  if (input.isStandalone) {
    return { eligible: false, reason: 'standalone' };
  }

  const ua = input.userAgent;
  const maxTouchPoints = input.maxTouchPoints ?? 0;

  const isIosDevice = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  const isAndroidDevice = /Android/i.test(ua);
  const isOtherMobile = /Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);

  if (!isIosDevice && !isAndroidDevice && !isOtherMobile) {
    return { eligible: false, reason: 'desktop' };
  }

  const isKnownInApp = IN_APP_BROWSER_RE.test(ua);

  if (isIosDevice) {
    const isThirdPartyIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
    const isGenericIosWebView =
      /AppleWebKit/i.test(ua) && !/Safari/i.test(ua) && !isThirdPartyIosBrowser;

    if (isKnownInApp || isGenericIosWebView) {
      return { eligible: true, platform: 'in-app-ios' };
    }
    if (/CriOS/i.test(ua)) {
      return { eligible: true, platform: 'ios-chrome' };
    }
    if (isThirdPartyIosBrowser) {
      return { eligible: true, platform: 'ios-other' };
    }
    return { eligible: true, platform: 'ios-safari' };
  }

  if (isKnownInApp || /;\s*wv\)/i.test(ua)) {
    return { eligible: true, platform: 'in-app-android' };
  }

  if (/Firefox|FxiOS/i.test(ua)) {
    return { eligible: true, platform: 'android-firefox' };
  }

  return { eligible: true, platform: 'android-chromium' };
}

export function readCurrentInstallEnvironment(): InstallEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { eligible: false, reason: 'desktop' };
  }
  return resolveMobileInstallEnvironment({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    isStandalone: detectStandaloneDisplayMode(),
  });
}

export function supportsWebInstallApi(nav?: NavigatorWithInstall): boolean {
  const target =
    nav ?? (typeof navigator !== 'undefined' ? (navigator as NavigatorWithInstall) : undefined);
  return Boolean(target && typeof target.install === 'function');
}

function resolveStorage(explicit?: Storage | null): Storage | null {
  if (explicit !== undefined) return explicit;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isPwaInstallDismissed(storage?: Storage | null): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    return store.getItem(PWA_INSTALL_DISMISSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markPwaInstallDismissed(storage?: Storage | null): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(PWA_INSTALL_DISMISSED_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

export function clearPwaInstallDismissed(storage?: Storage | null): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(PWA_INSTALL_DISMISSED_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

// ---------------------------------------------------------------------------
// Module-level capture of `beforeinstallprompt` and `appinstalled` so route
// transitions never lose a prompt event on browsers without `navigator.install()`.
// ---------------------------------------------------------------------------

type PromptListener = () => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedInSession = false;
let windowListenersAttached = false;
const listeners = new Set<PromptListener>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function handleBeforeInstallPrompt(event: Event) {
  const promptEvent = event as BeforeInstallPromptEvent;
  if (typeof promptEvent.prompt !== 'function') return;
  event.preventDefault();
  deferredPrompt = promptEvent;
  emitChange();
}

function handleAppInstalled() {
  deferredPrompt = null;
  installedInSession = true;
  emitChange();
}

export function ensurePwaInstallEventListeners(): void {
  if (typeof window === 'undefined' || windowListenersAttached) return;
  windowListenersAttached = true;
  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
}

export function subscribePwaInstallEvents(listener: PromptListener): () => void {
  ensurePwaInstallEventListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredPrompt;
}

export function platformSupportsNativeInstall(platform: MobileInstallPlatform | null): boolean {
  return platform === 'android-chromium';
}

export function getNativeInstallCapability(
  platform: MobileInstallPlatform | null = 'android-chromium',
): NativeInstallCapability {
  if (!platformSupportsNativeInstall(platform)) return 'none';
  if (supportsWebInstallApi()) return 'web-install';
  if (deferredPrompt !== null) return 'beforeinstallprompt';
  return 'none';
}

export function isInstalledInSession(): boolean {
  return installedInSession;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

/**
 * Triggers native PWA installation using the progressive enhancement order
 * recommended by MDN:
 *   1. `navigator.install()` (Web Install API)
 *   2. Captured `beforeinstallprompt` event (fallback for older Chromium)
 *
 * Returns `'unavailable'` when neither succeeds so the caller can fall back to
 * the manual instructions modal.
 */
export async function triggerNativeInstallPrompt(): Promise<
  'accepted' | 'dismissed' | 'unavailable'
> {
  if (supportsWebInstallApi()) {
    try {
      await (navigator as NavigatorWithInstall).install!();
      deferredPrompt = null;
      installedInSession = true;
      emitChange();
      return 'accepted';
    } catch (error) {
      if (isAbortError(error)) {
        return 'dismissed';
      }
      // Fall through to `beforeinstallprompt` if `navigator.install()` failed
      // due to an environment/policy/data error.
    }
  }

  const promptEvent = deferredPrompt;
  if (!promptEvent) return 'unavailable';

  deferredPrompt = null;
  emitChange();

  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === 'accepted') {
      installedInSession = true;
      emitChange();
      return 'accepted';
    }
    return 'dismissed';
  } catch {
    return 'unavailable';
  }
}

/** Test-only helper to reset captured browser events between unit tests. */
export function resetPwaInstallEventStateForTests(): void {
  deferredPrompt = null;
  installedInSession = false;
  if (typeof window !== 'undefined' && windowListenersAttached) {
    window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.removeEventListener('appinstalled', handleAppInstalled);
    windowListenersAttached = false;
  }
  listeners.clear();
}
