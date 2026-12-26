import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ActivityBar } from './training-activity.tsx';

describe('ActivityBar', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders a stack of past-week cat food can sprites for completed workouts', () => {
    const { container } = render(
      <ActivityBar
        week={{
          weekStart: '2026-12-14',
          weekEnd: '2026-12-20',
          workoutCount: 3,
          isCurrent: false,
        }}
      />,
    );

    expect(screen.getByRole('img', { name: /3 workouts/i })).toBeTruthy();
    const cans = container.querySelectorAll('img');
    expect(cans).toHaveLength(3);
    for (const can of cans) {
      expect(can.getAttribute('src')).toBe('/jim/cat-food-can.webp');
      expect(can.className).toContain('jim-avatar-img');
    }
  });

  it('renders the highlighted current-week cat food can sprite when isCurrent is true', () => {
    const { container } = render(
      <ActivityBar
        week={{
          weekStart: '2026-12-21',
          weekEnd: '2026-12-27',
          workoutCount: 2,
          isCurrent: true,
        }}
      />,
    );

    const cans = container.querySelectorAll('img');
    expect(cans).toHaveLength(2);
    for (const can of cans) {
      expect(can.getAttribute('src')).toBe('/jim/cat-food-can-current.webp');
    }
  });

  it('renders no can images for an empty week and caps visible cans at 7', () => {
    const empty = render(
      <ActivityBar
        week={{
          weekStart: '2026-11-30',
          weekEnd: '2026-12-06',
          workoutCount: 0,
          isCurrent: false,
        }}
      />,
    );
    expect(empty.container.querySelectorAll('img')).toHaveLength(0);

    cleanup();

    const busy = render(
      <ActivityBar
        week={{
          weekStart: '2026-12-07',
          weekEnd: '2026-12-13',
          workoutCount: 9,
          isCurrent: false,
        }}
      />,
    );
    expect(busy.container.querySelectorAll('img')).toHaveLength(7);
    expect(screen.getByRole('img', { name: /9 workouts/i })).toBeTruthy();
  });
});
