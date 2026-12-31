/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { clamp, mixAll } from "../../../math/motion";
import { LEFT_NODES, NODES, type NodeId, type Right } from "./types";

/** The right types of the film. The left type is always the same. */
export const CASES = {
  first: { a: "Z", b: "Z", c: "int" },
  bool: { a: "Z", b: "bool", c: "int" },
  function: { a: "Z", b: "Z", c: "function" },
} as const satisfies Record<string, Right>;
export type CaseId = keyof typeof CASES;
export const CASE_IDS = Object.keys(CASES) as readonly CaseId[];

/** The equations have the numbers 0 to 4. The first one is given, and the others follow from it. */
export const EQUATIONS = [0, 1, 2, 3, 4] as const;
export type EquationNumber = (typeof EQUATIONS)[number];

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  lines: ["The left line goes to the input,", "and the right line goes to the result."],
  unknown: ["X and Y stand for types. A compiler", "often does not know them at the start."],
  same: ["Y is one type. So it is here only once,", "and each use is a line to it."],
  known: ["int is a type that we know: whole numbers.", "Z is one more unknown type."],
  subtypes: ["There are no subtypes here.", "With subtypes, less than equal is enough."],
  frame: ["Types that touch in one frame are equal."],
  name: ["This way to make two types equal", "has the name unification."],
  error: ["The compiler then says that the types", "do not match."],
  endless: ["Z would be Z → Z. This would be", "(Z → Z) → (Z → Z), and so on."],
  refused: ["So most compilers refuse it."],
  own: ["Click a type at the upper right", "to change it."],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** All numbers go from 0 to 1, if there is no other word. */
export interface Shot {
  /** The function above the left type. */
  readonly above: number;
  /** How well each right type shows. */
  readonly cases: Readonly<Record<CaseId, number>>;
  /** How many equations the picture has used, from 0 to 5. */
  readonly joined: number;
  /** 1: the two types are apart again. */
  readonly apart: number;
  /** The sign "=" between two tiles that must join. */
  readonly signs: Readonly<Record<EquationNumber, number>>;
  readonly bright: Readonly<Record<NodeId, number>>;
  /** What the equation says, in cream. */
  readonly answer: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** The ground below the places of the right type that a person can change. */
  readonly grounds: number;
  /** 1: the person changes the right type. */
  readonly free: number;
}

const only = (id: CaseId | null) => ({
  cases: forAll(CASE_IDS, (other) => (other === id ? 1 : 0)),
});
const signs = (...numbers: readonly EquationNumber[]) => ({ signs: lit(EQUATIONS, numbers) });
const bright = (...ids: readonly NodeId[]) => ({ bright: lit(NODES, ids) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const ALL = bright(...NODES);
const RIGHT = bright(...NODES.filter((id) => !LEFT_NODES.includes(id)));

const START: Shot = {
  above: 0,
  ...only(null),
  joined: 0,
  apart: 0,
  ...signs(),
  ...ALL,
  answer: 0,
  notes: lit(NOTE_IDS, ["lines"]),
  grounds: 0,
  free: 0,
};
/** The two types leave each other. Then a new right type comes. */
const APART = { apart: 1, answer: 0, ...ALL };
const again = (id: CaseId) => ({ ...only(id), apart: 0, joined: 0 });

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(START, { notes: lit(NOTE_IDS, []), ...signs() }, [
    ["function", note("lines")],
    ["unknown", note("unknown")],
    ["above", { above: 1 }],
    ["one Y", { ...bright("Y"), ...note("same") }],

    ["right", { ...only("first"), ...RIGHT, ...note("known") }],
    ["given", ALL],
    ["equal", { ...bright("left top", "right top"), ...signs(0), ...note("subtypes") }],

    ["tops", { joined: 1, ...note("frame") }],
    ["equal inputs", { ...bright("left input", "right input"), ...signs(1) }],
    ["equal results", { ...bright("left input", "right input", "Y", "c"), ...signs(1, 4) }],
    ["inputs", { ...bright("left input", "right input"), joined: 2, ...signs(4) }],
    ["inner inputs", { ...bright("X", "Z"), ...signs(2, 4) }],
    ["inner results", { ...bright("X", "Z", "Y", "c"), ...signs(2, 3, 4) }],

    ["X", { joined: 3, ...signs(3, 4) }],
    ["Y", { joined: 4, ...signs(4) }],
    ["int", { joined: 5 }],
    ["answer", { ...ALL, answer: 1 }],
    ["name", note("name")],

    ["apart", APART],
    ["bool", { ...again("bool"), ...bright("b") }],
    ["Y is bool", { ...bright("Y", "b"), joined: 4 }],
    ["Y and int", { ...bright("Y", "b", "c"), ...signs(4) }],
    ["Y is int", { joined: 5 }],
    ["no type", { answer: 1, ...note("error") }],

    ["apart again", APART],
    ["result", { ...again("function"), ...bright("c") }],
    ["Y is Z", { ...bright("Z", "Y"), joined: 4 }],
    ["Y and a function", { ...bright("Z", "Y", "c"), ...signs(4) }],
    ["Y is a function", { joined: 5 }],
    ["ring", { answer: 1 }],
    ["endless", note("endless")],
    ["refused", note("refused")],

    ["apart for you", APART],
    ["first again", { ...again("first"), ...ALL }],
    ["try", { joined: 5, answer: 1, grounds: 1, free: 1, ...note("own") }],
  ]),
  (before, after, k) => {
    // Two types that are apart again are at their first place, and a new motion starts there.
    const a = before.apart === 1 ? { ...before, apart: 0, joined: 0 } : before;
    const mixed = mixAll(a, after, k);
    return {
      ...mixed,
      joined: clamp(mixed.joined, 0, EQUATIONS.length),
      free: k < 1 ? before.free : after.free,
    };
  },
);
