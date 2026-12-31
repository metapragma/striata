/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import type { Known, Program, Rule, Value } from "./program";
import { judge, typeOf } from "./program";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  print: ["log prints y, and gives x back.", "print takes a value of any type."],
  captured: ["x comes from f. It is 5", "in both calls."],
  letters: ["X is the type of x,", "and Y is the type of y."],
  union: ["This language has no type", "for “int or text”."],
  runs: ["Each call prints its own y."],
  place: ["One copy for each place in the code,", "also if it runs many times."],
  name: ["OCaml writes “let log = ...”. So the name", "for this is let-polymorphism."],
  given: ["log gives x back, so its result", "has the type X."],
  value: ["The program runs with x = 5,", "and log gives this x back."],
  found: ["In OCaml, you can leave them out:", "the compiler finds them."],
  both: ["With <X, Y> at log, TypeScript says:", "two different types have the name X."],
  cell: ["log is a function, so copies are safe.", "With a variable that changes, they are not."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The parts of the picture that can be bright: the definition, its two uses, and the type of `x`. */
export const PARTS = ["log", "uses", "outer"] as const;
export type PartId = (typeof PARTS)[number];

/** All numbers go from 0 to 1, if there is no other word. */
export interface Shot {
  /** The two uses in the code. */
  readonly uses: number;
  /** The code has the letters of TypeScript. */
  readonly letters: number;
  /** `trim` is around the first use. */
  readonly trim: number;
  /** The values of the two calls, the value of `x`, and the lines to it. */
  readonly ys: number;
  readonly x: number;
  /** The types: X and Y, then the arrow of the type of `log`, and the box around what belongs only to `log`. */
  readonly types: number;
  readonly arrow: number;
  readonly box: number;
  /** The types of the two values. */
  readonly known: readonly [first: number, second: number];
  /** How far the one block goes down from Y: over the type of the first value, and of the second one. */
  readonly shared: number;
  /** Each use gets its own box, and then its own Y is equal to the type of its value. */
  readonly copy: number;
  readonly joined: number;
  /** The type of the 5 in `f(5)`: the tile int in the row of this call, and its way up to X. */
  readonly call: number;
  readonly int: number;
  /** `trim` needs a text: the tile in the row of `trim`, and its way up to the one X. */
  readonly need: number;
  readonly up: number;
  /** Each use gets its own X, too, and then the X of the first use is equal to text. */
  readonly copyOuter: number;
  readonly joinedOuter: number;
  /** The two known types that do not fit are bright. */
  readonly ownFails: number;
  readonly outerFails: number;
  /** The value 5, and its way from `x` to `trim`. */
  readonly value: number;
  readonly run: number;
  readonly bright: Readonly<Record<PartId, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  readonly answer: number;
  readonly ask: number;
  /** 1: the person changes the rule and the code. */
  readonly free: number;
}

const bright = (...ids: readonly PartId[]) => ({ bright: lit(PARTS, ids) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const ALL = bright(...PARTS);

const FIRST: Shot = {
  uses: 0,
  letters: 0,
  trim: 0,
  ys: 0,
  x: 0,
  types: 0,
  arrow: 0,
  box: 0,
  known: [0, 0],
  shared: 0,
  copy: 0,
  joined: 0,
  call: 0,
  int: 0,
  need: 0,
  up: 0,
  copyOuter: 0,
  joinedOuter: 0,
  ownFails: 0,
  outerFails: 0,
  value: 0,
  run: 0,
  ...ALL,
  notes: lit(NOTE_IDS, ["print"]),
  answer: 0,
  ask: 0,
  free: 0,
};
const ONCE = { notes: lit(NOTE_IDS, []), ask: 0 };

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(FIRST, ONCE, [
    ["code", note("print")],
    ["uses", { uses: 1 }],
    ["own y", { ys: 1 }],
    ["one x", { x: 1, ...note("captured") }],

    ["types", { ys: 0, x: 0, types: 1, ...note("letters") }],
    ["function", { arrow: 1 }],
    ["box", { box: 1 }],

    ["one for all", bright("log")],
    ["int", { known: [1, 0], shared: 1 }],
    ["text", { known: [1, 1], shared: 2 }],
    ["no type", { ownFails: 1, ...note("union") }],
    ["runs", note("runs")],

    ["apart", { shared: 0, ownFails: 0, ...ALL }],
    ["ask", { ask: 1 }],
    ["copy", { copy: 1, ...note("place") }],
    ["joined", { joined: 1, ...bright("uses") }],
    ["one outer", { ...bright("outer"), ...note("name") }],
    ["answer", { ...ALL, answer: 1 }],

    ["trim", { trim: 1, need: 1, answer: 0, ...bright("outer"), ...note("given") }],
    ["x is text", { up: 1 }],
    ["call", { call: 1 }],
    ["x is int", { int: 1 }],
    ["outer fails", { outerFails: 1 }],
    // The compiler comes to the call of `f` last, so X is still open while the uses copy it.
    ["copy all", { up: 0, int: 0, outerFails: 0, copyOuter: 1 }],
    ["all fits", { joinedOuter: 1, int: 1 }],
    ["crash", { value: 1, run: 1, ...note("value") }],
    // The value goes first. Then the types can go back.
    ["ended", { value: 0 }],

    [
      "letters",
      {
        letters: 1,
        ...{ trim: 0, need: 0, call: 0, copyOuter: 0, joinedOuter: 0 },
        ...ALL,
        ...note("found"),
      },
    ],
    ["letter Y", { ...bright("uses"), ...note("both") }],
    ["letter X", { ...bright("outer"), ...note("cell") }],

    ["try", { letters: 0, call: 1, ...ALL, free: 1 }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The picture of a rule and a program of the person in the last step. */
export function tried(rule: Rule, program: Program): Shot {
  const { ownFails, outerFails } = judge(rule, program);
  const trim = program.trim ? 1 : 0;
  const copy = rule === "share" ? 0 : 1;
  const copyOuter = rule === "all" ? 1 : 0;
  return {
    ...FILM.at(shotOf("try")),
    trim,
    need: trim,
    up: 1 - copyOuter,
    shared: 2 * (1 - copy),
    copy,
    joined: copy,
    copyOuter,
    joinedOuter: copyOuter * trim,
    value: copyOuter * trim,
    run: copyOuter * trim,
    ownFails: ownFails ? 1 : 0,
    outerFails: outerFails ? 1 : 0,
  };
}

/** The types of the two values. */
export const typesOf = ({ values }: Program): readonly [Known, Known] => {
  const [first, second]: readonly [Value, Value] = values;
  return [typeOf(first), typeOf(second)];
};
export const FIRST_PROGRAM: Program = { values: ["1", '"a"'], trim: false };
