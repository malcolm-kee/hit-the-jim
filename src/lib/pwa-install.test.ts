import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type BeforeInstallPromptEvent,
  clearPwaInstallDismissed,
  getDeferredInstallPrompt,
  getNativeInstallCapability,
  isInstalledInSession,
  isPwaInstallDismissed,
  markPwaInstallDismissed,
  type NavigatorWithInstall,
  PWA_INSTALL_DISMISSED_STORAGE_KEY,
  resetPwaInstallEventStateForTests,
  resolveMobileInstallEnvironment,
  subscribePwaInstallEvents,
  triggerNativeInstallPrompt,
} from '#/lib/pwa-install.ts';

function createMockBeforeInstallPromptEvent(
  outcome: 'accepted' | 'dismissed' = 'accepted',
): BeforeInstallPromptEvent & { promptMock: ReturnType<typeof vi.fn> } {
  const event = new Event('beforeinstallprompt', {
    cancelable: true,
  }) as BeforeInstallPromptEvent & {
    promptMock: ReturnType<typeof vi.fn>;
  };
  const promptMock = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(event, 'prompt', { value: promptMock });
  Object.defineProperty(event, 'promptMock', { value: promptMock });
  Object.defineProperty(event, 'userChoice', {
    value: Promise.resolve({ outcome, platform: 'web' }),
  });
  return event;
}

function setNavigatorInstall(fn: NavigatorWithInstall['install']) {
  Object.defineProperty(window.navigator, 'install', {
    configurable: true,
    writable: true,
    value: fn,
  });
}

function clearNavigatorInstall() {
  Reflect.deleteProperty(window.navigator, 'install');
}

describe('resolveMobileInstallEnvironment', () => {
  it('hides install prompt when already running in standalone mode', () => {
    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        isStandalone: true,
      }),
    ).toEqual({ eligible: false, reason: 'standalone' });
  });

  it('hides install prompt on desktop browsers', () => {
    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        maxTouchPoints: 0,
        isStandalone: false,
      }),
    ).toEqual({ eligible: false, reason: 'desktop' });

    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
        maxTouchPoints: 0,
        isStandalone: false,
      }),
    ).toEqual({ eligible: false, reason: 'desktop' });
  });

  it('detects iOS Safari and iPadOS desktop-class Safari', () => {
    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
        isStandalone: false,
      }),
    ).toEqual({ eligible: true, platform: 'ios-safari' });

    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
        maxTouchPoints: 5,
        isStandalone: false,
      }),
    ).toEqual({ eligible: true, platform: 'ios-safari' });
  });

  it('detects iOS Chrome and other third-party iOS browsers', () => {
    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
        isStandalone: false,
      }),
    ).toEqual({ eligible: true, platform: 'ios-chrome' });

    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/132.0 Mobile/15E148 Safari/605.1.15',
        isStandalone: false,
      }),
    ).toEqual({ eligible: true, platform: 'ios-other' });
  });

  it('detects Android Chrome and Android Firefox', () => {
    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
        isStandalone: false,
      }),
    ).toEqual({ eligible: true, platform: 'android-chromium' });

    expect(
      resolveMobileInstallEnvironment({
        userAgent: 'Mozilla/5.0 (Android 15; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
        isStandalone: false,
      }),
    ).toEqual({ eligible: true, platform: 'android-firefox' });
  });

  it('detects iOS and Android in-app browsers', () => {
    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 350.0.0',
        isStandalone: false,
      }),
    ).toEqual({ eligible: true, platform: 'in-app-ios' });

    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.50',
        isStandalone: false,
      }),
    ).toEqual({ eligible: true, platform: 'in-app-android' });

    expect(
      resolveMobileInstallEnvironment({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36',
        isStandalone: false,
      }),
    ).toEqual({ eligible: true, platform: 'in-app-android' });
  });
});

describe('pwa-install dismissal storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('persists and clears dismissal state', () => {
    expect(isPwaInstallDismissed()).toBe(false);

    markPwaInstallDismissed();
    expect(window.localStorage.getItem(PWA_INSTALL_DISMISSED_STORAGE_KEY)).toBe('1');
    expect(isPwaInstallDismissed()).toBe(true);

    clearPwaInstallDismissed();
    expect(isPwaInstallDismissed()).toBe(false);
  });
});

describe('native install prompt (navigator.install + beforeinstallprompt fallback)', () => {
  beforeEach(() => {
    resetPwaInstallEventStateForTests();
    clearNavigatorInstall();
  });

  afterEach(() => {
    resetPwaInstallEventStateForTests();
    clearNavigatorInstall();
  });

  it('prefers navigator.install() when supported and marks installed on success', async () => {
    const installMock = vi.fn().mockResolvedValue({});
    setNavigatorInstall(installMock);

    expect(getNativeInstallCapability()).toBe('web-install');

    const outcome = await triggerNativeInstallPrompt();
    expect(outcome).toBe('accepted');
    expect(installMock).toHaveBeenCalledTimes(1);
    expect(isInstalledInSession()).toBe(true);
  });

  it('treats AbortError from navigator.install() as user dismissal without falling back', async () => {
    const abortError = new DOMException('User cancelled', 'AbortError');
    const installMock = vi.fn().mockRejectedValue(abortError);
    setNavigatorInstall(installMock);

    const unsubscribe = subscribePwaInstallEvents(() => {});
    const event = createMockBeforeInstallPromptEvent('accepted');
    window.dispatchEvent(event);

    const outcome = await triggerNativeInstallPrompt();
    expect(outcome).toBe('dismissed');
    expect(event.promptMock).not.toHaveBeenCalled();
    expect(isInstalledInSession()).toBe(false);

    unsubscribe();
  });

  it('falls back to beforeinstallprompt when navigator.install() is unavailable', async () => {
    const onChange = vi.fn();
    const unsubscribe = subscribePwaInstallEvents(onChange);

    const event = createMockBeforeInstallPromptEvent('accepted');
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(getDeferredInstallPrompt()).toBe(event);
    expect(getNativeInstallCapability()).toBe('beforeinstallprompt');
    expect(onChange).toHaveBeenCalledTimes(1);

    const outcome = await triggerNativeInstallPrompt();
    expect(outcome).toBe('accepted');
    expect(event.promptMock).toHaveBeenCalledTimes(1);
    expect(getDeferredInstallPrompt()).toBeNull();
    expect(isInstalledInSession()).toBe(true);

    unsubscribe();
  });

  it('clears deferred prompt when appinstalled fires', () => {
    const unsubscribe = subscribePwaInstallEvents(() => {});

    const event = createMockBeforeInstallPromptEvent('dismissed');
    window.dispatchEvent(event);
    expect(getDeferredInstallPrompt()).toBe(event);

    window.dispatchEvent(new Event('appinstalled'));
    expect(getDeferredInstallPrompt()).toBeNull();
    expect(isInstalledInSession()).toBe(true);

    unsubscribe();
  });
});
