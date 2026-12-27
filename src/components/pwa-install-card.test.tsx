import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PwaInstallCard } from '#/components/pwa-install-card.tsx';
import {
  type BeforeInstallPromptEvent,
  type NavigatorWithInstall,
  PWA_INSTALL_DISMISSED_STORAGE_KEY,
  resetPwaInstallEventStateForTests,
} from '#/lib/pwa-install.ts';
import { baseLocale, setLocale } from '#/paraglide/runtime.js';

const IOS_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME_UA =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const DESKTOP_MAC_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const INSTAGRAM_IOS_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 350.0.0';

const originalUserAgentDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'userAgent');
const originalMatchMedia = window.matchMedia;

function setUserAgent(ua: string) {
  Object.defineProperty(window.navigator, 'userAgent', {
    configurable: true,
    value: ua,
  });
}

function setStandaloneMatch(standalone: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: standalone && query.includes('standalone'),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

function setNavigatorInstall(fn: NavigatorWithInstall['install']) {
  Object.defineProperty(window.navigator, 'install', {
    configurable: true,
    writable: true,
    value: fn,
  });
}

function createBeforeInstallPromptEvent(outcome: 'accepted' | 'dismissed' = 'accepted') {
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

describe('PwaInstallCard', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetPwaInstallEventStateForTests();
    Reflect.deleteProperty(window.navigator, 'install');
    Reflect.deleteProperty(window.navigator, 'standalone');
    setStandaloneMatch(false);
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    resetPwaInstallEventStateForTests();
    Reflect.deleteProperty(window.navigator, 'install');
    Reflect.deleteProperty(window.navigator, 'standalone');
    window.matchMedia = originalMatchMedia;
    if (originalUserAgentDescriptor) {
      Object.defineProperty(window.navigator, 'userAgent', originalUserAgentDescriptor);
    }
    setLocale(baseLocale, { reload: false });
  });

  it('does not render on desktop browsers', () => {
    setUserAgent(DESKTOP_MAC_UA);
    render(<PwaInstallCard />);
    expect(screen.queryByText('Psst… take Jim to the gym?')).toBeNull();
  });

  it('does not render when already running in standalone mode', () => {
    setUserAgent(IOS_SAFARI_UA);
    setStandaloneMatch(true);
    render(<PwaInstallCard />);
    expect(screen.queryByText('Psst… take Jim to the gym?')).toBeNull();
  });

  it('shows the Peeking Jim card on iOS Safari and opens Safari instructions in a modal', async () => {
    setUserAgent(IOS_SAFARI_UA);
    render(<PwaInstallCard />);

    expect(await screen.findByText('Psst… take Jim to the gym?')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'See how' }));

    expect(await screen.findByText('Add Hit the Jim to your Home Screen')).toBeTruthy();
    expect(screen.getByText('Tap the Share button at the bottom of Safari.')).toBeTruthy();
    expect(screen.getByText('Scroll down and tap “Add to Home Screen”.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    await waitFor(() => {
      expect(screen.queryByText('Add Hit the Jim to your Home Screen')).toBeNull();
    });
  });

  it('shows in-app browser instructions when opened inside Instagram on iOS', async () => {
    setUserAgent(INSTAGRAM_IOS_UA);
    render(<PwaInstallCard />);

    fireEvent.click(await screen.findByRole('button', { name: 'See how' }));

    expect(
      await screen.findByText(
        'You’re inside an in-app browser — tap the menu (⋯) and choose “Open in Safari”.',
      ),
    ).toBeTruthy();
  });

  it('dismisses the card and persists dismissal in localStorage', async () => {
    setUserAgent(IOS_SAFARI_UA);
    render(<PwaInstallCard />);

    const dismissButton = await screen.findByRole('button', { name: 'Dismiss install tip' });
    fireEvent.click(dismissButton);

    expect(screen.queryByText('Psst… take Jim to the gym?')).toBeNull();
    expect(window.localStorage.getItem(PWA_INSTALL_DISMISSED_STORAGE_KEY)).toBe('1');
  });

  it('shows the iOS Safari modal instead of calling navigator.install() when emulating iPhone in desktop Chrome', async () => {
    setUserAgent(IOS_SAFARI_UA);
    const installMock = vi.fn().mockResolvedValue({});
    setNavigatorInstall(installMock);

    render(<PwaInstallCard />);

    fireEvent.click(await screen.findByRole('button', { name: 'See how' }));

    expect(await screen.findByText('Tap the Share button at the bottom of Safari.')).toBeTruthy();
    expect(installMock).not.toHaveBeenCalled();
  });

  it('uses navigator.install() natively on Android when supported and hides card on accept', async () => {
    setUserAgent(ANDROID_CHROME_UA);
    const installMock = vi.fn().mockResolvedValue({});
    setNavigatorInstall(installMock);

    render(<PwaInstallCard />);

    const installButton = await screen.findByRole('button', { name: 'Add to Home Screen' });
    fireEvent.click(installButton);

    await waitFor(() => {
      expect(installMock).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Psst… take Jim to the gym?')).toBeNull();
    });
  });

  it('falls back to beforeinstallprompt on Android when navigator.install() is absent', async () => {
    setUserAgent(ANDROID_CHROME_UA);
    render(<PwaInstallCard />);

    await screen.findByText('Psst… take Jim to the gym?');

    const promptEvent = createBeforeInstallPromptEvent('accepted');
    window.dispatchEvent(promptEvent);

    const installButton = await screen.findByRole('button', { name: 'Add to Home Screen' });
    fireEvent.click(installButton);

    await waitFor(() => {
      expect(promptEvent.promptMock).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Psst… take Jim to the gym?')).toBeNull();
    });
  });

  it('falls back to the manual Android instructions modal when native install is unavailable', async () => {
    setUserAgent(ANDROID_CHROME_UA);
    render(<PwaInstallCard />);

    fireEvent.click(await screen.findByRole('button', { name: 'See how' }));

    expect(await screen.findByText('Tap the browser menu (⋮) in the top right.')).toBeTruthy();
  });

  it('localizes copy in Chinese', async () => {
    setLocale('zh', { reload: false });
    setUserAgent(IOS_SAFARI_UA);
    render(<PwaInstallCard />);

    expect(await screen.findByText('嘘…把 Jim 装进口袋？')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '看看怎么加' }));
    expect(await screen.findByText('轻点 Safari 底部的“分享”按钮。')).toBeTruthy();
  });
});
