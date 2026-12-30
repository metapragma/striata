/**
 * When a table must be cut. Two rows are equal in some columns: what else must be
 * equal? Nothing: this start makes no copy. Everything: it is one row, and the
 * columns are a key. Some, but not all: this part is a copy, and here is the cut.
 * What must be equal comes from the rules. A table cannot prove a rule.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `rules.ts` has the rules, `story.ts` what shows at a moment, and `draw.ts` the
 * picture. The table and the parts of a cut table are in `src/math/cut/`.
 */
import type { Tone } from "../../math/cut/rows";
import type { AnyColumn } from "../../math/cut/table";
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { TALL_PLACES, WIDE_PLACES } from "./math/form";
import { FIRST, GUEST, type Result, resultOf } from "./math/rules";
import { pickedOf, storyOf, type WhenParams } from "./math/story";

export type { Tone } from "../../math/cut/rows";
export { lightOf, PICKS, SECONDS, type WhenParams } from "./math/story";

export interface WhenModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The pilot who stands in the table, and the id of this pilot. */
  readonly first: { readonly name: string; readonly base: string; readonly id: string };
  /** The new row, before its id changes. */
  readonly guest: { readonly name: string; readonly base: string };
  /** What the person has found: the columns that must be equal, too, and the result. */
  readonly picked: { readonly more: readonly AnyColumn[]; readonly result: Result } | null;
}

export function model(params: WhenParams): WhenModel {
  const story = storyOf(params);
  const picked = pickedOf(params);
  return {
    drawing: draw(WIDE_PLACES, story, picked),
    tall: draw(TALL_PLACES, story, picked),
    first: FIRST,
    guest: GUEST,
    picked: picked.length === 0 ? null : resultOf(picked),
  };
}
