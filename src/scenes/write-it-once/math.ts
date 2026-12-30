/**
 * One fact must stand in one place. In one table, a pilot has a row for each
 * flight, so the base of the pilot has copies, and the copies can disagree. A
 * pilot without a flight has no row at all. Equal rows of a pilot melt into one,
 * and the pilots get a table of their own.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `story.ts` has what shows at a moment, and `draw.ts` the picture. The data, the
 * places and the parts of the cut table are in `src/math/cut/`, because more than
 * one scene has them.
 */

import { type Form, TALL, WIDE } from "../../math/cut/form";
import type { Tone } from "../../math/cut/rows";
import { CHEN, PILOTS, type Pilot, ROWS_OF } from "../../math/cut/table";
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { ALL_PILOTS, flightsOf, newBaseOf, type OnceParams, storyOf } from "./math/story";

export type { Tone } from "../../math/cut/rows";
export { ALL_PILOTS, COVERS, lightOf, type OnceParams } from "./math/story";

export interface OnceModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The pilot of the first two rows, and the other base. */
  readonly first: Pilot;
  readonly newBase: string;
  /** The pilot who has the same base as the first one, but only one row. */
  readonly alone: Pilot;
  /** The names of the pilots with more than one row. */
  readonly twice: string;
  /** The pilot without a flight. */
  readonly missing: Pilot;
  /** The pilot that the person moves: the two bases, and in words how many changes this was in the one table. */
  readonly moved: {
    readonly name: string;
    readonly from: string;
    readonly to: string;
    readonly before: string;
  } | null;
}

/** On a phone, no copies of the pilots go to the flights in this scene. So the pilots have more room. */
const PHONE: Form = {
  ...TALL,
  pilots: { ...TALL.pilots, apart: { width: 31, before: 2, between: 3.2, after: 2 } },
};

const NUMBERS = ["no", "one", "two", "three"];
const inWords = (count: number): string => NUMBERS[count] ?? `${count}`;

const [first = CHEN] = PILOTS;
const alone = PILOTS.find(({ id, base }) => id !== first.id && base === first.base) ?? CHEN;
const names = PILOTS.filter((_, i) => (ROWS_OF[i] ?? []).length > 1).map(({ name }) => name);

const FIXED = {
  first,
  newBase: newBaseOf(first),
  alone,
  twice: `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`,
  missing: CHEN,
};

export function model(params: OnceParams): OnceModel {
  const picked = ALL_PILOTS[params.pick - 1] ?? null;
  const story = storyOf(params, picked);
  return {
    ...FIXED,
    drawing: draw(WIDE, story, params.pick),
    tall: draw(PHONE, story, params.pick),
    moved:
      picked === null
        ? null
        : {
            name: picked.name,
            from: picked.base,
            to: newBaseOf(picked),
            before: inWords(flightsOf(picked)),
          },
  };
}
