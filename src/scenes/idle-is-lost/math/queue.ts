/**
 * Requests that come to one disk. All of them need the same time, and the first one to come is the
 * first one to be done. The disk never rests while a request waits. All times are in milliseconds.
 *
 * Pure: no graphics, no DOM.
 */
/** The time of the picture. The next request after it would come at its end. */
export const FRAME = 240;
/** The times at which the requests come. */
export const ARRIVALS = {
  even: [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220],
  uneven: [0, 15, 25, 35, 70, 75, 80, 85, 110, 120, 155, 180],
  "all at once": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
} as const satisfies Record<string, readonly number[]>;
export type Gaps = keyof typeof ARRIVALS;
export const GAPS = Object.keys(ARRIVALS) as readonly Gaps[];
export const COUNT = ARRIVALS.even.length;

/** The time that each request needs, if the disk is busy for so many percent of the time. */
export const workFor = (load: number): number => (load / 100) * (FRAME / COUNT);

export interface Piece {
  readonly comes: number;
  readonly starts: number;
  readonly ends: number;
}

/** Each request starts when it is there and the one before it is done. */
export function runOf(arrivals: readonly number[], work: number): readonly Piece[] {
  let free = 0;
  return arrivals.map((comes) => {
    const starts = Math.max(comes, free);
    free = starts + work;
    return { comes, starts, ends: free };
  });
}

/** The waiting of all requests together. */
export const waitingOf = (pieces: readonly Piece[]): number =>
  pieces.reduce((sum, { comes, starts }) => sum + starts - comes, 0);

/**
 * The average waiting of one request in a very long line with equal work, if the requests come at random
 * times. This is the formula of Pollaczek and Khinchine.
 */
export const averageInLongLine = (load: number): number =>
  (workFor(load) * load) / (2 * (100 - load));
export const LOADS = [50, 80, 90, 95] as const;
