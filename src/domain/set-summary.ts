import { m } from '#/paraglide/messages.js';

import type { Unit, WorkoutSet } from './types.ts';

type SummarySet = Pick<WorkoutSet, 'weight' | 'reps'>;

/**
 * Compact display for a collapsed Block's logged Sets. Consecutive same-weight
 * runs are summarized together while preserving the order the user logged.
 */
export function formatSetSummary(sets: readonly SummarySet[], unit: Unit): string {
  if (sets.length === 0) return m.workoutNoSetsLogged();

  const groups: SummarySet[][] = [];
  for (const set of sets) {
    const current = groups.at(-1);
    if (current && current[0]!.weight === set.weight) current.push(set);
    else groups.push([set]);
  }

  return groups.map((group) => formatWeightGroup(group, unit)).join(', ');
}

function formatWeightGroup(group: readonly SummarySet[], unit: Unit): string {
  const weight = group[0]!.weight;
  const sameReps = group.every((set) => set.reps === group[0]!.reps);
  if (sameReps) {
    const base = `${weight} ${unit} x ${group[0]!.reps}`;
    return group.length === 1 ? base : `${base} x ${group.length}`;
  }
  return `${weight} ${unit} x (${group.map((set) => set.reps).join(', ')})`;
}
