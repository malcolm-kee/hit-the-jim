# Hit the Jim — Workout Tracking

A local-first strength-training tracker. The core loop is freeform logging of
**Sets** of an **Exercise** (reps × weight) within a dated **Workout**. v1 is scoped
to resistance training only (no cardio, no timed/distance work) and to pure logging
(no plans, no prescribed progression).

## Language

**Exercise**:
A movement _definition_ — `{ id, name, category? }`, e.g. "Barbell Back Squat". Reusable; lives in a catalog. A noun, not a performance. Equipment is folded into the name (e.g. "Barbell Row" vs "Dumbbell Row"), not a separate field.
_Avoid_: Movement, lift (as the definition)

**Category**:
An optional muscle-group grouping on an Exercise (chest / back / legs / shoulders / arms / core), used to browse the full catalog. Optional so creating a Custom Exercise stays one required field (name).
_Avoid_: tags, equipment (equipment lives in the name)

**Set**:
A single performance of an Exercise, measured as exactly `weight × reps` — nothing else. `weight` is a required positive number (the externally loaded weight; `0`/bodyweight is invalid, see Out of scope). The atomic logged unit; everything else aggregates Sets. A set is a set: no warmup flag, no RPE/RIR, no per-set note. Belongs to a Block.
_Avoid_: Rep (a rep is a count inside a Set, not the unit)

**Unit**:
The weight unit (`kg` | `lb`) a Workout was logged in, stored as entered and **stamped on the Workout** (never auto-converted). The _default_ for a new Workout comes from one client-side resolver — currently a constant returning `kg`, structured so future logic (e.g. country-code) lives in that one place. Switching the default only affects new Workouts, never rewrites history.
_Avoid_: a global mutable unit that reinterprets stored numbers; mixing units within one Workout

**Block**:
One Exercise's grouping of ordered Sets within a single Workout — "the squat block of today's session". The intermediate level between Workout and Set. The same Exercise can appear as two separate Blocks in one Workout.
_Avoid_: Entry, Set group, overloading "Exercise" (which is the definition) for the in-workout grouping

**Workout**:
A dated, concrete training session, containing Blocks (Sets grouped by Exercise), plus one optional free-text note for the whole session. The _log_. Logged live: created when you start, autosaved as you train, then finished. **In-progress** = `finishedAt` is null; at most one in-progress Workout exists at a time and the app surfaces it to resume. Finished Workouts stay fully editable and deletable (never locked).
_Avoid_: Session, Routine, using "workout" to mean a plan; "active workout" is just the in-progress Workout, not a separate entity

**Previous performance** ("last time"):
A read-only display, shown while logging a Block, of your most recent Sets for that Exercise ("last time: 100×5, 100×5, 95×5"). It is a filtered _read_ of existing Sets, not a computed metric — so it is in v1. The dividing line for v1: **listing/reading your logged data is in; deriving new numbers from it (trends, PRs, 1RM estimates, volume) is out.**
_Avoid_: treating this as analytics; it computes nothing

**Training activity**:
A basic descriptive view of finished Workouts across fixed calendar weeks, intended to answer “Am I consistently training?” without imposing a target or judgement. It counts finished, non-deleted Workouts by their Workout date; it does not derive performance, progression, volume, or a score.
_Avoid_: streaks, goals, expected Workout frequency, success percentages, motivational judgements

**Exercise progress**:
A descriptive per-Exercise view of logged Sets over time. Each finished Workout contributes at most one point per Unit: the greatest-weight Set across every live Block for that Exercise, with greater reps breaking equal-weight ties. kg and lb histories stay separate and stored values are never converted. This answers “How has this Exercise changed over time?” without judging the change or prescribing what comes next.
_Avoid_: improvement/regression labels, estimated 1RM, volume, targets, automated progression, or Workout scoring

**ExercisePreference**:
A per-user record keyed by `exerciseId` holding the user's personal layer over an Exercise: `{ exerciseId, pinned, references }`. Per-user data that syncs; never touches the (possibly read-only) Exercise definition. Works identically for Built-in and Custom Exercises.
_Avoid_: writing user data onto the Exercise definition

**Pinned** (a field of ExercisePreference):
A per-user flag marking an Exercise for the default picker list. The logging picker shows pinned Exercises by default (short list); the full catalog is reachable via search-all.
_Avoid_: Favorite, hidden (the model is a show-only-pinned whitelist, not a blacklist)

**Reference** (a field of ExercisePreference):
A how-to link the user attaches to an Exercise to remind themselves of correct form — `{ url, label? }`. `references` is an array. Built-in Exercises may also ship curated references in their static definition; what the user sees = shipped + their own overlay references.
_Avoid_: storing instructional text inline; references are links

**Built-in Exercise** vs **Custom Exercise**:
A Built-in Exercise ships with the app, is read-only, and has a stable well-known id (`builtin:…`) — identical on every device, so it never syncs and never conflicts; it may ship curated references. The built-in catalog contains **loaded movements only** (barbell / dumbbell / machine / cable). A Custom Exercise is user-created with a generated unique id (UUID) and is user data that syncs. Either kind is annotated via the user's ExercisePreference. Deleting a Custom Exercise is a **soft delete (archive)**: it tombstones, vanishes from the picker, but past Blocks still resolve its name from the kept row — history is never destroyed. Built-in Exercises are never deleted (read-only); you simply leave them unpinned.

## Relationships

- A **Workout** contains zero or more ordered **Blocks**
- A **Block** references exactly one **Exercise** (Built-in or Custom) and contains zero or more ordered **Sets**
- A **Set** belongs to exactly one **Block**
- An **ExercisePreference** annotates exactly one **Exercise** (Built-in or Custom) with the user's `pinned` flag and `references` (per-user, syncs; not part of the Exercise definition)

## Out of scope (v1)

- **Routine** (a reusable plan/template you follow to produce a Workout) — _deferred_, not in v1. If reintroduced, it must stay a distinct concept from **Workout**; never call the performed log a "routine".
- **Auto-progression** (linear progression, automatic weight increases, deload logic) — _rejected by the owner_, not merely deferred: it does not reflect how people actually train. Targets/prescriptions are not a feature.
- **Supersets** (alternating-exercise grouping across Blocks) — _deferred_. You can still log both exercises as separate Blocks; only the alternating choreography is unrepresented.
- **Bodyweight exercises** — _not handled_. No bodyweight modeling, no stored bodyweight, and the built-in catalog excludes bodyweight movements. `weight` must be a positive loaded value.
- **Advanced analytics & export** (PR tracking, volume calculations, estimated 1RM, global scoring, muscle-group analytics, export to Excel/CSV) — _deferred_, and primarily a desktop concern. Basic descriptive Training activity and per-Exercise best-Set trends are in scope; automated/prescribed progression, targets, streaks, goals, and performance scoring remain out of scope.
- **PWA push notifications & background sync** — _deferred_ (background sync is moot until WebRTC sync exists).

## Example dialogue

> **Dev:** "At the gym I tap 'Start workout' — what exists at that moment?"
> **Owner:** "A **Workout** with `finishedAt` null. No **Blocks** yet."
> **Dev:** "I add Squat. Does that create a **Set**?"
> **Owner:** "No — it creates a **Block** pointing at the Squat **Exercise**. The Block is empty until you log a Set."
> **Dev:** "When I add the first **Set**, where do the numbers come from?"
> **Owner:** "Seeded from **Previous performance** — your most recent Squat Sets — since the Block already knows the Exercise. The next Set clones the one above. Nothing is computed; both are copies of real data."
> **Dev:** "Squat's a **Built-in Exercise** — can I attach my form video to it?"
> **Owner:** "Yes, but not on the Exercise (it's read-only). The link goes in your **ExercisePreference** for that exerciseId, alongside whether it's **Pinned**."

## Flagged ambiguities

- "workout" was used for both a reusable plan and the performed log — **resolved**: **Workout** = the performed, dated log only. The plan concept (**Routine**) is out of v1 scope; if it ever returns it stays a separate term.
