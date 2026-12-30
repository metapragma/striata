/**
 * A cut must join back. A table is cut in two, and both parts keep one column. A
 * join gives the table back only if this column leads from each flight to one
 * pilot. If a flight finds two pilots, the join has rows that were never there.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `story.ts` has what shows at a moment, and `draw.ts` the picture. The data, the
 * places and the parts of the cut table are in `src/math/cut/`, because more than
 * one scene has them.
 */
import { TALL, WIDE } from "../../math/cut/form";
import type { Tone } from "../../math/cut/rows";
import { joinAfterCutAt, PILOTS, type PilotColumn, TABLE } from "../../math/cut/table";
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { ASKER, CUTS, type CutParams, isLuck, isTwice, storyOf } from "./math/story";

export type { Tone } from "../../math/cut/rows";
export { CUTS, type CutParams, LOOK_UPS, lightOf, ROUNDS } from "./math/story";

/** A cut in numbers, for the captions. */
export interface CutInNumbers {
  readonly column: PilotColumn;
  /** The rows after the join, and how many of them were not in the table. */
  readonly rows: number;
  readonly false: number;
  /** The cut gives the table back, but only with these rows. */
  readonly byLuck: boolean;
}

export interface CutModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The number of rows of the table. */
  readonly rows: number;
  readonly good: CutInNumbers;
  readonly bad: CutInNumbers;
  /** The flight that finds two pilots, the base in which it looks, and the names of these pilots. */
  readonly asker: {
    readonly code: string;
    readonly base: string;
    readonly finds: readonly string[];
  };
  /** How many flights find two pilots. */
  readonly many: number;
  /** The cut of the person, or null. */
  readonly picked: CutInNumbers | null;
}

function inNumbers(column: PilotColumn): CutInNumbers {
  const all = joinAfterCutAt(column);
  return {
    column,
    rows: all.length,
    false: all.filter(({ isTrue }) => !isTrue).length,
    byLuck: isLuck(column),
  };
}

const afterBase = joinAfterCutAt("base");
const askedBy = TABLE[ASKER];

const FIXED = {
  rows: TABLE.length,
  good: inNumbers("id"),
  bad: inNumbers("base"),
  asker: {
    code: askedBy?.code ?? "",
    base: askedBy?.base ?? "",
    finds: afterBase
      .filter(({ flight }) => flight === ASKER)
      .map(({ pilot }) => PILOTS[pilot]?.name ?? ""),
  },
  many: new Set(afterBase.filter((pair) => isTwice(pair, afterBase)).map(({ flight }) => flight))
    .size,
};

/** The notes of the scene, in two lines for a phone. They name the first pilot, who has two flights. */
const first = PILOTS[0]?.name ?? "";
const NOTE = [
  `${first} has two flights. This is fine:`,
  "each of them still finds only one pilot.",
];
const LUCK = [`If a second ${first} comes,`, "this cut gives false rows."];

export function model(params: CutParams): CutModel {
  const story = storyOf(params);
  const picked = CUTS[params.pick - 1];
  return {
    ...FIXED,
    drawing: draw(WIDE, story, { note: [NOTE.join(" ")], luck: [LUCK.join(" ")] }, params.pick),
    tall: draw(TALL, story, { note: NOTE, luck: LUCK }, params.pick),
    picked: picked === undefined ? null : inNumbers(picked),
  };
}
