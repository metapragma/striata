/**
 * Two people change prices, and each step has a lock. While a person holds the lock of
 * a price, nobody else can use this price.
 *
 * A time is a number of minutes: 2 is 9:02. A lock has its first and its last minute,
 * and its step is at one of these minutes.
 */

export type Person = "Ada" | "Ben";
export type Row = "shop" | "web" | "hat";
export const PEOPLE: readonly Person[] = ["Ada", "Ben"];
export const ROWS: readonly Row[] = ["shop", "web", "hat"];
/** The prices that both people change, so one of them can wait. */
export type SharedRow = "shop" | "web";
export const SHARED: readonly SharedRow[] = ["shop", "web"];
/** Who waits for each of these prices in the scene. */
export const WAITS_FOR: Readonly<Record<SharedRow, Person>> = { shop: "Ben", web: "Ada" };

/** One person holds one price from a minute to a minute, and changes it at the minute `step`. */
export interface Lock<Who extends string = Person, What extends string = Row> {
  readonly person: Who;
  readonly row: What;
  readonly from: number;
  readonly to: number;
  readonly step: number;
}
export type Run<Who extends string = Person, What extends string = Row> = readonly Lock<
  Who,
  What
>[];

/** The minutes at which a person holds all of the own locks. Null: there is no such minute. */
export function allHeld<Who extends string>(
  run: Run<Who, string>,
  person: Who,
): readonly [first: number, last: number] | null {
  const own = run.filter((lock) => lock.person === person);
  const [first, last] = [
    Math.max(...own.map(({ from }) => from)),
    Math.min(...own.map(({ to }) => to)),
  ];
  return first <= last ? [first, last] : null;
}

/**
 * The people in the order of the minute at which each one has the last lock. Null: a
 * person has let a lock go before the last one was there, so the rule is broken.
 */
export function orderOf<Who extends string>(run: Run<Who, string>): readonly Who[] | null {
  const people = [...new Set(run.map(({ person }) => person))];
  const all = people.map((person) => ({ person, first: allHeld(run, person)?.[0] }));
  return all.some(({ first }) => first === undefined)
    ? null
    : all.sort((a, b) => (a.first ?? 0) - (b.first ?? 0)).map(({ person }) => person);
}

export const START: Readonly<Record<Row, number>> = { shop: 60, web: 60, hat: 30 };
export const ADDS = 20;
/** What each person does with a price. The order of the two changes matters. */
export const WORK: Readonly<
  Record<Person, { readonly words: string; readonly run: (price: number) => number }>
> = {
  Ada: { words: `+ ${ADDS}`, run: (price) => price + ADDS },
  Ben: { words: "half", run: (price) => price / 2 },
};

/** A price after all of its steps up to a time. */
export function priceAt(run: Run, row: Row, time = Number.POSITIVE_INFINITY): number {
  return run
    .filter((lock) => lock.row === row && lock.step <= time)
    .sort((a, b) => a.step - b.step)
    .reduce((price, { person }) => WORK[person].run(price), START[row]);
}

const lock = (person: Person, row: Row, from: number, to: number, step: number): Lock => ({
  person,
  row,
  from,
  to,
  step,
});

/** Each step has a lock, and the lock goes back at once. */
export const EACH: Run = [
  lock("Ada", "shop", 1, 1, 1),
  lock("Ben", "shop", 2, 2, 2),
  lock("Ben", "web", 3, 3, 3),
  lock("Ada", "web", 4, 4, 4),
];
/** Each person keeps the first lock until the second one is there. */
export const KEPT: Run = [
  lock("Ada", "shop", 1, 2, 1),
  lock("Ada", "web", 2, 3, 3),
  lock("Ben", "shop", 3, 4, 3),
  lock("Ben", "web", 4, 5, 5),
];
/** Ben starts with a hat, before Ada. But Ada has all of the own locks before Ben. */
export const HAT: Run = [
  lock("Ben", "hat", 1, 5, 1),
  lock("Ada", "shop", 2, 3, 2),
  lock("Ada", "web", 3, 4, 4),
  lock("Ben", "shop", 4, 5, 4),
  lock("Ben", "web", 5, 6, 6),
];
/** All locks of a person go back together, at the end of the work. */
export const TO_THE_END: Run = [
  lock("Ada", "shop", 1, 3, 1),
  lock("Ada", "web", 2, 3, 3),
  lock("Ben", "shop", 4, 6, 4),
  lock("Ben", "web", 5, 6, 6),
];
/** Each person has one lock and waits for the other one. Nobody goes on, so no lock goes back. */
export const STUCK: Run = [lock("Ada", "shop", 1, 6, 1), lock("Ben", "web", 1, 6, 1)];

/** The last step of the scene: who keeps the first lock until the second one is there? */
export interface Keeps {
  readonly Ada: boolean;
  readonly Ben: boolean;
}
export function runOf({ Ada, Ben }: Keeps): Run {
  if (Ada && Ben) {
    return KEPT;
  }
  if (Ada) {
    return [
      lock("Ben", "shop", 1, 1, 1),
      lock("Ada", "shop", 2, 3, 2),
      lock("Ada", "web", 3, 3, 3),
      lock("Ben", "web", 4, 4, 4),
    ];
  }
  return Ben ? EACH.map((one) => (one.step === 2 ? { ...one, to: 3 } : one)) : EACH;
}
