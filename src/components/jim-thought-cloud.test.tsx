import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { JimThoughtCloud } from './jim-thought-cloud.tsx';

describe('JimThoughtCloud', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders plain muted text for default baseline copy', () => {
    const { container } = render(
      <JimThoughtCloud subtitle={{ context: 'default', text: 'Ready when you are.' }} />,
    );

    expect(screen.getByText('Ready when you are.')).toBeTruthy();
    expect(container.querySelector('[data-jim-thought]')).toBeNull();
  });

  it('renders a thought cloud with decorative trailing bubbles for contextual Jim thoughts', () => {
    const { container } = render(
      <JimThoughtCloud
        subtitle={{ context: 'post-leg-day', text: 'Good luck with the stairs.' }}
      />,
    );

    const cloud = container.querySelector('[data-jim-thought="post-leg-day"]');
    expect(cloud).toBeTruthy();
    expect(cloud?.textContent).toBe('Good luck with the stairs.');
    expect(cloud?.querySelectorAll('[data-thought-dot]')).toHaveLength(2);
    expect(cloud?.querySelector('[aria-hidden="true"]')).toBeTruthy();
  });
});
