/**
 * Two people and two semaphores. Ada bakes loaves, and Ben takes them from a shelf. One semaphore
 * counts the free places: Ada waits for it, and it starts at the number of places. The other one
 * counts the loaves on the shelf: Ben waits for it, and it starts at 0.
 *
 * Here, one loaf is one step for Ada (wait for a place, bake, post a loaf) and one step for Ben
 * (wait for a loaf, take it, post a place).
 */

/** In the last step, Ada has flour for this many loaves, and Ben wants all of them. */
export const LOAVES = 6;
/** The largest shelf that a person can choose. */
export const MOST_PLACES = 3;
/** The row has a cell for each loaf, and one for each place that is free at the end. */
export const CELLS = LOAVES + MOST_PLACES;

export interface Calls {
  /** How many loaves Ada wants to bake until now, and how many loaves Ben wants to take. */
  readonly ada: number;
  readonly ben: number;
  /** The places on the shelf: the start value of the semaphore that Ada waits for. */
  readonly places: number;
}
/** The values of the last step before a click. */
export const FIRST: Calls = { ada: 4, ben: 2, places: 3 };

export interface Counts {
  readonly baked: number;
  readonly taken: number;
}

/**
 * Both go on until all their calls are done, or until they must wait. The order of their steps does
 * not change the end. Without a place on the shelf, nobody can begin.
 */
export function endOf({ ada, ben, places }: Calls): Counts {
  return places === 0
    ? { baked: 0, taken: 0 }
    : { baked: Math.min(ada, ben + places), taken: Math.min(ada, ben) };
}

export interface Waiting {
  readonly ada: boolean;
  readonly ben: boolean;
}
/** Who must wait at the end. */
export function waitingAt(calls: Calls): Waiting {
  const { baked, taken } = endOf(calls);
  return { ada: baked < calls.ada, ben: taken < calls.ben };
}

/** One more call of one person. After the last loaf, a new day begins. */
export function onceMore(who: "ada" | "ben", calls: Calls): Partial<Calls> {
  const { baked, taken } = endOf(calls);
  if (taken === LOAVES) {
    return { ada: 0, ben: 0, [who]: 1 };
  }
  // A person who waits already has an open call, and makes no new one.
  const done = who === "ada" ? baked : taken;
  return { [who]: Math.min(LOAVES, Math.max(calls[who], done + 1)) };
}
