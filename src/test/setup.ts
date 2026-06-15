// Provide an in-memory IndexedDB so the Dexie-backed repository can run under
// Vitest. Must be imported before any code that opens a Dexie database.
import 'fake-indexeddb/auto';
