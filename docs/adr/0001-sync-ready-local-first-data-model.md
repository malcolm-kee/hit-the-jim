# Sync-ready local-first data model, transport deferred

## Status

accepted

## Context

Hit the Jim stores all data locally for v1 (the app deploys as a static SPA with no
backend). There is a future intent to add **WebRTC-style peer-to-peer sync for a single
person across their own devices** (multi-device, single user — not multi-user sharing;
see Q9). The risk: a handful of data-model decisions are nearly free to make now but
require a painful cross-device migration to retrofit once real data exists on real
devices.

## Decision

Make the data model and storage layer **sync-ready now, but build no sync transport
yet** (option (b)). Concretely, every user record carries the following from day one:

1. **Client-generated UUIDs** as primary keys (no auto-increment, no server-assigned
   ids), so independently-created records on different devices never collide on merge.
2. **`createdAt` + `updatedAt`** timestamps — the raw material for last-write-wins
   reconciliation.
3. **Soft deletes (tombstones)** — deleting sets `deletedAt`; the row is not removed,
   because the absence of a row cannot be synced. All queries filter out tombstoned rows.
4. **Fractional order keys** for `Block` and `Set` ordering (not integer positions), so
   an insert or reorder mutates one row instead of renumbering every sibling — avoiding a
   class of sync conflicts.
5. **A repository abstraction** — all domain reads/writes go through an interface, so the
   storage engine today and a sync engine later are swappable without touching UI or
   domain logic.

None of this requires a CRDT or any sync code today.

## Considered alternatives

- **(a) Ignore sync entirely, refactor later.** Rejected: retrofitting ids, tombstones,
  and ordering onto data already deployed across devices is a migration nightmare.
- **(c) Build the CRDT + WebRTC engine now.** Rejected: large over-investment for what is
  currently only a "future idea."

## Consequences

- Tombstoned rows accumulate until a future garbage-collection pass exists; every query
  must remember to exclude them.
- Fractional keys are slightly less intuitive than integer positions and need a
  rebalancing strategy in pathological cases.
- The repository layer adds one layer of indirection, accepted as the price of
  swappable storage/sync.
- The conflict-resolution strategy (last-write-wins granularity vs. CRDT) is left open
  and will be decided when sync is actually built; the schema above is compatible with a
  last-write-wins approach.
