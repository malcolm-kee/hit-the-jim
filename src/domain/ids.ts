import { uuidv7 } from 'uuidv7';

// Single source for client-generated primary keys (ADR 0001). UUID v7 is
// time-ordered, so ids sort by creation and never collide across devices.
export function newId(): string {
  return uuidv7();
}
