/**
 * When an index is slower than the whole table. An index gives the rows in its own order. If the
 * file has another order, nearly each row is in another block than the one before, and each block
 * costs a jump. The number of the changes between blocks counts, not the number of the rows.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `table.ts` has the
 * file and its two indexes, `large.ts` the table with a million rows, `film.ts` the shots, `form.ts`
 * the places of the two forms, and `draw.ts` the picture. The times are in `src/math/disk/`.
 */
import { DEVICES, timeFor, timeWords } from "../../math/disk/time";
import type { Drawing } from "../../math/drawing";
import { rangeOf } from "../../math/range";
import { draw, type Moment, questionOf } from "./math/draw";
import { ASKED, FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { byIndex, LIMIT, PERCENT, sortedFirst, WHOLE } from "./math/large";
import { BLOCKS, blocksOf, FILE_NAMES, INDEXES, readsFor, rowsOf, sortedLike } from "./math/table";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type IndexParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many blocks the names from Bo to Gus need. 0: none. */
  readonly guess: number;
  /** The answer of the person: the place in `LIMITS`, from 1. 0: none. */
  readonly limit: number;
  /** The question of the person: 0 is the index by id, 1 the index by name. */
  readonly side: number;
  /** Its first and its last entry in the index, from 1. */
  readonly from: number;
  readonly to: number;
  /** The order of the file: its place in `ORDERS`. */
  readonly order: number;
  /** 1: the places are sorted before the reading. */
  readonly sorted: number;
};

export interface IndexModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: number | null;
  readonly limitGuess: string | null;
  /**
   * How many blocks the ids 4 to 9 need, and the names Bo to Gus. `sorted`: the places of the names
   * are sorted first. `turned`: the file has the order of the names.
   */
  readonly id: number;
  readonly name: number;
  readonly sorted: number;
  readonly turned: { readonly id: number; readonly name: number };
  /** The blocks of the file. */
  readonly blocks: number;
  /** The question of the person: how many rows it wants, and how many blocks it reads. */
  readonly own: { readonly rows: number; readonly blocks: number };
  /** True: the question has its first values. */
  readonly untouched: boolean;
  /** True: the person reads the names one after the other, and the file has them in the opposite order. */
  readonly backwards: boolean;
  /** The block of each name that the question wants, sorted. */
  readonly places: readonly number[];
  /** 1% of the names of the large table, in words, and the times for this table. */
  readonly part: string;
  readonly whole: string;
  readonly one: string;
  readonly percent: string;
  readonly less: string;
  readonly limit: number;
}

export const ORDERS: readonly string[] = FILE_NAMES;
/** The answers to the question from how many rows on the whole file is faster. */
export const LIMITS: readonly string[] = ["250", "10,000", "100,000", "500,000"];

/** The question of the person before the first click: the last picture of the film. */
export const OWN = { side: 0, ...ASKED.id, order: 1, sorted: 0 } as const;

const { disk } = DEVICES;
const [byId, byName] = [INDEXES.id, INDEXES.name];
const ids = rowsOf("id", ASKED.id);
const names = rowsOf("name", ASKED.name);
const FIXED = {
  blocks: BLOCKS,
  id: readsFor(blocksOf(byId, ids)),
  name: readsFor(blocksOf(byId, names)),
  sorted: readsFor(blocksOf(byId, sortedLike(byId, names))),
  turned: { id: readsFor(blocksOf(byName, ids)), name: readsFor(blocksOf(byName, names)) },
  places: blocksOf(byId, sortedLike(byId, names)),
  part: PERCENT.toLocaleString("en-US"),
  whole: timeWords(timeFor(WHOLE, disk)),
  one: timeWords(timeFor(byIndex(1), disk)),
  percent: timeWords(timeFor(byIndex(PERCENT), disk)),
  less: timeWords(timeFor(sortedFirst(PERCENT, disk), disk)),
  limit: LIMIT,
};

export const shotOf = FILM.numberOf;

export function model(params: IndexParams): IndexModel {
  const { shot, guess, limit, side, from, to, order, sorted } = params;
  const moment: Moment = {
    shot: FILM.at(shot),
    own: {
      key: side === 0 ? "id" : "name",
      // A link can have the two ends in any order.
      range: rangeOf(from, to),
      order,
      sorted: sorted === 1,
    },
  };
  const own = questionOf(moment, moment.own.key);
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    ...FIXED,
    guess: guess > 0 ? guess : null,
    limitGuess: limit > 0 ? (LIMITS[limit - 1] ?? null) : null,
    own: { rows: own.rows.length, blocks: readsFor(own.blocks) },
    untouched: Object.entries(OWN).every(
      ([key, value]) => params[key as keyof typeof OWN] === value,
    ),
    backwards: order === 2 && side === 1 && sorted === 0,
  };
}
