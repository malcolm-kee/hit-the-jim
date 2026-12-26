import type { ComponentPropsWithoutRef } from 'react';

import type { Category } from '#/domain/types.ts';

export interface CategoryIconProps extends ComponentPropsWithoutRef<'svg'> {
  /** Exercise category; omits/undefined renders the uncategorized Yarn Ball icon. */
  category?: Category;
}

/**
 * Custom Jim-themed cat icons for Exercise categories (plus a Yarn Ball fallback
 * when an exercise has no category). Authored on a 24×24 stroke grid to match
 * Lucide's stroke weight and inherit `currentColor`.
 *
 * - `chest`: Tuxedo chest bib
 * - `back`: Halloween arch
 * - `legs`: Cat butt (`*`)
 * - `shoulders`: Buff cat
 * - `arms`: The swat / bap
 * - `core`: Cinnamon roll
 * - uncategorized: Yarn ball
 */
export function CategoryIcon({ category, ...props }: CategoryIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-category-icon={category ?? 'uncategorized'}
      {...props}
    >
      {renderCategoryGlyph(category)}
    </svg>
  );
}

function renderCategoryGlyph(category?: Category) {
  switch (category) {
    case 'chest':
      // Tuxedo chest bib: compact cat silhouette with V-shaped chest fur marking.
      return (
        <>
          <path d="M8 9.5L8.5 4.5l2.5 2h2l2.5-2 .5 5" />
          <path d="M8 9.5C6.2 11.2 5.5 14 5.5 19.5h13c0-5.5-.7-8.3-2.5-10" />
          <path d="M9 11.5l3 5.5 3-5.5" />
        </>
      );
    case 'back':
      // Halloween arch: startled cat arching its spine high with upright tail.
      return (
        <>
          <path d="M4 14.5v-4l2 1.5 2-1.5.5 2C10 5.5 15.5 5.5 17 13.5V20" />
          <path d="M4 14.5c.8 1 2 1.5 3 1.5v4" />
          <path d="M7 16q5-4.5 10 0" />
          <path d="M17 13.5c2-1 3.2-4 2.2-6.8-.4-1.1-1.5-1.4-2.2-.7" />
        </>
      );
    case 'legs':
      // Cat butt: rear-view haunches, upright tail, and cheeky `*`.
      return (
        <>
          <path d="M12 9.5V5.5c0-1.5 1-2.5 2.5-2.5" />
          <path d="M4.5 20c0-6.8 2.8-10.5 7.5-10.5S19.5 13.2 19.5 20" />
          <path d="M12 13.4v5.2M9.75 14.7l4.5 2.6M14.25 14.7l-4.5 2.6" />
        </>
      );
    case 'shoulders':
      // Buff cat: tiny cat head perched on comically broad boulder shoulders.
      return (
        <>
          <path d="M9.5 9.5L9.8 5l2.2 1.8L14.2 5l.3 4.5" />
          <path d="M9.5 9.5C5.5 9.5 3.5 11.5 3.5 15c0 2.5 1.5 4.5 4 4.5h9c2.5 0 4-2 4-4.5 0-3.5-2-5.5-6-5.5" />
          <path d="M7.5 14.5v5M16.5 14.5v5" />
        </>
      );
    case 'arms':
      // The swat / bap: raised cat paw mid-slap with motion lines.
      return (
        <>
          <path d="M5 19.5c0-6.5 3-11.5 8.5-11.5 2.5 0 4 1.3 4 3.2 0 1.8-1.5 3-3.5 2.8l-1.5-.2c-1.2 1.2-1.8 3.2-1.8 5.7" />
          <path d="M19.5 6.5l1.8-1.5M20.2 11H22M19.5 15l1.8 1.2" />
        </>
      );
    case 'core':
      // Cinnamon roll: cat curled tightly into a round sleeping spiral.
      return (
        <>
          <path d="M6.5 8.5L7 4.5l3 2.3a6.5 6.5 0 0 1 4 0l3-2.3.5 4a7.5 7.5 0 1 1-11 0Z" />
          <path d="M16 14.5c-.8 2.5-4.8 3.2-6.2 1-1-1.7.4-4 2.4-3.7 1.3.2 1.8 1.5 1 2.4" />
        </>
      );
    default:
      // Yarn ball: playful uncategorized fallback.
      return (
        <>
          <circle cx="11.5" cy="11.5" r="7" />
          <path d="M6.5 7.5c3.5 1.5 6.5 4.5 8 8.5M8.5 17.8c1-4 3.5-7 7.5-9" />
          <path d="M16.5 16.5c1.5 1.8 3 1.5 4 2.5" />
        </>
      );
  }
}
