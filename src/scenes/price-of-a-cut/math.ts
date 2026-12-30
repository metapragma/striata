/**
 * The price of a cut. A teacher has one base, and a trainee has at most one teacher
 * at each base. In the one table, one teacher can stand there with two bases. After
 * the cut this cannot happen. But now a trainee can get two teachers at one base,
 * and only a join of the two tables shows it.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `rules.ts` has the data and the rules, `form.ts` the places, `story.ts` what shows
 * at a moment, and `draw.ts` the picture.
 */
import type { Tone } from "../../math/cut/rows";
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { TALL_PLACES, WIDE_PLACES } from "./math/form";
import {
  ALL_LESSONS,
  afterMove,
  type Broken,
  brokenIn,
  LESSONS,
  MOVE,
  MOVES,
  NEW_LESSON,
  TEACHERS,
} from "./math/rules";
import { type PriceParams, storyOf } from "./math/story";

export type { Tone } from "../../math/cut/rows";
export { lightOf, type PriceParams } from "./math/story";

/** The number of the teachers that the person can move. */
export const TEACHER_COUNT = TEACHERS.length;

export interface PriceModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The trainee with the new lesson, the teachers of this trainee before, and the new teacher. */
  readonly trainee: string;
  readonly before: readonly string[];
  readonly added: string;
  /** What the new lesson breaks. */
  readonly broken: Broken | undefined;
  /** The other trainee. */
  readonly other: string;
  /** The teacher whose base changes in only one row, and the new base. */
  readonly copied: { readonly teacher: string; readonly base: string };
  /** The change of the person: the teacher, the new base, and what it breaks. */
  readonly moved: {
    readonly teacher: string;
    readonly base: string;
    readonly broken: readonly Broken[];
  } | null;
}

const { trainee, teacher: added } = NEW_LESSON;
const FIXED = {
  trainee,
  added,
  before: LESSONS.filter((lesson) => lesson.trainee === trainee).map(({ teacher }) => teacher),
  broken: brokenIn(TEACHERS, ALL_LESSONS)[0],
  other: LESSONS.find((lesson) => lesson.trainee !== trainee)?.trainee ?? "",
  copied: { teacher: TEACHERS[MOVE.teacher]?.teacher ?? "", base: MOVE.base },
};

export function model(params: PriceParams): PriceModel {
  const story = storyOf(params);
  const index = params.pick - 1;
  const picked = TEACHERS[index];
  return {
    ...FIXED,
    drawing: draw(WIDE_PLACES, story, params.pick),
    tall: draw(TALL_PLACES, story, params.pick),
    moved:
      picked === undefined
        ? null
        : {
            teacher: picked.teacher,
            base: MOVES[index] ?? "",
            broken: brokenIn(afterMove(index), LESSONS),
          },
  };
}
