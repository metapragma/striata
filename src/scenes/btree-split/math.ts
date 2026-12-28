/**
 * How a B+-tree grows. A page is full, so it is cut in two, and a sign goes up.
 * A page of signs obeys the same rule.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `tree.ts` has the tree and the insertion, `pilots.ts` the data, `places.ts` the
 * sizes of the two forms, `stand.ts` and `cards.ts` the two pictures of a tree,
 * `film.ts` the shots, `shot.ts` the way from one shot to the next one, and
 * `draw.ts` the drawing.
 */
import type { Drawing } from "../../math/drawing";
import { clamp } from "../../math/motion";
import { draw } from "./math/draw";
import { type Film, filmOf, lookFor, READ } from "./math/film";
import { CROWD, FIRST, LAST, MIDDLE, PILOTS, type Pilot, pilotWith } from "./math/pilots";
import { type Form, TALL, WIDE } from "./math/places";
import { mixShots, type Shot } from "./math/shot";
import type { Tone } from "./math/tones";
import { ROOM } from "./math/tree";

export { PILOTS } from "./math/pilots";
export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SplitParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: which sign goes up. 0: none. */
  readonly guess: number;
  /** The place in `PILOTS` of the pilot that the person looks for, from 1. 0: none. */
  readonly pick: number;
};

export interface SplitModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** How many rows, or signs, a page has room for. */
  readonly room: number;
  /** The number of pages to read for each row. */
  readonly read: number;
  /** The first and the last pilot whose row comes to a full page. */
  readonly first: Pilot;
  readonly last: Pilot;
  /** The sign that goes up when the page of signs is cut. */
  readonly middle: number;
  /** How many signs there are just before this cut. */
  readonly crowd: number;
  readonly guess: number | null;
  readonly picked: Pilot | null;
}

const FILMS: ReadonlyMap<Form, Film> = new Map([WIDE, TALL].map((form) => [form, filmOf(form)]));

const [NAMES_OF_SHOTS = []] = [...FILMS.values()].map((film) => [...film.keys()]);

/** The number of a shot, for the timeline. */
export function shotOf(name: string): number {
  const found = NAMES_OF_SHOTS.indexOf(name);
  if (found < 0) {
    throw new Error(`The scene has no shot "${name}".`);
  }
  return found;
}

function shotAt(form: Form, at: number): Shot {
  const shots = [...(FILMS.get(form)?.values() ?? [])];
  const place = clamp(at, 0, shots.length - 1);
  const [before, after] = [shots[Math.floor(place)], shots[Math.ceil(place)]];
  if (before === undefined || after === undefined) {
    throw new Error("The scene has no shots.");
  }
  return mixShots(before, after, place - Math.floor(place));
}

/** The numbers and the names that are the same at each moment. */
const FIXED = {
  room: ROOM,
  read: READ,
  first: pilotWith(FIRST.id),
  last: pilotWith(LAST.id),
  middle: MIDDLE,
  crowd: CROWD.length,
};

export function model({ shot, guess, pick }: SplitParams): SplitModel {
  const picked = PILOTS[pick - 1] ?? null;
  const formOf = (form: Form): Drawing<Tone> =>
    draw(picked === null ? shotAt(form, shot) : lookFor(form, picked.id), pick);
  return {
    drawing: formOf(WIDE),
    tall: formOf(TALL),
    ...FIXED,
    guess: guess > 0 ? guess : null,
    picked,
  };
}
