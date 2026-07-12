import { TanStackDevtools } from '@tanstack/react-devtools';
import type { QueryClient } from '@tanstack/react-query';
import { HeadContent, Scripts, createRootRouteWithContext, Link } from '@tanstack/react-router';
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools';
import { useEffect } from 'react';

import TanStackQueryDevtools from '../integrations/tanstack-query/devtools';

import appCss from '../styles.css?url';

interface MyRouterContext {
  queryClient: QueryClient;
}

const APP_NAME = 'Hit the Jim';
const APP_DESCRIPTION =
  'Local-first strength-training tracker. Log your sets, even with no signal.';

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      {
        title: APP_NAME,
      },
      {
        name: 'description',
        content: APP_DESCRIPTION,
      },
      // PWA: status-bar / install chrome colors.
      {
        name: 'theme-color',
        content: '#173a40',
      },
      {
        name: 'mobile-web-app-capable',
        content: 'yes',
      },
      {
        name: 'apple-mobile-web-app-status-bar-style',
        content: 'default',
      },
      {
        name: 'apple-mobile-web-app-title',
        content: APP_NAME,
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      // PWA install + icons. The manifest is a hand-authored static file in
      // public/; the service worker is built post-build by scripts/build-sw.mjs
      // (see docs/adr/0002).
      {
        rel: 'manifest',
        href: '/manifest.webmanifest',
      },
      {
        rel: 'icon',
        href: '/favicon.svg',
        type: 'image/svg+xml',
      },
      {
        rel: 'icon',
        href: '/favicon.ico',
        sizes: '48x48',
      },
      {
        rel: 'apple-touch-icon',
        href: '/apple-touch-icon.png',
      },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: function NotFound() {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="flex flex-col items-center gap-5">
          <h1 className="text-2xl font-medium">Not found</h1>
          <Link to="/" className="text-primary underline-offset-4 hover:underline">
            Home
          </Link>
        </div>
      </div>
    );
  },
});

// Registers the Workbox service worker (built by scripts/build-sw.mjs) on the
// client only. The SW uses skipWaiting + clientsClaim, so a freshly-installed
// update takes control immediately; we reload once when control passes to it so
// a stale shell never lingers. We register only on load and never poll, so an
// update lands on the next launch, never mid-workout. The first-ever install is
// skipped (no prior controller) to avoid a spurious reload on first visit.
function PwaRegister() {
  useEffect(() => {
    if (import.meta.env.DEV) return; // SW is a production-build artifact
    if (!('serviceWorker' in navigator)) return;

    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    const onControllerChange = () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    navigator.serviceWorker.register('/sw.js').catch(() => {});

    return () =>
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, []);
  return null;
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <PwaRegister />
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
            TanStackQueryDevtools,
          ]}
        />
        <Scripts />
      </body>
    </html>
  );
}
