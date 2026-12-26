import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CategoryIcon } from '#/components/category-icons.tsx';
import { CATEGORIES } from '#/domain/types.ts';

describe('CategoryIcon', () => {
  it.each(CATEGORIES)('renders a distinct SVG glyph for category "%s"', (category) => {
    const { container } = render(<CategoryIcon category={category} className="size-4" />);
    const svg = container.querySelector('svg');

    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('data-category-icon')).toBe(category);
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.querySelectorAll('path, circle').length).toBeGreaterThan(0);
  });

  it('renders the yarn ball fallback when category is undefined', () => {
    const { container } = render(<CategoryIcon className="size-4" />);
    const svg = container.querySelector('svg');

    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('data-category-icon')).toBe('uncategorized');
    expect(svg?.querySelector('circle')).not.toBeNull();
  });
});
