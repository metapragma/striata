/**
 * A table is a sheet of cells, and a disk gives whole blocks. If the sheet is cut across, a block has
 * some rows. If it is cut down, a block has one column. A question is a set of cells, and it must
 * read each block that has one of them. So the cut decides which question is cheap.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `sheet.ts` has the
 * table, the cuts and the questions, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment, type Own } from "./math/draw";
import { FILM, QUESTION_IDS, QUESTIONS, type QuestionId } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { bitOf, blocksOf, CUTS, cellsOf, columnsIn, type Question, wasteOf } from "./math/sheet";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SheetParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many blocks the sum reads. 0: none. */
  readonly guess: number;
  /** The cut of the person: its place in `CUTS`. */
  readonly cut: number;
  /** The columns that the question of the person needs, as one number. */
  readonly columns: number;
  /** The sale that the person asks for. 0: all sales. */
  readonly sale: number;
};

/** The numbers of a question that a caption can say. */
export interface Bill {
  readonly columns: number;
  readonly cells: number;
  /** The blocks to read with each cut. */
  readonly across: number;
  readonly down: number;
  /** The cells that come for nothing with the cut across. */
  readonly wasteAcross: number;
}

export interface SheetModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  readonly bills: Readonly<Record<QuestionId, Bill>>;
  readonly own: Bill;
  /** True: the person has not changed anything. */
  readonly untouched: boolean;
}

/** The cut and the question before the first click: the first ones of the film. */
export const OWN = { cut: CUTS.indexOf("across"), columns: bitOf(6), sale: 0 } as const;

const billOf = (question: Question): Bill => {
  const [across, down] = CUTS.map((cut) => blocksOf(cut, question).length) as [number, number];
  return {
    columns: question.columns.length,
    cells: cellsOf(question).length,
    across,
    down,
    wasteAcross: wasteOf("across", question, across),
  };
};
const BILLS = Object.fromEntries(QUESTION_IDS.map((id) => [id, billOf(QUESTIONS[id])])) as Readonly<
  Record<QuestionId, Bill>
>;

export const shotOf = FILM.numberOf;

export function model(params: SheetParams): SheetModel {
  const shot = FILM.at(params.shot);
  const question = { columns: columnsIn(params.columns), row: params.sale };
  const own: Own = { cut: CUTS[params.cut] ?? "across", question, mask: params.columns };
  const untouched = (Object.keys(OWN) as (keyof typeof OWN)[]).every(
    (key) => params[key] === OWN[key],
  );
  const moment: Moment = { shot, own, touched: !untouched };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    guess: params.guess > 0 ? params.guess : null,
    bills: BILLS,
    own: billOf(question),
    untouched,
  };
}
