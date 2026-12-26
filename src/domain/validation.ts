import { z } from 'zod';

import { m } from '#/paraglide/messages.js';

import { CATEGORIES } from './types.ts';

// The contract for a logged Set: weight is a required positive number (the
// externally loaded weight; 0/bodyweight is invalid) and reps is a required
// positive integer. Enforced both at the UI boundary and inside the repository.
export const setInputSchema = z.object({
  weight: z.number().positive({ error: () => m.validationWeightPositive() }),
  reps: z
    .number()
    .int({ error: () => m.validationRepsInteger() })
    .positive({ error: () => m.validationRepsPositive() }),
});

export type SetInput = z.infer<typeof setInputSchema>;

// The contract for a new Custom Exercise: a required name (trimmed, non-empty)
// and an optional Category from the fixed set. Case-insensitive
// uniqueness against the live catalog is enforced in the repository, not here.
// Validated at the UI boundary and re-checked inside the repository.
export const customExerciseInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => m.validationNameRequired() }),
  category: z.enum(CATEGORIES).optional(),
});

export type CustomExerciseInput = z.infer<typeof customExerciseInputSchema>;

// The contract for a how-to Reference link: a required http(s) URL and an
// optional display label. The scheme is restricted to http/https so a stored
// href is safe to open externally / render as an anchor (no javascript:/data:).
// Validated at the UI boundary and re-checked inside the repository.
export const referenceInputSchema = z.object({
  url: z
    .string()
    .trim()
    .refine(
      (value) => {
        let parsed: URL;
        try {
          parsed = new URL(value);
        } catch {
          return false;
        }
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      },
      { error: () => m.validationUrlInvalid() },
    ),
  // Empty/whitespace label collapses to undefined (the bare url is shown instead).
  label: z
    .string()
    .trim()
    .transform((value) => value || undefined)
    .optional(),
});

export type ReferenceInput = z.infer<typeof referenceInputSchema>;
