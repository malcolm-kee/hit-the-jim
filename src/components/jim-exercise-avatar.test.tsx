import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { JimExerciseAvatar } from './jim-exercise-avatar.tsx';

describe('JimExerciseAvatar', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the custom Jim sprite for mapped built-in and custom exercises', () => {
    const { container, rerender } = render(
      <JimExerciseAvatar
        exercise={{ id: 'builtin:dumbbell-lateral-raise', name: 'Dumbbell Lateral Raise' }}
      />,
    );

    expect(container.querySelector('[data-jim-pose]')?.getAttribute('data-jim-pose')).toBe(
      'dumbbell-lateral-raise',
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      '/jim/dumbbell-lateral-raise.webp',
    );

    rerender(
      <JimExerciseAvatar
        exercise={{ id: 'custom-uuid', name: 'Laying Tricep Extension' }}
        size="sm"
      />,
    );
    expect(container.querySelector('[data-jim-pose]')?.getAttribute('data-jim-pose')).toBe(
      'lying-tricep-extension',
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      '/jim/lying-tricep-extension.webp',
    );
  });

  it('falls back to the generic workout sprite for unmapped exercises', () => {
    const { container } = render(
      <JimExerciseAvatar exercise={{ id: 'builtin:cable-fly', name: 'Cable Fly' }} />,
    );

    expect(container.querySelector('[data-jim-pose]')?.getAttribute('data-jim-pose')).toBe('squat');
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/jim/squat.webp');
  });
});
