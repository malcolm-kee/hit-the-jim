import type { Preview } from '@storybook/react-vite';
import { useEffect } from 'react';

import '../src/styles.css';

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Color theme for previewing Jim states',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'light',
  },
  parameters: {
    layout: 'fullscreen',
    viewport: {
      options: {
        narrowPhone: {
          name: 'Narrow phone (320px)',
          styles: { width: '320px', height: '568px' },
        },
        mobile: {
          name: 'Phone (375px)',
          styles: { width: '375px', height: '812px' },
        },
        mobileLarge: {
          name: 'Phone Large (414px)',
          styles: { width: '414px', height: '896px' },
        },
      },
    },
  },
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme === 'dark' ? 'dark' : 'light';

      useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
        return () => {
          document.documentElement.classList.remove('dark');
        };
      }, [theme]);

      return (
        <div className="min-h-dvh bg-background text-foreground antialiased">
          <Story />
        </div>
      );
    },
  ],
};

export default preview;
