/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment of rest, in the words of the
 * idea: the sum, and how many moves the machine has made. The places come from `draw.ts`.
 */
import { filmWith, shotsFrom } from "../../../math/film";
import { type Count, fits, movesOf, promisedOf, type Side, type Sum } from "./sum";

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  tiles: ["Each tile counts one item of a list.", "The type has the count, not the items."],
  check: ["The compiler checks this", "before the program runs."],
  name: ["n is an input, and the program", "is not running yet. So it has no value."],
  order: ["For example: the code joins a list", "with an empty list."],
  script: ["In TypeScript, a type Join that takes", "the first list apart has to wait, too."],
  refused: ["n was promised, so the compiler", "refuses the code."],
  last: ["There is no last number."],
  chain: ["From 0 to 1, from 1 to 2, and so on."],
  prove: ["We want to prove that n + 0 is n."],
  step: ["The step can use that it is true for n."],
  tool: ["Agda is a language with proofs.", "Its compiler checks each proof."],
  uses: ["The code must use the proof."],
  others: ["Lean has proofs, too. Agda, Rocq and Idris", "look at the first one."],
  own: ["Click a length at the top to change it."],
  words: ["Lean writes n + 1 for a tile and then n."],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;

export interface Shot {
  readonly sum: Sum;
  /** The moves that the machine has made. */
  readonly moves: number;
  /** The plus between the two lengths. */
  readonly plus: boolean;
  /** The two rows below: what comes out, and what the code promises. */
  readonly below: boolean;
  /** The machine is there and looks. */
  readonly machine: boolean;
  /** The sum that waits stands in the result. "n": the proof says that this sum is n. */
  readonly waits: "no" | "sum" | "n";
  /** The compiler compares the two rows below, part by part. */
  readonly compares: boolean;
  /** The lengths that the scene talks about. */
  readonly bright: readonly Side[];
  /** On the way to this shot, n gets a value: the cover goes, and its tiles were below it. */
  readonly opens: boolean;
  readonly note: NoteId | null;
  /** The person changes the picture. */
  readonly free: boolean;
}

const known = (tiles: number): Count => ({ tiles, cover: false });
/** The number n, with some tiles before it. */
const n = (tiles = 0): Count => ({ tiles, cover: true });
const sum = (first: Count, second: Count, looks: Side = "first"): Sum => ({ first, second, looks });

const START: Shot = {
  sum: sum(known(2), known(1)),
  moves: 0,
  plus: false,
  below: false,
  machine: false,
  waits: "no",
  compares: false,
  bright: [],
  opens: false,
  note: null,
  free: false,
};
/** These parts are there for one shot only. */
const ONCE = { bright: [], opens: false, note: null } as const;
/** Another sum: nothing has come out of it. */
const NEW = { moves: 0, machine: false, waits: "no", compares: false } as const;

const both = ["first", "second"] as const;

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["two lists", { bright: both, note: "tiles" }],
  ["plus", { plus: true, bright: both, note: "tiles" }],
  ["promise", { below: true, note: "check" }],
  ["look", { machine: true, bright: ["first"] }],
  ["one out", { moves: 1, bright: ["first"] }],
  ["two out", { moves: 2, bright: ["first"] }],
  ["empty", { bright: ["second"] }],
  ["whole", { moves: 3, bright: ["second"] }],
  ["three", { machine: false, compares: true }],

  ["name", { ...NEW, sum: sum(known(0), n()), note: "name" }],
  ["0 + n", { machine: true }],
  ["n out", { moves: 1 }],
  ["n is n", { machine: false, compares: true }],

  ["n first", { ...NEW, sum: sum(n(), known(0)), note: "order" }],
  ["ask", {}],
  ["not known", { machine: true }],
  ["waits", { waits: "sum", note: "script" }],
  ["not n", { note: "refused" }],

  [
    "value",
    { ...NEW, sum: sum(known(2), known(0)), machine: true, opens: true, bright: ["first"] },
  ],
  ["run 1", { moves: 1, bright: ["first"] }],
  ["run 2", { moves: 2, bright: ["first"] }],
  ["run end", { machine: false, moves: 3, compares: true }],
  ["value 0", { sum: sum(known(0), known(0)), moves: 1 }],
  ["value 1", { sum: sum(known(1), known(0)), moves: 2 }],
  ["value 3", { sum: sum(known(3), known(0)), moves: 4 }],
  ["each n", { note: "last" }],

  ["two parts", { ...NEW, sum: sum(n(), known(0)), note: "prove" }],
  ["start", { ...NEW, sum: sum(known(0), known(0)), machine: true }],
  ["start end", { machine: false, moves: 1, compares: true }],
  ["step from", { ...NEW, sum: sum(n(), known(0)) }],
  ["step", { sum: sum(n(1), known(0)), bright: ["first"] }],
  ["step look", { machine: true, bright: ["first"] }],
  ["step out", { moves: 1, bright: ["first"], waits: "sum" }],
  ["say", { machine: false, waits: "n", note: "step" }],
  ["if", { compares: true, note: "step" }],
  ["true", { note: "chain" }],
  ["proof", { note: "tool" }],
  ["passes", { note: "uses" }],

  ["Lean", { ...NEW, sum: sum(n(), known(0), "second"), machine: true, note: "others" }],
  ["Lean end", { moves: 1, compares: true }],
  ["Lean waits", { ...NEW, sum: sum(known(0), n(), "second"), machine: true, waits: "sum" }],

  ["back", { ...NEW, sum: sum(n(), known(2)), note: "own" }],
  ["try", { note: "own", bright: both, free: true }],
]);

/** Two shots, and the way between them. At a moment of rest, both are the same, and `k` is 0. */
export interface Moment {
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}
export const FILM = filmWith<Shot, Moment>(SHOTS, (before, after, k) => ({ before, after, k }));

/** A person can read a number in the order of Lean: "n + 1". The promise is in the caption only if the sum is done. */
const hasOrderOfLean = (sum: Sum): boolean =>
  sum.looks === "second" &&
  [sum.first, sum.second, ...(fits(sum) ? [promisedOf(sum)] : [])].some(
    ({ tiles, cover }) => cover && tiles > 0,
  );

/** The shot for the sum of the person: the machine has done all that it can do. */
export const shotFor = (shot: Shot, own: Sum): Shot => ({
  ...shot,
  sum: own,
  moves: movesOf(own),
  machine: true,
  waits: fits(own) ? "no" : "sum",
  compares: true,
  note: hasOrderOfLean(own) ? "words" : shot.note,
});
