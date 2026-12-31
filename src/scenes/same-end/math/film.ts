/** The shots of the film. */
import { filmOf, lit, shotsFrom } from "../../../math/film";

/** What the film compares: two orders of the steps of one term, or two terms with their ways. */
export const PAIRS = ["orders", "zigzag", "other", "ends"] as const;
export type PairId = (typeof PAIRS)[number];

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  step: ["Each box is a term, and each line is a step.", "Below it, there is less to calculate."],
  end: ["x is an unknown number, so nobody", "can calculate 10 + x."],
  two: ["A type checker asks this if types contain", "terms, for example the length of a list."],
  way: ["The way has two halves and goes up and down.", "A step up takes a calculation back."],
  up: ["2×2 is also 1×2×2, and 1×1×2×2,", "and so on, without an end."],
  fold: ["At a peak, the way turns down again.", "Each peak can fold to the term below it."],
  between: ["The way to the middle term and back", "is not needed."],
  down: ["The check goes down from both terms,", "and compares the two ends."],
  stops: ["Each step down leaves less to calculate."],
  keeps: ["So all terms on a way", "have the same end."],
  rule: ["6 + 4 + x becomes 6 + (4 + x), for any two", "numbers. The value stays the same."],
  change: ["x is an unknown number, so no step is left", "at 6 + (4 + x). It is a second end."],
  ends: ["The way goes over a peak, and below the peak", "is no other way."],
  lesson: ["The same end still means equal.", "Only the no can be wrong."],
  types: ["If a type has only one value, all its terms", "are equal, also with different ends."],
  /** The model gives this text: it depends on the choice of the person. */
  own: [],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** How many rows of steps below the first term are there, from 0 to 3. */
  readonly rows: number;
  /** 1: the first group has its second top. */
  readonly full: number;
  /** 1: the second group is there. */
  readonly second: number;
  /** 1: the new rule is there. */
  readonly rule: number;
  /** 1: the steps up from the tops show that they have no end. */
  readonly ups: number;
  /** 1: the two terms of this pair have their colors. */
  readonly pairs: Readonly<Record<PairId, number>>;
  /** How much of its two ways is there. */
  readonly ways: Readonly<Record<PairId, number>>;
  /** The way from peak to peak goes down: first the peaks, then the place between them, then to the end. */
  readonly fold: number;
  readonly between: number;
  readonly down: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the picture has the choice of the person. */
  readonly free: number;
}

const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const pairs = (...ids: readonly PairId[]) => ({ pairs: lit(PAIRS, ids) });
const START: Shot = {
  rows: 0,
  full: 0,
  second: 0,
  rule: 0,
  ups: 0,
  ...pairs(),
  ways: lit(PAIRS, []),
  fold: 0,
  between: 0,
  down: 0,
  notes: lit(NOTE_IDS, []),
  free: 0,
};

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(START, { notes: lit(NOTE_IDS, []) }, [
    ["start", {}],
    ["step", { rows: 1, ...note("step") }],
    ["end", { rows: 3, ...note("end") }],
    ["orders", { ...pairs("orders"), ways: lit(PAIRS, ["orders"]) }],

    ["two", { full: 1, ...pairs("zigzag"), ...note("two") }],
    ["way", { ways: lit(PAIRS, ["orders", "zigzag"]), ...note("way") }],
    ["up", { ups: 1, ...note("up") }],

    ["fold", { ups: 0, fold: 1, ...note("fold") }],
    ["between", { between: 1, ...note("between") }],
    ["down", { down: 1, ...note("down") }],
    ["stops", note("stops")],

    ["groups", { second: 1, ...pairs() }],
    ["ask", pairs("other")],
    ["other", { ways: lit(PAIRS, ["orders", "zigzag", "other"]) }],
    ["keeps", note("keeps")],

    ["rule", { rule: 1, ...pairs(), ...note("rule") }],
    ["change", { ...pairs("ends"), ...note("change") }],
    ["ends", { ways: lit(PAIRS, PAIRS), ...note("ends") }],
    ["lesson", note("lesson")],
    ["types", note("types")],

    ["try", { rule: 0, ...pairs(), free: 1, ...note("own") }],
  ]),
);
