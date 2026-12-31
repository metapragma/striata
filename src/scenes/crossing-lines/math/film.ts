/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { DEVICES } from "../../../math/disk/time";
import { type Film, filmOf } from "../../../math/film";
import type { Range } from "../../../math/range";
import { blocksWith, LARGE, LIMIT, PERCENT } from "./large";
import type { Key } from "./table";

/** What the question of the film wants from each index. Both are six rows. */
export const ASKED: Readonly<Record<Key, Range>> = {
  id: { from: 4, to: 9 },
  name: { from: 2, to: 7 },
};
const SIX = 6;

export const BILLS = ["whole", "index", "sorted"] as const;
export type BillId = (typeof BILLS)[number];

const { disk } = DEVICES;
const words = (n: number): string => n.toLocaleString("en-US");

/** The short texts below the bills. In the tall form, each of them can have two lines. */
export const NOTES = {
  size: [
    `The file has ${words(LARGE.rows)} rows in ${words(LARGE.blocks)} blocks.`,
    `A magnetic disk: a jump ${disk.jump} ms, a block ${disk.block} ms.`,
  ],
  apart: [
    "The names lie all over the file, so each needs a jump.",
    "The reads of the index itself are not counted.",
  ],
  gaps: [
    `The names lie in ${words(blocksWith(PERCENT))} of the ${words(LARGE.blocks)} blocks.`,
    "The gaps are small, so the disk reads on over them.",
  ],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

type Each = Readonly<Record<Key, number>>;

export interface Shot {
  /** 1: the file and the indexes. 0: the bills of the large table. */
  readonly there: number;
  /** 1: this index is there. */
  readonly shows: Each;
  /** 1: the question is about this index now. */
  readonly asks: Each;
  /** How many rows of the question are read. */
  readonly read: Each;
  /** 1: what this index has read is not there. It is away before the next question starts from 0. */
  readonly gone: Each;
  /** 1: the block in the memory is marked. */
  readonly memory: number;
  /** 1: only block 1 is bright. */
  readonly again: number;
  /** 1: the entries of the names are a list of places, beside the block of each place. */
  readonly listed: number;
  /** 1: this list has the order of the file. */
  readonly list: number;
  /** 0: the file has the order of the ids. 1: of the names. */
  readonly turned: number;
  /** 1: the number of the blocks in the file is there. */
  readonly whole: number;
  /** 1: this number is the answer. */
  readonly answer: Each;
  readonly bills: Readonly<Record<BillId, number>>;
  /** The rows of the question in the large table: the logarithm to the base 10. */
  readonly rows: number;
  /** 1: the number of these rows is the answer. */
  readonly limit: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the question of the person. */
  readonly own: number;
}

const note = (...shown: readonly NoteId[]) =>
  Object.fromEntries(NOTE_IDS.map((id) => [id, shown.includes(id) ? 1 : 0])) as Readonly<
    Record<NoteId, number>
  >;
const only = (key: Key | null): Each => ({
  id: key === "id" ? 1 : 0,
  name: key === "name" ? 1 : 0,
});

const START: Shot = {
  there: 1,
  shows: only(null),
  asks: only(null),
  read: only(null),
  gone: only(null),
  memory: 0,
  again: 0,
  listed: 0,
  list: 0,
  turned: 0,
  whole: 0,
  answer: only(null),
  bills: { whole: 0, index: 0, sorted: 0 },
  rows: 0,
  limit: 0,
  notes: note(),
  own: 0,
};

type Change = Partial<Shot>;

function filmFrom(start: Shot, changes: readonly (readonly [string, Change])[]): Film<Shot> {
  let now = start;
  return filmOf(
    changes.map(([name, change]) => {
      now = { ...now, notes: note(), ...change };
      return [name, now];
    }),
  );
}

/** The names of the six shots in which a question reads one row after the other. */
export const readsOf = (what: string): readonly string[] =>
  Array.from({ length: SIX }, (_, i) => `${what} ${i + 1}`);
const reading = (what: string, readAfter: (rows: number) => Each): readonly [string, Change][] =>
  readsOf(what).map((shot, i) => [shot, { read: readAfter(i + 1), memory: 1 }]);

export const FILM = filmFrom(START, [
  ["file", {}],
  ["ids", { shows: only("id") }],
  ["4 to 9", { asks: only("id") }],
  ...reading("id", (rows) => ({ id: rows, name: 0 })),
  ["2", { memory: 0, answer: only("id") }],

  ["names", { shows: { id: 1, name: 1 }, asks: only(null), answer: only(null) }],
  ["Bo to Gus", { asks: only("name") }],
  ...reading("name", (rows) => ({ id: SIX, name: rows })),
  ["6", { memory: 0, answer: only("name") }],
  ["4", { whole: 1 }],

  ["again", { again: 1 }],
  ["all", { again: 0 }],
  ["six ids", { asks: only("id"), answer: only("id") }],

  ["names away", { asks: only(null), answer: only(null), gone: only("name") }],
  ["names again", { asks: only("name"), read: { id: SIX, name: 0 } }],
  ["places", { listed: 1, gone: only(null) }],
  ["list", { list: 1 }],
  ...reading("sorted", (rows) => ({ id: SIX, name: rows })),
  ["3", { memory: 0, answer: only("name") }],

  [
    "million",
    { there: 0, answer: only(null), bills: { whole: 1, index: 0, sorted: 0 }, notes: note("size") },
  ],
  [
    "one",
    {
      read: only(null),
      listed: 0,
      list: 0,
      bills: { whole: 1, index: 1, sorted: 0 },
      notes: note("apart"),
    },
  ],
  ["limit", { rows: Math.log10(LIMIT), limit: 1, notes: note("apart") }],
  ["percent", { rows: Math.log10(PERCENT), limit: 0, notes: note("apart") }],
  ["less", { bills: { whole: 1, index: 1, sorted: 1 }, notes: note("gaps") }],

  ["back", { there: 1, bills: { whole: 0, index: 0, sorted: 0 } }],
  ["turned", { turned: 1 }],
  ["turned names", { read: { id: 0, name: SIX } }],
  ["3, not 6", { answer: only("name") }],
  ["turned ids", { asks: only("id"), answer: only(null) }],
  ["all ids", { read: { id: SIX, name: SIX } }],
  ["6, not 2", { answer: only("id") }],

  ["try", { own: 1 }],
]);
