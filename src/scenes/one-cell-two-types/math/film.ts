/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { judge, type Program, type Rule } from "./program";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  unknown: ["X stands for the type", "of the elements."],
  trim: ["trim takes a text, and removes", "the spaces at its ends."],
  uses: ["For a function, this works well.", "Now we try it with a list."],
  map: ["map gives each element", "of the list to trim."],
  apart: ["No 5 can go from line 2", "to line 3."],
  typescript: ["TypeScript finds this error, too:", "in line 3, the list has the type number[]."],
  form: ["A function: each use copies the type.", "A list that can change: one type for all."],
  half: ["half takes a number,", "and gives half of it."],
  languages: ["Languages like OCaml and Standard ML", "work this way."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The two columns of the picture. */
export const COLUMNS = ["types", "lists"] as const;
export type Column = (typeof COLUMNS)[number];

/** All numbers go from 0 to 1, if there is no other word. */
export interface Shot {
  /** The lines of the code. */
  readonly lines: readonly [number, number, number];
  /** Line 1 is a function, and the uses call it. */
  readonly function: number;
  /** Only line 1 decides, so the other lines are quiet. */
  readonly decides: number;

  /** The unknown type of line 1, and the types that line 2 and line 3 need. */
  readonly x: number;
  readonly needs: readonly [number, number];
  /** Each use gets its own copy of X. Then this copy is the type that the use needs. */
  readonly copy: number;
  readonly joined: number;
  /** The one X goes down over all lines. */
  readonly one: number;

  /** The list of line 1. */
  readonly made: number;
  /** How many more lines have the same list: 0 to 2. */
  readonly down: number;
  /** Line 1 is a function, so it makes no list. */
  readonly none: number;
  /** Line 2 and line 3 have their own lists. */
  readonly own: number;
  /** 1: line 2 puts a value into the list. 0: it only reads the list. */
  readonly puts: number;
  /** Nobody knows yet what line 3 finds. */
  readonly unknown: number;

  /** The value of line 2 goes into the list. */
  readonly enter: number;
  /** The value comes out of the list in line 3: its tile, and its way to `trim`. */
  readonly five: number;
  readonly leave: number;

  /** One X cannot be two types. */
  readonly typeFails: number;
  /** `trim` gets a value that is not a text. */
  readonly crash: number;
  /** What the compiler says, and how the program runs. */
  readonly checked: number;
  readonly ran: number;

  readonly bright: Readonly<Record<Column, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  readonly answer: number;
  readonly ask: number;
  /** 1: the person changes the program and the rule. */
  readonly free: number;
}

const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const bright = (...columns: readonly Column[]) => ({ bright: lit(COLUMNS, columns) });
const ALL = bright(...COLUMNS);

const START: Shot = {
  lines: [1, 0, 0],
  function: 0,
  decides: 0,
  x: 0,
  needs: [0, 0],
  copy: 0,
  joined: 0,
  one: 0,
  made: 1,
  down: 0,
  none: 0,
  own: 0,
  puts: 1,
  unknown: 0,
  enter: 0,
  five: 0,
  leave: 0,
  typeFails: 0,
  crash: 0,
  checked: 0,
  ran: 0,
  ...ALL,
  notes: lit(NOTE_IDS, []),
  answer: 0,
  ask: 0,
  free: 0,
};
const ONCE = { notes: lit(NOTE_IDS, []), answer: 0, ask: 0, unknown: 0 };

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(START, ONCE, [
    ["list", {}],
    ["x", { x: 1, ...note("unknown") }],
    ["line 2", { lines: [1, 1, 0], needs: [1, 0] }],
    ["line 3", { lines: [1, 1, 1], needs: [1, 1], ...note("trim") }],

    ["copy", { copy: 1, ...bright("types") }],
    ["joined", { joined: 1, ...note("uses") }],
    ["fits", { checked: 1 }],
    ["reach", { down: 1, ...ALL }],
    ["enter", { enter: 1 }],
    ["ask", { ask: 1, unknown: 1 }],
    ["find", { down: 2 }],
    ["leave", { five: 1, leave: 1, ...note("map") }],
    ["crash", { crash: 1, ran: 1 }],
    ["two types", {}],
    ["answer", { answer: 1 }],

    // The value goes first. Then the list can go back.
    ["ended", { five: 0, crash: 0, checked: 0, ran: 0 }],
    ["function", { function: 1, made: 0, down: 0, none: 1, leave: 0, ...bright("lists") }],
    ["own lists", { own: 1, enter: 0 }],
    ["own enter", { enter: 1 }],
    ["own find", { ran: 1 }],
    ["safe", { checked: 1, ...ALL, ...note("apart") }],

    ["one list", { function: 0, none: 0, own: 0, made: 1, down: 2, checked: 0, ran: 0 }],
    ["back", { joined: 0, copy: 0 }],
    ["one type", { one: 1 }],
    ["error", { typeFails: 1, checked: 1, ...bright("types") }],
    ["before", { ran: 1, ...note("typescript") }],
    ["choose", { typeFails: 0, checked: 0, ran: 0 }],
    ["rule", { decides: 1, ...bright(), ...note("form") }],
    ["reads", { decides: 0, puts: 0, ...bright("lists"), ...note("half") }],
    ["refused", { typeFails: 1, checked: 1, ran: 1, ...bright("types"), ...note("languages") }],

    ["again", { puts: 1, ran: 0 }],
    ["try", { ran: 1, free: 1 }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The picture of a rule and a program of the person in the last step. */
export function tried(rule: Rule, program: Program): Shot {
  const { fits, crashes } = judge(rule, program);
  const [isEach, isFunction] = [rule === "each" ? 1 : 0, program.isFunction ? 1 : 0];
  const isCrash = fits && crashes ? 1 : 0;
  return {
    ...FILM.at(shotOf("try")),
    function: isFunction,
    copy: isEach,
    joined: isEach,
    one: 1 - isEach,
    made: 1 - isFunction,
    down: 2 * (1 - isFunction),
    none: isFunction,
    own: isFunction,
    five: isCrash,
    leave: isCrash,
    crash: isCrash,
    typeFails: fits ? 0 : 1,
    // If the compiler finds an error, the program does not run.
    ...(fits ? ALL : bright("types")),
  };
}

/** The rule and the program of the picture in a shot, before the person changes them. */
export const shownIn = (shot: Shot, first: Program): { rule: Rule; program: Program } => ({
  rule: shot.one > 0 ? "one" : "each",
  program: { ...first, isFunction: shot.function > 0.5, puts: shot.puts > 0.5 },
});
