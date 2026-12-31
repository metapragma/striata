/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { type Film, filmOf, lit } from "../../../math/film";
import { lengthOf } from "../../../math/range";
import { type Column, countOf, indexOn, otherOf, piecesOf, type Question } from "./grid";

/** The questions of the film. */
export const ASKS = ["one", "whole", "each", "both"] as const;
export type Ask = (typeof ASKS)[number];
export const ASKED: Readonly<Record<Ask, Question>> = {
  /** Tuesday at 10, 11 and 12. */
  one: { day: { from: 2, to: 2 }, hour: { from: 2, to: 4 } },
  /** All of Tuesday. */
  whole: { day: { from: 2, to: 2 }, hour: { from: 1, to: 6 } },
  /** Each day at 10. */
  each: { day: { from: 1, to: 5 }, hour: { from: 2, to: 2 } },
  /** Tuesday and Wednesday at 10, 11 and 12. So the two orders have different numbers. */
  both: { day: { from: 2, to: 3 }, hour: { from: 2, to: 4 } },
};

/** The number of the pieces that a question of the film has. */
export const piecesFor = (ask: Ask, first: Column): number =>
  piecesOf(indexOn(first), ASKED[ask]).length;

/** All rows of the groups that a question touches, in an index. */
export const groupRowsOf = (first: Column, question: Question): number =>
  lengthOf(question[first]) * countOf(otherOf(first));

/** The short texts below the picture. */
export const NOTES = {
  table: "Each row has one day and one hour.",
  level: "This line is the last level of a B-tree.",
  group: "Each day is one group, in the order of the hours.",
  piece: "A piece: wanted rows side by side in the index.",
  only: "We do not count the way from the index to the table.",
  price: "A jump costs more than to read the next row.",
  few: "But not if each jump goes over many thousand rows.",
  depends: "Which way is faster depends on the price of a jump.",
  rule: "The question has one hour, so the hour comes first.",
  hours: "Here it is one piece for each hour.",
  ranges: "For two ranges, both orders often have many pieces.",
  own: "Click the days and the hours, or change the index.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** 0: the rows of the index lie on the rows of the table. 1: they have the order of the index. */
  readonly laid: number;
  /** 0: the first column of the index is the day. 1: it is the hour. */
  readonly turned: number;
  /** 1: the picture is about this question now. */
  readonly asks: Readonly<Record<Ask, number>>;
  /** How many pieces of a question are found. One more: the number is the answer. */
  readonly found: Readonly<Record<Ask, number>>;
  /** 1: the rows of the question are bright in the index before a search finds them. */
  readonly known: number;
  /** 1: the pieces show, with their jumps. */
  readonly pieces: number;
  /** 1: the number of the pieces shows. */
  readonly counts: number;
  /** 1: the last question takes the other way: one jump, and then all rows of its groups. */
  readonly over: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the question of the person. */
  readonly own: number;
}

const none = lit(ASKS, []);
const START: Shot = {
  laid: 0,
  turned: 0,
  asks: none,
  found: none,
  known: 0,
  pieces: 1,
  counts: 1,
  over: 0,
  notes: lit(NOTE_IDS, []),
  own: 0,
};

type Change = Partial<Omit<Shot, "notes" | "found">> & {
  readonly note?: NoteId;
  /** These questions have all their pieces now, in the index that is in the picture. */
  readonly finds?: Ask;
  /** The search forgets all pieces. */
  readonly forgets?: true;
};

function filmFrom(start: Shot, changes: readonly (readonly [string, Change])[]): Film<Shot> {
  let now = start;
  return filmOf(
    changes.map(([name, { note, finds, forgets, ...change }]) => {
      now = { ...now, notes: lit(NOTE_IDS, note === undefined ? [] : [note]), ...change };
      if (forgets) {
        now = { ...now, found: none };
      }
      if (finds !== undefined) {
        const pieces = piecesFor(finds, now.turned === 1 ? "hour" : "day");
        now = { ...now, found: { ...now.found, [finds]: pieces + 1 } };
      }
      return [name, now];
    }),
  );
}

const asks = (ask: Ask): Change => ({ asks: lit(ASKS, [ask]) });

/**
 * A question comes, and then the search finds its pieces, one after the other. The scene goes to
 * the first shot of a step in a very short time, so a button of a step shows its question.
 */
export const FILM = filmFrom(START, [
  ["table", { note: "table" }],
  ["index", { laid: 1, note: "level" }],
  ["groups", { note: "group" }],

  ["one", asks("one")],
  ["one found", { finds: "one", note: "piece" }],
  ["whole", asks("whole")],
  ["whole found", { finds: "whole", note: "only" }],

  ["each", asks("each")],
  ["each found", { finds: "each", note: "piece" }],
  // The caption speaks about 365 days, so the number for 5 days goes.
  ["many", { counts: 0, note: "price" }],
  ["all", { note: "few" }],

  ["both", { ...asks("both"), counts: 1 }],
  ["both found", { finds: "both" }],
  ["over", { over: 1, note: "depends" }],

  // This question has its pieces from before. The lines of the other way go with their question.
  ["each again", asks("each")],
  // The rows go back to the table and then into the other order. The same rows stay bright.
  ["bright", { known: 1, pieces: 0 }],
  ["away", { laid: 0, counts: 0, over: 0 }],
  ["turned", { turned: 1, forgets: true }],
  ["other index", { laid: 1, pieces: 1, counts: 1 }],
  ["each in one", { finds: "each", known: 0 }],
  ["rule", { note: "rule" }],
  ["one again", asks("one")],
  ["one in three", { finds: "one", note: "hours" }],
  ["both again", asks("both")],
  ["both in three", { finds: "both", note: "hours" }],
  ["end", { note: "ranges" }],

  ["try", { own: 1, note: "own" }],
]);
