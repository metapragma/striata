/**
 * How a B+-tree grows. A page is full, so it is cut in two, and a sign goes up.
 * A page of signs obeys the same rule.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `tree.ts` has the tree and the insertion, `pilots.ts` the data, `stand.ts` and
 * `cards.ts` the places, `film.ts` the shots, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { clamp } from "../../math/motion";
import { draw } from "./math/draw";
import { lookFor, READ, SHOTS } from "./math/film";
import { NAMES } from "./math/pilots";
import { mixShots, type Shot } from "./math/shot";
import type { Tone } from "./math/tones";
import { ROOM } from "./math/tree";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SplitParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: which sign goes up. 0: none. */
  readonly guess: number;
  /** The id of the row that the person looks for. 0: none. */
  readonly pick: number;
};

export interface SplitModel {
  readonly drawing: Drawing<Tone>;
  readonly room: number;
  /** The number of pages to read for each row. */
  readonly read: number;
  readonly guess: number | null;
  readonly picked: { readonly id: number; readonly name: string } | null;
}

function shotAt(at: number): Shot {
  const place = clamp(at, 0, SHOTS.length - 1);
  const before = SHOTS[Math.floor(place)];
  const after = SHOTS[Math.ceil(place)];
  if (before === undefined || after === undefined) {
    throw new Error("The scene has no shots.");
  }
  return mixShots(before, after, place - Math.floor(place));
}

export function model({ shot, guess, pick }: SplitParams): SplitModel {
  const name = NAMES[pick];
  const picked = name === undefined ? null : { id: pick, name };
  return {
    drawing: draw(picked === null ? shotAt(shot) : lookFor(picked.id), pick),
    room: ROOM,
    read: READ,
    guess: guess > 0 ? guess : null,
    picked,
  };
}
