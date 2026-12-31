/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { mixAll, within } from "../../../math/motion";
import { VALUES, type ValuesId } from "./wires";

export const VALUE_IDS = Object.keys(VALUES) as readonly ValuesId[];

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  code: ["As code:", "function f<T>(a: T, b: T): [T, T]"],
  blind: ["It cannot compare the two values,", "and it cannot ask for their type."],
  stops: ["It can also stop with an error or never end.", "Then there is no result."],
  larger: ["It returns the larger number", "two times."],
  different: ["The two values of this test", "must be different."],
  borrowed: [
    "So a type can make a function give back",
    "what it borrowed, for example a register.",
  ],
  name: ["Results come only from the inputs, for each T.", "This rule has the name parametricity."],
  limit: ["For example, Java and TypeScript. Java also has", "null. There, the rule can fail."],
  own: ["Click a result to change its wire.", "Click an input for other values."],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** All numbers go from 0 to 1. */
export interface Shot {
  /** The cards outside of the function. */
  readonly cards: number;
  /** The two places for the results. */
  readonly places: number;
  /** Which two values go in. */
  readonly values: Readonly<Record<ValuesId, number>>;
  /** The light of the inputs and of the places in the function. */
  readonly bright: { readonly inputs: number; readonly places: number };
  /** How much of the two wires of the first function is there. */
  readonly wires: { readonly upper: number; readonly lower: number };
  /** The way of the values. 0: outside, `IN`: in the function, 1: the results are outside. */
  readonly run: number;
  /** How well the values on their way show. */
  readonly shown: number;
  /** The results are the answer to the question. */
  readonly answer: number;
  /** The first function goes to its place among the four. */
  readonly small: number;
  /** The other three functions come. */
  readonly others: number;
  /** The numbers beside the four functions, and how many functions there are. */
  readonly numbers: number;
  readonly count: number;
  /** The four functions go, and the second function comes. */
  readonly next: number;
  /** The second function is closed. */
  readonly closed: number;
  /** The second function is only for whole numbers. */
  readonly int: number;
  /** How much of the two wires of the second function is there. */
  readonly reach: number;
  /** The two wires of the second function. 0: from the lower input, 1: from the upper one. */
  readonly turn: number;
  /** The second function has only one input and one result. */
  readonly single: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person changes the wires and the values. */
  readonly free: number;
}

/** At this place of `run`, both values are in the function. */
export const IN = 0.25;

const values = (id: ValuesId) => ({ values: lit(VALUE_IDS, [id]) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const light = (...ids: readonly ("inputs" | "places")[]) => ({
  bright: lit(["inputs", "places"] as const, ids),
});

const START: Shot = {
  cards: 1,
  places: 0,
  ...values("animals"),
  ...light(),
  wires: { upper: 0, lower: 0 },
  run: 0,
  shown: 1,
  answer: 0,
  small: 0,
  others: 0,
  numbers: 0,
  count: 0,
  next: 0,
  closed: 0,
  int: 0,
  reach: 1,
  turn: 0,
  single: 0,
  notes: forAll(NOTE_IDS, () => 0),
  free: 0,
};

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(START, { notes: lit(NOTE_IDS, []), ...light() }, [
    ["two", {}],
    ["type", { ...light("inputs"), ...note("code") }],
    ["places", { places: 1, ...light("places"), ...note("code") }],
    ["in", { run: IN, ...note("blind") }],

    ["where", light("places")],
    ["upper wire", { wires: { upper: 1, lower: 0 } }],
    ["lower wire", { wires: { upper: 1, lower: 1 } }],
    ["swapped", { run: 1 }],

    ["again", { run: 0, cards: 0, small: 1 }],
    ["four", { others: 1 }],
    ["count", { count: 1, ...note("stops") }],
    ["numbers", { numbers: 1 }],
    ["one test", note("different")],

    ["closed", { next: 1, closed: 1, count: 0, numbers: 0, cards: 1, ...values("small") }],
    ["2 and 2", { run: 1 }],
    ["ask", { run: 0, ...values("large") }],
    ["open", { closed: 0 }],
    ["3 and 3", { run: 1, answer: 1 }],
    ["dog and dog", { answer: 0, ...values("animals") }],

    ["int", { run: 0, int: 1, reach: 0, ...values("small"), ...note("larger") }],
    ["wires of 2", { reach: 1, ...note("larger") }],
    ["also 2 and 2", { run: 1, ...note("larger") }],
    ["9 and 3", { run: 0, ...values("large"), ...note("larger") }],
    ["other wires", { turn: 1, ...note("larger") }],
    ["9 and 9", { run: 1, ...note("larger") }],

    ["one", { run: 0, int: 0, single: 1, ...values("key") }],
    ["same key", { run: 1 }],
    ["borrowed", note("borrowed")],
    ["name", note("name")],
    ["limit", note("limit")],

    ["two again", { run: 0, single: 0, ...values("animals") }],
    ["try", { run: 1, free: 1, ...note("own") }],
  ]),
  (before, after, k) => {
    const mixed = mixAll(before, after, k);
    // Results do not go back into the function. They become weak, and the next values start outside.
    const ends = before.run === 1 && after.run === 0 && k < 1;
    return {
      ...mixed,
      ...(ends ? { run: 1, shown: 1 - within(k, 0, 0.45) } : {}),
      free: k < 1 ? before.free : after.free,
    };
  },
);
