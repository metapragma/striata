/**
 * Two people change the same two prices at the same time. A mix of their steps is
 * safe if the steps can slide apart into "first one person, then the other" and no
 * number changes on the way.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `mix.ts` has the steps, the prices and the swaps, `film.ts` the shots, `form.ts`
 * the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { clamp, mixAll, smoother } from "../../math/motion";
import { draw } from "./math/draw";
import { FREE_SWAP, IN_THE_WAY, type Shot, shotsAfter } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  ADA_FIRST,
  ADDS,
  ADDS_TOO,
  BEN_FIRST,
  BOTH_ADD,
  type Ends,
  endsOf,
  GOOD,
  HALVES,
  type Person,
  START,
  STUCK,
  WRONG,
} from "./math/mix";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type MixParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: which swap changes no number. 0: none. */
  readonly swap: number;
  /** The answer of the person: who can be first. 1: Ada, 2: Ben, 3: nobody. 0: none. */
  readonly first: number;
};

/** The numbers and the names for the captions. */
export interface MixModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly start: number;
  readonly adds: number;
  readonly addsToo: number;
  readonly adaFirst: Ends;
  readonly benFirst: Ends;
  readonly wrong: Ends;
  readonly good: Ends;
  readonly stuck: Ends;
  readonly stuckAdds: Ends;
  /** The number that stops a swap: in the good mix, and at each price of the stuck mix. */
  readonly inTheWay: typeof IN_THE_WAY;
  /** What the person answered about the swaps. */
  readonly swap: "none" | "free" | "not free";
  /** Who can be first, by the answer of the person. */
  readonly first: Person | "nobody" | null;
}

const ENDS = {
  adaFirst: endsOf(ADA_FIRST, HALVES),
  benFirst: endsOf(BEN_FIRST, HALVES),
  wrong: endsOf(WRONG, HALVES),
  good: endsOf(GOOD, HALVES),
  stuck: endsOf(STUCK, HALVES),
  stuckAdds: endsOf(STUCK, BOTH_ADD),
};

const FIRST: readonly MixModel["first"][] = [null, "Ada", "Ben", "nobody"];

function shotAt(shots: readonly Shot[], at: number): Shot {
  const place = clamp(at, 0, shots.length - 1);
  const [before, after] = [shots[Math.floor(place)], shots[Math.ceil(place)]];
  if (before === undefined || after === undefined) {
    throw new Error("The scene has no shots.");
  }
  return mixAll(before, after, smoother(place - Math.floor(place)));
}

export function model({ shot, swap, first }: MixParams): MixModel {
  const now = shotAt(shotsAfter(swap), shot);
  return {
    drawing: draw(WIDE, now),
    tall: draw(TALL, now),
    start: START,
    adds: ADDS,
    addsToo: ADDS_TOO,
    ...ENDS,
    inTheWay: IN_THE_WAY,
    swap: swap === 0 ? "none" : swap === FREE_SWAP ? "free" : "not free",
    first: FIRST[first] ?? null,
  };
}
