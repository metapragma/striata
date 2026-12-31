/**
 * Two-phase locking. Each person uses a price only under its lock, and has all of the
 * own locks at one moment. The steps of a person can move along the locks to this
 * moment, so the mix does the same as one person after the other.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `locks.ts` has the locks, the rule and the prices, `film.ts` the shots, `form.ts` the
 * places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { clockAt } from "../../math/parts";
import { draw } from "./math/draw";
import { FILM, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  ADDS,
  allHeld,
  EACH,
  HAT,
  KEPT,
  type Keeps,
  orderOf,
  PEOPLE,
  type Person,
  priceAt,
  type Run,
  runOf,
} from "./math/locks";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type LockParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the two questions: 1 is the first answer. 0: none. */
  readonly enough: number;
  readonly first: number;
  /** The last step. 1: this person keeps the first lock until the second one is there. */
  readonly ada: number;
  readonly ben: number;
};

/** What the captions say about a run. */
interface Said {
  readonly shop: number;
  readonly web: number;
  readonly order: readonly Person[] | null;
  /** The time at which each person has all of the own locks. Null: never. */
  readonly held: Readonly<Record<Person, string | null>>;
}

export interface LockModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly adds: number;
  readonly each: Said;
  readonly kept: Said;
  readonly hat: Said;
  readonly enough: number;
  /** The answer to the question who comes first. */
  readonly first: Person | null;
  /** The last step. */
  readonly own: Said & {
    readonly touched: boolean;
    /** The people who let the first lock go too early. */
    readonly early: readonly Person[];
  };
}

function saidOf(run: Run): Said {
  const heldBy = (person: Person): string | null => {
    const held = allHeld(run, person);
    return held === null ? null : clockAt(held[0]);
  };
  return {
    shop: priceAt(run, "shop"),
    web: priceAt(run, "web"),
    order: orderOf(run),
    held: { Ada: heldBy("Ada"), Ben: heldBy("Ben") },
  };
}

const SAID = { adds: ADDS, each: saidOf(EACH), kept: saidOf(KEPT), hat: saidOf(HAT) };

export function model({ shot, enough, first, ada, ben }: LockParams): LockModel {
  const keeps: Keeps = { Ada: ada === 1, Ben: ben === 1 };
  const touched = keeps.Ada || keeps.Ben;
  const now = touched ? tried(keeps) : FILM.at(shot);
  const run = runOf(keeps);
  return {
    drawing: draw(WIDE, now, keeps),
    tall: draw(TALL, now, keeps),
    ...SAID,
    enough,
    first: PEOPLE[first - 1] ?? null,
    own: {
      ...saidOf(run),
      touched,
      early: PEOPLE.filter((person) => allHeld(run, person) === null),
    },
  };
}
