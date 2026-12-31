/**
 * How many rows a join has. For each id, each row of the one table meets each row
 * of the other table with this id. So the two counts multiply, and the join has
 * the sum over all ids.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `tables.ts` has the data and the boxes, `story.ts` what shows at a moment,
 * `places.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Tone } from "./math/draw";
import { TALL, WIDE } from "./math/places";
import { type CountParams, ODD, storyOf } from "./math/story";
import { BOXES, FLIES, isEqual, SPEAKS } from "./math/tables";

export type { Tone } from "./math/draw";
export { type CountParams, lightOf, PICKS } from "./math/story";
export { BOXES, FLIES, SPEAKS } from "./math/tables";

/** The possible answers to the question of the scene, in words. */
export const GUESSES = ["6", "9", "12", "36"] as const;

/** The numbers of one box, for a sentence. */
interface SaidBox {
  readonly id: number;
  readonly left: number;
  readonly top: number;
  readonly rows: number;
}

export interface CountModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The rows of each table, all pairs, and the rows of the join. */
  readonly rows: number;
  readonly pairs: number;
  readonly joined: number;
  /** The rows of each box of the join. */
  readonly parts: readonly number[];
  /** The ids of the two rows in the pair of the example. */
  readonly odd: readonly [number, number];
  readonly first: SaidBox;
  /** The ids that are in only one of the two tables. */
  readonly noFlight: number;
  readonly noLanguage: number;
  /** The answer of the person, or null, and if it is right. */
  readonly guess: { readonly rows: string; readonly right: boolean } | null;
  /** The row that the person took away, and how many rows of the join went with it: one for each partner. */
  readonly taken: {
    readonly name: string;
    readonly partner: "flight" | "language";
    readonly less: number;
    readonly stay: number;
  } | null;
}

const JOINED = SPEAKS.flatMap((_, i) => [...FLIES.keys()].filter((j) => isEqual(i, j))).length;

const said = (index: number): SaidBox => {
  const box = BOXES[index];
  const [left, top] = [box?.rows.length ?? 0, box?.columns.length ?? 0];
  return { id: box?.id ?? 0, left, top, rows: left * top };
};
const onlyIn = (empty: "rows" | "columns"): number =>
  BOXES.find((box) => box[empty].length === 0)?.id ?? 0;

const FIXED = {
  rows: SPEAKS.length,
  pairs: SPEAKS.length * FLIES.length,
  joined: JOINED,
  parts: BOXES.map((_, b) => said(b).rows),
  odd: [SPEAKS[ODD.row]?.id ?? 0, FLIES[ODD.column]?.id ?? 0] as const,
  first: said(0),
  noFlight: onlyIn("columns"),
  noLanguage: onlyIn("rows"),
};

export function model(params: CountParams): CountModel {
  const story = storyOf(params);
  const guess = GUESSES[params.guess - 1];
  const [language, flight] = [SPEAKS[params.pick - 1], FLIES[params.pick - 1 - SPEAKS.length]];
  const id = (language ?? flight)?.id;
  const stay = story.answer.count;
  return {
    ...FIXED,
    drawing: draw(WIDE, story, params.pick),
    tall: draw(TALL, story, params.pick),
    guess: guess === undefined ? null : { rows: guess, right: guess === `${JOINED}` },
    taken:
      id === undefined
        ? null
        : {
            name: `${language?.language ?? flight?.code} ${id}`,
            partner: language === undefined ? "language" : "flight",
            less: JOINED - stay,
            stay,
          },
  };
}
