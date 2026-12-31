/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import type { Night } from "./night";

export const NOTES = {
  name: "This is called write skew.",
  ask: "Many databases check both rows only if asked.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The questions. The picture has a row of pills with the answers for each one. */
export type Question = "both" | "stops" | "again";
export const QUESTIONS: readonly Question[] = ["both", "stops", "again"];

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** The number of a door shows, with its line of places in the plane. */
  readonly north: number;
  readonly south: number;
  /** 1: the two lines of places are bright. */
  readonly lines: number;
  /** The place of the start, and the sum of its two numbers. */
  readonly start: number;
  /** The sums of all places. */
  readonly sums: number;
  /** The edge of the rule. */
  readonly rule: number;
  /** The column with the numbers that Ben saw. */
  readonly saw: number;
  /** 1: this column is only about Ben. 0: Ada saw the same. */
  readonly onlyBen: number;
  /** 1: Ben has looked again. */
  readonly again: number;
  /** The plan of a person: an arrow from the place that the person saw to the one with one guard less. */
  readonly plan: { readonly ada: number; readonly ben: number };
  /** 1: the two changes are bright, each one alone, and not the place with both. */
  readonly alone: number;
  /** The write of a person: the row has its new number. */
  readonly wrote: { readonly ada: number; readonly ben: number };
  /** The frame around the rows that the check of Ben compares. 0 in `wide`: one row, 1: both rows. */
  readonly frame: number;
  readonly wide: number;
  /** 1: the picture says that this is a good end. */
  readonly right: number;
  readonly asks: Readonly<Record<Question, number>>;
  /** 1: the person can choose a start and a check. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const START: Shot = {
  north: 0,
  south: 0,
  lines: 1,
  start: 0,
  sums: 0,
  rule: 0,
  saw: 0,
  onlyBen: 0,
  again: 0,
  plan: { ada: 0, ben: 0 },
  alone: 0,
  wrote: { ada: 0, ben: 0 },
  frame: 0,
  wide: 0,
  right: 0,
  asks: lit(QUESTIONS, []),
  buttons: 0,
  notes: lit(NOTE_IDS, []),
};
const NOTHING = { ada: 0, ben: 0 } as const;
const BOTH = { ada: 1, ben: 1 } as const;
const ONLY_ADA = { ada: 1, ben: 0 } as const;

const asks = (question: Question) => lit(QUESTIONS, [question]);
const notes = (id: NoteId) => lit(NOTE_IDS, [id]);
/** A question and a note are there for one shot only. */
const ONCE = { asks: START.asks, notes: START.notes };

export const FILM = filmOf<Shot>([
  ["empty", START],
  ...shotsFrom<Shot>(START, ONCE, [
    ["north", { north: 1 }],
    ["south", { south: 1 }],
    ["four", { start: 1 }],
    ["sums", { sums: 1, lines: 0 }],
    ["rule", { rule: 1 }],

    ["both look", { saw: 1 }],
    ["Ada plans", { plan: ONLY_ADA }],
    ["Ben plans", { plan: BOTH }],
    ["ask both", { asks: asks("both") }],
    ["Ada is first", { wrote: ONLY_ADA }],
    ["both write", { wrote: BOTH, notes: notes("name") }],
    ["each alone", { alone: 1 }],
    ["old four", { alone: 0 }],

    ["next night", { wrote: NOTHING, onlyBen: 1 }],
    ["Ada writes", { wrote: ONLY_ADA }],
    ["one row", { frame: 1 }],
    ["ask stops", { asks: asks("stops") }],
    ["not stopped", {}],
    ["Ben writes", { wrote: BOTH, frame: 0 }],

    ["back", { wrote: ONLY_ADA, frame: 1 }],
    ["both rows", { wide: 1 }],
    ["refused", { plan: ONLY_ADA }],
    ["looks again", { again: 1, frame: 0 }],
    ["ask again", { asks: asks("again") }],
    ["only two", { plan: BOTH }],
    ["three stay", { plan: ONLY_ADA, right: 1, notes: notes("ask") }],

    ["last night", { plan: NOTHING, wrote: NOTHING, right: 0, again: 0 }],
    ["try", { plan: BOTH, wrote: BOTH, buttons: 1 }],
  ]),
]);

/** The last step: the end of a night that the person chooses. */
export function tried(night: Night, isGood: boolean): Shot {
  const went = { ada: night.ada ? 1 : 0, ben: night.ben ? 1 : 0 };
  return {
    ...FILM.at(shotOf("try")),
    plan: went,
    wrote: went,
    again: night.refused ? 1 : 0,
    right: isGood ? 1 : 0,
  };
}

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
