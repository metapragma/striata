/**
 * "Group by" cuts the rows of a table into groups with one value of the key, and
 * each group gives one row. So each place of this row has room for one value: the
 * key is one value, and a function makes one value from all rows of the group. A
 * group is made of rows, so without a row there is no group.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `tables.ts` has the data and the groups, `story.ts` what shows at a moment,
 * `places.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Tone } from "./math/draw";
import { TALL, WIDE } from "./math/places";
import { type GroupParams, MANY, madeOf, ONE, storyOf } from "./math/story";
import { FLIES, groupsBy, KEYS, type Key } from "./math/tables";

export type { Tone } from "./math/draw";
export { type GroupParams, lightOf } from "./math/story";
export { FLIES, KEYS } from "./math/tables";

/** The possible answers to the first question, in words. */
export const GUESSES = ["1", "4", "5", "6"] as const;
const CODES = MANY.rows.map((i) => FLIES[i]?.code ?? "");
/** The possible answers to the second question: a code of the first group, or none of them. */
export const NONE = "none";
export const ANSWERS: readonly string[] = [...CODES, NONE];

const GROUPS = groupsBy(KEYS[0]);
const [parts, sum] = madeOf("sum", MANY.rows);

export interface GroupModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The rows of the table, and the rows of the result. */
  readonly rows: number;
  readonly groups: number;
  /** The group with more than one row: its id, its codes, its hours, and the values of the two functions. */
  readonly many: {
    readonly id: string | number;
    readonly codes: readonly string[];
    readonly hours: readonly number[];
    readonly parts: string;
    readonly sum: string;
    readonly count: string;
  };
  /** The group with one row. */
  readonly one: string | number;
  /** The answers of the person, or null. */
  readonly guess: { readonly rows: string; readonly right: boolean } | null;
  readonly which: string | null;
  /** The picture that the person made: the key, the id and the code of the row that is away, and the groups. */
  readonly tried: {
    readonly by: Key;
    readonly isFirst: boolean;
    readonly without: string | null;
    readonly groups: number;
  };
}

const FIXED = {
  rows: FLIES.length,
  groups: GROUPS.length,
  many: {
    id: MANY.value,
    codes: CODES,
    hours: MANY.rows.map((i) => FLIES[i]?.hours ?? 0),
    parts,
    sum,
    count: madeOf("count", MANY.rows)[1],
  },
  one: ONE.value,
};

export function model(params: GroupParams): GroupModel {
  const story = storyOf(params);
  const guess = GUESSES[params.guess - 1];
  const pick = story.free ? params.pick : 0;
  const away = FLIES[pick - 1];
  return {
    ...FIXED,
    drawing: draw(WIDE, story, pick),
    tall: draw(TALL, story, pick),
    guess: guess === undefined ? null : { rows: guess, right: guess === `${GROUPS.length}` },
    which: ANSWERS[params.which - 1] ?? null,
    tried: {
      by: story.by,
      isFirst: story.by === KEYS[0],
      without: away === undefined ? null : `${away.id} ${away.code}`,
      groups: story.count,
    },
  };
}
