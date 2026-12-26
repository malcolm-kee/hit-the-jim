import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { createJimLoveHeart, JimLoveHearts } from './jim-love-hearts.tsx';

describe('createJimLoveHeart', () => {
  it('always produces an up-and-left trajectory within 270°..360° compass range', () => {
    let prev: number | null = null;
    for (let i = 0; i < 40; i++) {
      const heart = createJimLoveHeart(i + 1, prev);
      expect(heart.angleDeg).toBeGreaterThanOrEqual(270);
      expect(heart.angleDeg).toBeLessThanOrEqual(360);
      expect(heart.dx).toBeLessThan(0);
      expect(heart.dy).toBeLessThan(0);
      expect(heart.swayPx).toBeGreaterThan(0);
      expect([1, -1]).toContain(heart.swayDir);
      expect(heart.durationMs).toBeGreaterThan(0);
      prev = heart.angleDeg;
    }
  });

  it('avoids repeating the exact same angular wedge on consecutive taps', () => {
    const first = createJimLoveHeart(1, null, () => 0);
    const second = createJimLoveHeart(2, first.angleDeg, () => 0);
    expect(second.angleDeg).not.toBe(first.angleDeg);
  });
});

describe('JimLoveHearts', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders nothing when there are no active hearts', () => {
    const { container } = render(<JimLoveHearts hearts={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders an inline pixel-art SVG heart with nested travel and wave wrappers', () => {
    const heart = createJimLoveHeart(7, null, () => 0.5);

    const { container } = render(<JimLoveHearts hearts={[heart]} />);

    const travel = container.querySelector('[data-jim-love-heart="7"]') as HTMLElement | null;
    expect(travel?.className).toContain('jim-love-travel');
    expect(travel?.style.getPropertyValue('--love-dx')).toBe(`${heart.dx}px`);
    expect(travel?.style.getPropertyValue('--love-dy')).toBe(`${heart.dy}px`);

    const wave = travel?.querySelector('.jim-love-wave') as HTMLElement | null;
    expect(wave).toBeTruthy();
    expect(wave?.style.getPropertyValue('--love-sway')).toBe(`${heart.swayPx}px`);

    const svg = wave?.querySelector('svg');
    expect(svg?.getAttribute('shape-rendering')).toBe('crispEdges');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 9 8');
  });
});
