import type { Exercise } from './types.ts';

// The full built-in catalog (slice 08): ~60 curated **loaded** movements shipped
// as static app data. Built-in Exercises are read-only, ship with the app, and
// have stable well-known `builtin:` ids (identical on every device, so they
// never sync or conflict). Ids, once shipped, are never regenerated or renamed —
// they key past Blocks. Loaded movements only — bodyweight is out of scope, so
// the only "weighted-…" entries are ones you load externally; equipment is folded
// into the name (e.g. "Barbell Row" vs "Dumbbell Row"), not a separate field.
//
// Every built-in carries a `category` (one of the fixed CATEGORIES) — the picker
// browses the catalog by category (slice 08). `category` stays optional on the
// Exercise *type* so a Custom Exercise needs only a name (CONTEXT.md); a test
// enforces that the built-ins all populate it.
//
// Grouped by category here purely for readability; the picker sorts by name, so
// array order carries no meaning. Curated form-guide References ship on the big
// barbell lifts (slice 07) — read-only, merged under the user's own at display.
export const BUILTIN_EXERCISES: readonly Exercise[] = [
  // ── Chest ──────────────────────────────────────────────────────────────────
  {
    id: 'builtin:barbell-bench-press',
    name: 'Barbell Bench Press',
    category: 'chest',
    references: [
      { url: 'https://stronglifts.com/bench-press/', label: 'StrongLifts: Bench Press form guide' },
    ],
  },
  { id: 'builtin:dumbbell-bench-press', name: 'Dumbbell Bench Press', category: 'chest' },
  {
    id: 'builtin:barbell-incline-bench-press',
    name: 'Barbell Incline Bench Press',
    category: 'chest',
  },
  {
    id: 'builtin:dumbbell-incline-bench-press',
    name: 'Dumbbell Incline Bench Press',
    category: 'chest',
  },
  {
    id: 'builtin:barbell-decline-bench-press',
    name: 'Barbell Decline Bench Press',
    category: 'chest',
  },
  { id: 'builtin:dumbbell-fly', name: 'Dumbbell Fly', category: 'chest' },
  { id: 'builtin:cable-fly', name: 'Cable Fly', category: 'chest' },
  { id: 'builtin:machine-chest-press', name: 'Machine Chest Press', category: 'chest' },
  { id: 'builtin:machine-pec-deck', name: 'Machine Pec Deck', category: 'chest' },
  { id: 'builtin:weighted-dip', name: 'Weighted Dip', category: 'chest' },

  // ── Back ───────────────────────────────────────────────────────────────────
  {
    id: 'builtin:barbell-deadlift',
    name: 'Barbell Deadlift',
    category: 'back',
    references: [
      { url: 'https://stronglifts.com/deadlift/', label: 'StrongLifts: Deadlift form guide' },
    ],
  },
  {
    id: 'builtin:barbell-row',
    name: 'Barbell Row',
    category: 'back',
    references: [
      { url: 'https://stronglifts.com/barbell-row/', label: 'StrongLifts: Barbell Row form guide' },
    ],
  },
  { id: 'builtin:dumbbell-row', name: 'Dumbbell Row', category: 'back' },
  { id: 'builtin:cable-lat-pulldown', name: 'Cable Lat Pulldown', category: 'back' },
  { id: 'builtin:cable-seated-row', name: 'Cable Seated Row', category: 'back' },
  { id: 'builtin:t-bar-row', name: 'T-Bar Row', category: 'back' },
  { id: 'builtin:pendlay-row', name: 'Pendlay Row', category: 'back' },
  { id: 'builtin:machine-seated-row', name: 'Machine Seated Row', category: 'back' },
  { id: 'builtin:weighted-pull-up', name: 'Weighted Pull-Up', category: 'back' },
  { id: 'builtin:barbell-shrug', name: 'Barbell Shrug', category: 'back' },

  // ── Legs ───────────────────────────────────────────────────────────────────
  {
    id: 'builtin:barbell-back-squat',
    name: 'Barbell Back Squat',
    category: 'legs',
    references: [{ url: 'https://stronglifts.com/squat/', label: 'StrongLifts: Squat form guide' }],
  },
  { id: 'builtin:machine-leg-press', name: 'Machine Leg Press', category: 'legs' },
  { id: 'builtin:barbell-front-squat', name: 'Barbell Front Squat', category: 'legs' },
  { id: 'builtin:barbell-romanian-deadlift', name: 'Barbell Romanian Deadlift', category: 'legs' },
  { id: 'builtin:machine-hack-squat', name: 'Machine Hack Squat', category: 'legs' },
  { id: 'builtin:machine-leg-extension', name: 'Machine Leg Extension', category: 'legs' },
  { id: 'builtin:machine-leg-curl', name: 'Machine Leg Curl', category: 'legs' },
  { id: 'builtin:dumbbell-lunge', name: 'Dumbbell Lunge', category: 'legs' },
  {
    id: 'builtin:dumbbell-bulgarian-split-squat',
    name: 'Dumbbell Bulgarian Split Squat',
    category: 'legs',
  },
  { id: 'builtin:barbell-hip-thrust', name: 'Barbell Hip Thrust', category: 'legs' },
  {
    id: 'builtin:machine-standing-calf-raise',
    name: 'Machine Standing Calf Raise',
    category: 'legs',
  },

  // ── Shoulders ────────────────────────────────────────────────────────────────
  {
    id: 'builtin:barbell-overhead-press',
    name: 'Barbell Overhead Press',
    category: 'shoulders',
    references: [
      {
        url: 'https://stronglifts.com/overhead-press/',
        label: 'StrongLifts: Overhead Press form guide',
      },
    ],
  },
  { id: 'builtin:dumbbell-shoulder-press', name: 'Dumbbell Shoulder Press', category: 'shoulders' },
  { id: 'builtin:dumbbell-lateral-raise', name: 'Dumbbell Lateral Raise', category: 'shoulders' },
  { id: 'builtin:dumbbell-front-raise', name: 'Dumbbell Front Raise', category: 'shoulders' },
  { id: 'builtin:cable-lateral-raise', name: 'Cable Lateral Raise', category: 'shoulders' },
  { id: 'builtin:dumbbell-rear-delt-fly', name: 'Dumbbell Rear Delt Fly', category: 'shoulders' },
  { id: 'builtin:machine-shoulder-press', name: 'Machine Shoulder Press', category: 'shoulders' },
  { id: 'builtin:barbell-upright-row', name: 'Barbell Upright Row', category: 'shoulders' },
  { id: 'builtin:cable-face-pull', name: 'Cable Face Pull', category: 'shoulders' },
  { id: 'builtin:dumbbell-arnold-press', name: 'Dumbbell Arnold Press', category: 'shoulders' },

  // ── Arms ───────────────────────────────────────────────────────────────────
  { id: 'builtin:barbell-biceps-curl', name: 'Barbell Biceps Curl', category: 'arms' },
  { id: 'builtin:cable-tricep-pushdown', name: 'Cable Tricep Pushdown', category: 'arms' },
  { id: 'builtin:dumbbell-biceps-curl', name: 'Dumbbell Biceps Curl', category: 'arms' },
  { id: 'builtin:dumbbell-hammer-curl', name: 'Dumbbell Hammer Curl', category: 'arms' },
  { id: 'builtin:ez-bar-curl', name: 'EZ-Bar Curl', category: 'arms' },
  { id: 'builtin:cable-biceps-curl', name: 'Cable Biceps Curl', category: 'arms' },
  { id: 'builtin:machine-preacher-curl', name: 'Machine Preacher Curl', category: 'arms' },
  { id: 'builtin:barbell-skull-crusher', name: 'Barbell Skull Crusher', category: 'arms' },
  {
    id: 'builtin:dumbbell-overhead-triceps-extension',
    name: 'Dumbbell Overhead Triceps Extension',
    category: 'arms',
  },
  {
    id: 'builtin:barbell-close-grip-bench-press',
    name: 'Barbell Close-Grip Bench Press',
    category: 'arms',
  },

  // ── Core ───────────────────────────────────────────────────────────────────
  { id: 'builtin:cable-crunch', name: 'Cable Crunch', category: 'core' },
  { id: 'builtin:machine-ab-crunch', name: 'Machine Ab Crunch', category: 'core' },
  { id: 'builtin:weighted-decline-sit-up', name: 'Weighted Decline Sit-Up', category: 'core' },
  { id: 'builtin:cable-woodchopper', name: 'Cable Woodchopper', category: 'core' },
  { id: 'builtin:dumbbell-side-bend', name: 'Dumbbell Side Bend', category: 'core' },
  { id: 'builtin:weighted-russian-twist', name: 'Weighted Russian Twist', category: 'core' },
  { id: 'builtin:cable-pallof-press', name: 'Cable Pallof Press', category: 'core' },
  {
    id: 'builtin:weighted-hanging-knee-raise',
    name: 'Weighted Hanging Knee Raise',
    category: 'core',
  },
];

const byId = new Map<string, Exercise>(BUILTIN_EXERCISES.map((e) => [e.id, e]));

/** Resolve an Exercise by id from the built-in catalog (undefined if unknown). */
export function getExercise(id: string): Exercise | undefined {
  return byId.get(id);
}
