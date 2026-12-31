/**
 * A lock for many readers or one writer. Readers can have it at the same time, and a writer must be
 * alone. Each person comes at a fixed time and then needs the lock for some time.
 *
 * All times are in minutes. Only whole numbers.
 */
/** The people, in the order in which they come. */
export const PEOPLE = ["Ben", "Ada", "Cid", "Dan", "Eve"] as const;
export type Person = (typeof PEOPLE)[number];
/** Ada writes. The others read. */
export const WRITER = "Ada";
export const READERS = ["Ben", "Cid", "Dan", "Eve"] as const;
export type Reader = (typeof READERS)[number];

export const COMES: Readonly<Record<Person, number>> = { Ben: 0, Ada: 1, Cid: 2, Dan: 4, Eve: 6 };
export const WRITES = 2;
export const SHORT = 3;
export const LONG = 7;

/** Who reads for a long time. */
export type Longs = Readonly<Record<Reader, boolean>>;

export interface Visit {
  readonly comes: number;
  readonly starts: number;
  readonly ends: number;
}

/**
 * When each person has the lock. `inLine`: nobody passes a person who waits. If the readers may
 * pass, all of them go before Ada: each one comes before the last one stops, so Ada finds no gap.
 */
export function visitsOf(longs: Longs, inLine: boolean): Readonly<Record<Person, Visit>> {
  const order: readonly Person[] = inLine ? PEOPLE : [...READERS, WRITER];
  const visits = new Map<Person, Visit>();
  for (const person of order) {
    // Two readers can share the lock. All other pairs cannot.
    const mustEnd = [...visits]
      .filter(([before]) => person === WRITER || before === WRITER)
      .map(([, { ends }]) => ends);
    const comes = COMES[person];
    const starts = Math.max(comes, ...mustEnd);
    const needs = person === WRITER ? WRITES : longs[person] ? LONG : SHORT;
    visits.set(person, { comes, starts, ends: starts + needs });
  }
  return Object.fromEntries(visits) as Readonly<Record<Person, Visit>>;
}

/** How long a person has waited until now. */
export const waitedAt = ({ comes, starts }: Visit, now: number): number =>
  Math.max(0, Math.min(now, starts) - comes);

/** The latest possible end: Ben reads for a long time, then Ada writes, and then a long reader comes. */
export const END = LONG + WRITES + LONG;
