/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { forgets, type Has, judge, RULES, type Rule } from "./program";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  spread: ["“...x” gives all fields of x,", "and “id: 1” then sets one."],
  needs: ["This type needs a city,", "and no other field."],
  unseen: ["The code of setId", "does not say “city” or “size”."],
  order: ["The order of the rows", "has no meaning."],
  extra: ["TypeScript allows extra fields in a variable,", "but it also needs the city."],
  maybe: ["“Not known”: there can be other fields,", "or none."],
  running: ["The program still has these fields.", "Only the type does not say it."],
  typescript: [
    "In TypeScript, R is Omit<T, “id”>. With only T,",
    "the old type of the id also stays.",
  ],
  row: ["In the books, R is a row variable.", "It never has an id."],
  memory: ["How the program finds the fields", "in memory is another question."],
  check: ["Without this check, the program", "crashes: there is no id to trim."],
  stack: ["A stack has an order, and no names.", "Only the rest is the same idea."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The code: a function that sets `id`, one that also reads it, and one that works on a stack. */
export const HEADS = ["set", "read", "add"] as const;
export type Head = (typeof HEADS)[number];

/** What the compiler says about a call. */
export const SAYS = {
  fits: "fits",
  error: "type error",
  noCity: "“.city” is an error",
  noSize: "“.size” is an error",
  city: "“.city” is a text",
  size: "“.size” is an int",
  forgets: "fits, but it forgets",
} as const;
export type SayId = keyof typeof SAYS;
export const SAY_IDS = Object.keys(SAYS) as readonly SayId[];

/** The parts of the picture: the type of the function, and the two calls. */
export const PARTS = ["type", "first", "second"] as const;
export type PartId = (typeof PARTS)[number];

type Both<Value> = readonly [first: Value, second: Value];

/** All numbers go from 0 to 1, if there is no other word. */
export interface Shot {
  readonly head: Readonly<Record<Head, number>>;
  /** The record that goes into each call, and how far its output is out. */
  readonly calls: Both<number>;
  readonly done: Both<number>;
  /** The lines from the fields that stay as they are. */
  readonly keep: number;
  /** 0: the values. 1: their types. */
  readonly types: number;
  /** A place for each absent field, the row for all other names, and the word "absent" in each place. */
  readonly places: number;
  readonly others: number;
  readonly absent: number;
  /** The type of the function. */
  readonly form: Readonly<Record<Rule, number>>;
  /** What the call has and the type does not allow is bright. */
  readonly clash: Both<number>;
  /** The compiler gives no output. */
  readonly refused: Both<number>;
  /** The compiler knows only the `id` of the output. */
  readonly lost: number;
  /** All other fields of each call are below one closed tile, and then this tile is open. */
  readonly closed: number;
  readonly open: Both<number>;
  /** The words "any type, or absent" are bright. */
  readonly input: number;
  /** The function also reads `id`. */
  readonly reads: number;
  /** The records are stacks now. */
  readonly stack: number;
  readonly says: Both<Readonly<Record<SayId, number>>>;
  readonly bright: Readonly<Record<PartId, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  readonly answer: number;
  readonly ask: number;
  /** 1: the person changes the records and the type. */
  readonly free: number;
}

const form = (...ids: readonly Rule[]) => ({ form: lit(RULES, ids) });
const head = (id: Head) => ({ head: lit(HEADS, [id]) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const say = (id: SayId | null) => lit(SAY_IDS, id === null ? [] : [id]);
const says = (first: SayId | null, second: SayId | null) => ({
  says: [say(first), say(second)] as const,
});
const QUIET = says(null, null);
const bright = (...ids: readonly PartId[]) => ({ bright: lit(PARTS, ids) });
const ALL = bright(...PARTS);
const CALLS = bright("first", "second");

const FIRST: Shot = {
  ...head("set"),
  calls: [0, 0],
  done: [0, 0],
  keep: 0,
  types: 0,
  places: 0,
  others: 0,
  absent: 0,
  ...form(),
  clash: [0, 0],
  refused: [0, 0],
  lost: 0,
  closed: 0,
  open: [0, 0],
  input: 0,
  reads: 0,
  stack: 0,
  ...QUIET,
  ...ALL,
  notes: lit(NOTE_IDS, []),
  answer: 0,
  ask: 0,
  free: 0,
};
const ONCE = { notes: forAll(NOTE_IDS, () => 0), ask: 0, answer: 0, input: 0 };

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(FIRST, ONCE, [
    ["code", note("spread")],
    ["first", { calls: [1, 0] }],
    ["first out", { done: [1, 0] }],
    ["second", { calls: [1, 1], ...bright("second") }],
    ["second out", { done: [1, 1] }],
    ["keep", { keep: 1, ...CALLS, ...note("unseen") }],

    ["types", { types: 1 }],
    ["absent", { places: 1, absent: 1 }],
    ["others", { others: 1, ...note("order") }],

    ["exact", { absent: 0, ...form("exact"), ...bright("type") }],
    ["fits", { ...says("fits", null), ...bright("type", "first") }],
    [
      "refused",
      {
        clash: [0, 1],
        refused: [0, 1],
        ...bright("type", "second"),
        ...says("fits", "error"),
        ...note("needs"),
      },
    ],
    ["runs", { refused: [0, 0], ...bright("second"), ...note("extra") }],

    ["loose", { ...form("loose"), clash: [0, 0], ...bright("type"), ...QUIET, ...note("maybe") }],
    ["both fit", { ...says("fits", "fits"), ...ALL }],
    ["lost", { lost: 1, ...CALLS, ...note("running") }],
    ["no read", says("noCity", "noSize")],

    ["ask", { ...QUIET, ...bright("type"), ask: 1 }],
    ["rest", { ...form("rest"), lost: 0, closed: 1, ...bright("type"), ...note("typescript") }],
    ["row", { ...ALL, ...note("row") }],
    ["open first", { open: [1, 0], ...bright("first") }],
    ["open second", { open: [1, 1], ...bright("second") }],
    ["kept", { ...says("city", "size"), ...CALLS, ...note("memory") }],
    ["answer", { ...QUIET, ...ALL, answer: 1 }],

    ["any id", { input: 1, ...bright("type") }],
    ["read", { ...head("read"), reads: 1, refused: [1, 0] }],
    [
      "needs id",
      { clash: [1, 0], ...bright("type", "first"), ...says("error", "fits"), ...note("check") },
    ],

    [
      "stack",
      { ...head("add"), ...bright("type"), stack: 1, clash: [0, 0], refused: [0, 0], ...QUIET },
    ],
    ["below", { ...ALL, ...note("stack") }],

    ["try", { ...head("set"), reads: 0, stack: 0, ...says("fits", "fits"), free: 1 }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The records of the two calls in the steps. */
export const FIRST_CALLS: Both<Has> = [
  { id: false, city: true, size: false },
  { id: true, city: false, size: true },
];
export const FIRST_RULE: Rule = "rest";

/** The picture of a type and two records of the person in the last step. */
export function tried(rule: Rule, calls: Both<Has>): Shot {
  const each = <Value>(value: (has: Has) => Value): Both<Value> => [
    value(calls[0]),
    value(calls[1]),
  ];
  const isError = each((has): number => (judge(rule, has).clashes.length > 0 ? 1 : 0));
  return {
    ...FILM.at(shotOf("try")),
    ...form(rule),
    clash: isError,
    refused: isError,
    lost: rule === "loose" ? 1 : 0,
    closed: rule === "rest" ? 1 : 0,
    says: each((has) =>
      say(judge(rule, has).clashes.length > 0 ? "error" : forgets(rule, has) ? "forgets" : "fits"),
    ),
  };
}
