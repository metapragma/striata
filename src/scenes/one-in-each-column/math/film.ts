/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import { ALL_VALUES, SETTINGS } from "./columns";

/** Which value of which setting: the name of the setting and the word of the value. */
export type PickId = `${string} ${string}`;
export const PICK_IDS: readonly PickId[] = SETTINGS.flatMap(({ name }) =>
  ALL_VALUES.map((value): PickId => `${name} ${value}`),
);
/** The three columns, from the left. */
export const PLACES = [0, 1, 2] as const;
export type ColumnPlace = (typeof PLACES)[number];

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  wrong: ["There are 5 × 5 × 5 = 125 such functions,", "and most of them have a wrong value."],
  code: ["In TypeScript, T[K] is the type of setting K:", "get<K extends keyof T>(name: K): T[K]"],
  known: ["In TypeScript, this works only for a name", "that the compiler knows."],
  refused: ["A strict compiler refuses it,", "also if no run asks for sound."],
  depends: ["A type that depends on a value", "is a dependent type."],
  cards: [
    "Each card is one function. The red card",
    "is the function that you see in the columns.",
  ],
  second: ["The value must be in the column of the name.", "So its type depends on the name."],
  twice: ["Two columns have the same words,", "but wifi on is not sound on."],
  proof: ["n is even if it is 2 times a whole number.", "The proof is to write it this way."],
  rule: ["There are endless columns, so a rule picks:", "the proof for n + n is 2 × n."],
  own: ["Click a value to pick it.", "Click it again to remove it."],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** All numbers go from 0 to 1. */
export interface Shot {
  /** The values below the names. */
  readonly values: number;
  /** 1: all columns have the same type. 0: each column has its own values. */
  readonly common: number;
  /** The light of the three names. */
  readonly names: Readonly<Record<ColumnPlace, number>>;
  /** The picked values. Each has a line from its name. */
  readonly picks: Readonly<Record<PickId, number>>;
  /** 1: the columns are at the left, and the count has its place. */
  readonly aside: number;
  /** The size of each column, below it. */
  readonly sizes: number;
  /** The signs between the sizes. 0: times, 1: plus. */
  readonly plus: number;
  /** The result of the count. */
  readonly result: number;
  /** All functions, and all pairs, as small pictures. */
  readonly functions: number;
  readonly pairs: number;
  /** 1: the columns are statements with their proofs. */
  readonly statements: number;
  /** The picked proof of the first statement and of the last one. */
  readonly proofs: { readonly first: number; readonly last: number };
  /** 1: the statements are about the sums n + n, and the picked proofs of all of them. */
  readonly sums: number;
  readonly sumProofs: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person picks the values. */
  readonly free: number;
}

const names = (...places: readonly ColumnPlace[]) => ({ names: lit(PLACES, places) });
const picks = (...ids: readonly PickId[]) => ({ picks: lit(PICK_IDS, ids) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });

const START: Shot = {
  values: 0,
  common: 1,
  ...names(0, 1, 2),
  ...picks(),
  aside: 0,
  sizes: 0,
  plus: 0,
  result: 0,
  functions: 0,
  pairs: 0,
  statements: 0,
  proofs: { first: 0, last: 0 },
  sums: 0,
  sumProofs: 0,
  notes: forAll(NOTE_IDS, () => 0),
  free: 0,
};

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(START, { notes: lit(NOTE_IDS, []) }, [
    ["settings", {}],
    ["one type", { values: 1 }],
    ["picks", picks("wifi on", "size M", "sound off")],
    ["wrong", { ...picks("wifi on", "size on", "sound off"), ...names(1) }],
    ["125", { ...note("wrong") }],

    ["own columns", { common: 0, ...picks(), ...names(0, 1, 2) }],
    ["code", note("code")],
    ["pick wifi", { ...picks("wifi on"), ...names(0), ...note("known") }],
    ["pick size", { ...picks("wifi on", "size M"), ...names(1), ...note("known") }],
    ["no sound", { ...names(2), ...note("refused") }],
    ["pick sound", { ...picks("wifi on", "size M", "sound off"), ...names(2) }],
    ["function", { ...names(0, 1, 2), ...note("depends") }],

    ["sizes", { aside: 1, sizes: 1 }],
    ["12", { result: 1, functions: 1 }],
    ["cards", note("cards")],

    ["change", { ...picks("size M"), ...names(1), sizes: 0, result: 0, functions: 0 }],
    ["pair", note("second")],
    ["ask", {}],
    ["plus", { sizes: 1, plus: 1 }],
    ["7", { result: 1, pairs: 1 }],
    ["twice", { ...picks("wifi on", "sound on"), ...names(0, 2), ...note("twice") }],

    [
      "statements",
      { statements: 1, ...picks(), ...names(0, 1, 2), sizes: 0, result: 0, pairs: 0, plus: 0 },
    ],
    ["4 is even", { proofs: { first: 1, last: 0 }, ...names(0), ...note("proof") }],
    ["5 is not", { proofs: { first: 0, last: 0 }, ...names(1), ...note("proof") }],
    ["for all", { ...names(0, 1, 2), sizes: 1 }],
    ["0", { result: 1 }],
    ["there is", { plus: 1, result: 0, proofs: { first: 0, last: 1 }, ...names(2) }],
    ["2", { result: 1 }],
    ["rule", { proofs: { first: 0, last: 0 }, ...names(0, 1, 2), sizes: 0, result: 0, sums: 1 }],
    ["rule picks", { sumProofs: 1, ...note("rule") }],

    [
      "back",
      {
        statements: 0,
        sumProofs: 0,
        ...picks("wifi on", "size M"),
        ...names(0, 1, 2),
        sizes: 0,
        result: 0,
        plus: 0,
      },
    ],
    ["try", { sizes: 1, result: 1, functions: 1, free: 1, ...note("own") }],
  ]),
  (before, after, k) => ({
    ...mixAll(before, after, k),
    free: k < 1 ? before.free : after.free,
  }),
);
