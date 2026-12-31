/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { AWAY, type Reach, reachBetween, THERE } from "../../../math/cards";
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { mixAll, smooth } from "../../../math/motion";
import { after, FENCE, isIn, type Point, ROW, type SetName, START, STEPS, stepsOut } from "./board";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  same: ["They are the same three steps", "at each point of the board."],
  choices: ["It has three choices at each step. It can", "come to the large points on its way."],
  back: ["The board has no end. A run can leave", "the part that we see, and come back."],
  check: ["The check is these three facts. It does", "not know where the robot comes."],
  find: ["How to find such a fence", "is another question."],
  near: [
    "These points are next to the fence. All other",
    "points of the set are farther away from it.",
  ],
  name: [
    '"Under the fence" is an invariant: it is true',
    "at the start, and each step keeps it true.",
  ],
  rows: [
    "Two steps stay in a row, and the third goes to",
    "the next row. It comes to all these points.",
  ],
  more: ["The robot never comes to some of these points.", "The check does not need to know this."],
  state: ["Take a small language with safe types.", "Each point is a state of a program."],
  stuck: ["Stuck: the program is not finished, and no", "rule says how it goes on, as in 3()."],
  typed: ["The compiler checks only the start,", "one time, before the run."],
  rules: ["One proof about the rules is enough", "for all well typed programs."],
  errors: ["An example is 1 / 0, if the language has", "a rule that ends it with an error."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The three facts of a check, one beside the other. Two facts at one place are never there together. */
export const FACTS = {
  start: [0, "The start is in."],
  out: [1, "The hole is out."],
  in: [1, "The hole is in."],
  closed: [2, "No step leads out."],
  three: [2, "3 steps lead out."],
  third: [2, "The third step leads out."],
  typed: [0, "It starts well typed."],
  stuck: [1, "Stuck is out."],
  rules: [2, "No rule leads out."],
} as const satisfies Record<string, readonly [place: 0 | 1 | 2, words: string]>;
export type FactId = keyof typeof FACTS;
export const FACT_IDS = Object.keys(FACTS) as readonly FactId[];

/** The words on the board. Two words at one place are never there together. */
export const NAMES = {
  robot: "robot",
  program: "program",
  hole: "hole",
  stuck: "stuck",
  set: "the set",
  typed: "well typed",
} as const;
export type NameId = keyof typeof NAMES;
export const NAME_IDS = Object.keys(NAMES) as readonly NameId[];

const [UP, BACK, DOWN] = STEPS;
/** The one run that the robot does, from point to point. */
const WAYS: readonly Point[] = [UP, DOWN, BACK, DOWN];
export const RUN: readonly Point[] = [
  START,
  ...WAYS.map((_, i) => WAYS.slice(0, i + 1).reduce((point, step) => after(point, step), START)),
];
const LAST = RUN.length - 1;
/** The number of steps of all the runs in the count. */
export const MANY = 10;

/** An edge of the set that is so far away that the whole board is on one side of it. */
export const FAR = 12;
/** Two rows farther away than the good fence. */
const TOO_FAR = FENCE - 2 * ROW;

/** Groups of arrows: the three steps from the start, into the hole, along the fence, away from it, and out of one row. */
const ARROWS = ["steps", "into", "along", "away", "out"] as const;
export type ArrowId = (typeof ARROWS)[number];

/** All numbers go from 0 to 1, if there is no other word. */
export interface Shot {
  /** How well the robot shows, and how many steps of its run are done. The arrows of its run show with it. */
  readonly robot: number;
  readonly run: number;
  readonly hole: number;
  /** The points to which the robot can come: with how many steps, and how well they show. */
  readonly reach: number;
  readonly seen: number;
  /** The set, and its light. */
  readonly set: number;
  readonly light: number;
  /** The set goes from the fence to its other end. Both are depths. And how well the line of the fence shows. */
  readonly edge: number;
  readonly end: number;
  readonly fence: number;
  /** 1: the set is only the rows of the robot, with a space between them. */
  readonly apart: number;
  /** The points from which one step leads into the hole are large. */
  readonly marks: number;
  readonly arrows: Readonly<Record<ArrowId, Reach>>;
  readonly names: Readonly<Record<NameId, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  readonly facts: Readonly<Record<FactId, number>>;
  readonly answer: number;
  readonly ask: number;
  /** 1: the person chooses the set and the place of the hole. */
  readonly free: number;
}

const names = (...ids: readonly NameId[]) => ({ names: lit(NAME_IDS, ids) });
const arrows = (...ids: readonly ArrowId[]) => ({
  arrows: forAll(ARROWS, (id) => (ids.includes(id) ? THERE : AWAY)),
});
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const facts = (...ids: readonly FactId[]) => ({ facts: lit(FACT_IDS, ids) });

const FIRST: Shot = {
  robot: 1,
  run: 0,
  hole: 0,
  reach: 0,
  seen: 1,
  set: 0,
  light: 1,
  edge: -FAR,
  end: FAR,
  fence: 0,
  apart: 0,
  marks: 0,
  ...arrows(),
  ...names("robot"),
  notes: lit(NOTE_IDS, []),
  ...facts(),
  answer: 0,
  ask: 0,
  free: 0,
};
const ONCE = { notes: FIRST.notes, ask: 0 };

/** On its way back to the start, the robot is not on the board: it has no such step. */
function between(before: Shot, now: Shot, k: number): Shot {
  const mixed = {
    ...mixAll(before, now, k),
    arrows: forAll(ARROWS, (id) => reachBetween(before.arrows[id], now.arrows[id], k)),
  };
  return now.run < before.run
    ? {
        ...mixed,
        run: k < 0.5 ? before.run : now.run,
        robot: mixed.robot * smooth(Math.abs(1 - 2 * k)),
      }
    : mixed;
}

export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(FIRST, ONCE, [
    ["board", {}],
    ["steps", { ...arrows("steps"), ...note("same") }],
    ["hole", { hole: 1, ...names("robot", "hole") }],

    ["run", { ...arrows(), run: LAST, ...names("hole") }],
    ["home", { run: 0, ...names("robot", "hole") }],
    ["many", { reach: MANY, ...note("choices") }],
    ["on", note("back")],

    ["all", { seen: 0, set: 1, ...names("robot", "hole", "set") }],
    ["in and out", facts("start", "out")],
    ["ask", { ask: 1 }],
    [
      "into",
      { ...arrows("into"), light: 0, ...names("robot", "set"), ...facts("start", "out", "three") },
    ],
    ["there", { seen: 1, marks: 1, ...names("robot") }],
    ["single", note("check")],

    [
      "fence",
      {
        ...arrows(),
        ...{ seen: 0, marks: 0, light: 1, edge: FENCE, fence: 1 },
        ...names("hole", "set"),
        ...facts("start", "out"),
        ...note("find"),
      },
    ],
    ["along", { ...arrows("along"), light: 0, ...note("near") }],
    ["away", { ...arrows("along", "away"), ...note("near") }],
    ["closed", { light: 1, ...facts("start", "out", "closed"), ...note("name") }],
    ["clear", { ...arrows(), ...names("hole") }],
    ["never", { run: LAST }],
    ["answer", { answer: 1 }],

    ["rows", { run: 0, apart: 1, fence: 0, seen: 1, answer: 0, ...note("rows") }],
    ["one row", { end: ROW / 2, ...arrows("out"), ...facts("start", "out", "third") }],
    [
      "more",
      {
        ...arrows(),
        apart: 0,
        end: FAR,
        fence: 1,
        ...facts("start", "out", "closed"),
        ...note("more"),
      },
    ],
    ["too far", { seen: 0, edge: TOO_FAR, ...facts("start", "in", "closed") }],

    [
      "program",
      { edge: FENCE, light: 0, ...names("program", "hole"), ...facts(), ...note("state") },
    ],
    ["stuck", { ...names("program", "stuck"), ...note("stuck") }],
    [
      "typed",
      { ...names("program", "stuck", "typed"), light: 1, ...facts("typed"), ...note("typed") },
    ],
    [
      "rules",
      {
        ...arrows("along", "away"),
        ...names("stuck", "typed"),
        ...facts("typed", "stuck", "rules"),
        ...note("rules"),
      },
    ],
    ["errors", { ...arrows(), ...note("errors") }],

    ["try", { ...names(), ...facts("start", "out", "closed"), free: 1 }],
  ]),
  between,
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The last step, with the set and the hole that the person has chosen. */
export function tried(set: SetName, hole: Point): Shot {
  const steps = stepsOut(set, hole) === 0 ? "closed" : "three";
  const shot = {
    ...FILM.at(shotOf("try")),
    ...facts("start", isIn(set, hole, hole) ? "in" : "out", steps),
  };
  return {
    fence: shot,
    rows: { ...shot, apart: 1, fence: 0 },
    all: { ...shot, edge: -FAR, fence: 0 },
  }[set];
}
