import type { Unit } from './types.ts';

/**
 * The single client-side resolver for the default Unit of a *new* Workout.
 * Currently a constant; future logic (e.g. country-code) drops in here only.
 * The resolved unit is stamped on the Workout — never a global mutable unit
 * that reinterprets stored numbers.
 */
export function resolveDefaultUnit(): Unit {
  return 'kg';
}
