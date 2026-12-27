import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { PwaInstallCardView } from '#/components/pwa-install-card.tsx';
import type { MobileInstallPlatform } from '#/lib/pwa-install.ts';

function StoryCardWrapper({
  platform,
  canPromptNatively,
  initialModalOpen = false,
}: {
  platform: MobileInstallPlatform;
  canPromptNatively: boolean;
  initialModalOpen?: boolean;
}) {
  const [modalOpen, setModalOpen] = useState(initialModalOpen);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return (
      <div className="mx-auto max-w-[375px] rounded-2xl border border-border/80 bg-background px-5 py-6 text-center">
        <button
          type="button"
          onClick={() => setDismissed(false)}
          className="text-xs font-bold text-primary underline underline-offset-4"
        >
          Card dismissed — tap to bring Jim back
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-[375px] flex-col gap-4 overflow-x-clip rounded-2xl border border-border/80 bg-background px-5 py-6">
      <PwaInstallCardView
        platform={platform}
        canPromptNatively={canPromptNatively}
        modalOpen={modalOpen}
        onModalOpenChange={setModalOpen}
        onPrimaryAction={() => setModalOpen(true)}
        onDismiss={() => setDismissed(true)}
      />
      <div className="flex items-center justify-center gap-3 pt-2 text-xs text-muted-foreground/75">
        <span>Export data</span>
        <span>·</span>
        <span>Import data</span>
      </div>
    </div>
  );
}

const meta: Meta = {
  title: 'Jim/PWA Install Card',
};

export default meta;

export const IosSafariCard: StoryObj = {
  render: () => <StoryCardWrapper platform="ios-safari" canPromptNatively={false} />,
};

export const AndroidNativeCard: StoryObj = {
  render: () => <StoryCardWrapper platform="android-chromium" canPromptNatively />,
};

export const IosSafariModalOpen: StoryObj = {
  render: () => (
    <StoryCardWrapper platform="ios-safari" canPromptNatively={false} initialModalOpen />
  ),
};

export const InAppBrowserModalOpen: StoryObj = {
  render: () => (
    <StoryCardWrapper platform="in-app-ios" canPromptNatively={false} initialModalOpen />
  ),
};
