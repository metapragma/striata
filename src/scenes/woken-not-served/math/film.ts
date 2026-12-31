/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmWith, lit } from "../../../math/film";
import {
  acts,
  asleep,
  type Bakery,
  calls,
  comes,
  endOf,
  enters,
  joins,
  leaves,
  type Move,
  NOBODY,
  sleeps,
  type Visit,
  type Wake,
} from "./bakery";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  names: ["Bench: condition variable.", "Call: signal. Room: lock."],
  wrong: ["Ada takes bread that is not there."],
  order: ["Many locks do not keep the order of the line."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The questions. The picture has a row of pills with the answers for each one. */
export type Question = "gets" | "needs";
export const QUESTIONS: readonly Question[] = ["gets", "needs"];

/** The line of code of a customer: with a mistake, and right. */
export const CODES = {
  if: "if (no bread) wait",
  while: "while (no bread) wait",
} as const;
export type Code = keyof typeof CODES;
export const CODE_IDS = Object.keys(CODES) as readonly Code[];

/** The state of the picture at a moment of rest. */
export interface Shot {
  readonly bakery: Bakery;
  /** The bench is cut into one for customers and one for bakers. */
  readonly cut: boolean;
  readonly codes: Readonly<Record<Code, number>>;
  /** 1: the person inside takes a bread that is not there. */
  readonly nothing: number;
  readonly asks: Readonly<Record<Question, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person can choose who wakes up. */
  readonly buttons: number;
  /** Who was inside after the call of the last step, in order. */
  readonly visits: readonly Visit[];
}

/** The picture between two shots: how far it is from the first one to the second one, from 0 to 1. */
export interface Moment {
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}

const QUIET: Omit<Shot, "bakery"> = {
  cut: false,
  codes: lit(CODE_IDS, []),
  nothing: 0,
  asks: lit(QUESTIONS, []),
  notes: lit(NOTE_IDS, []),
  buttons: 0,
  visits: [],
};
const asks = (question: Question) => ({ asks: lit(QUESTIONS, [question]) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });

const code = (id: Code) => ({ codes: lit(CODE_IDS, [id]) });
/** The person inside does what is possible there. */
const does: Move = (now) => {
  const done = acts(now);
  if (done === null) {
    throw new Error("The person inside can do nothing.");
  }
  return done;
};

type Change = readonly [name: string, moves: readonly Move[], more?: Partial<Shot>];

/** Each shot starts from the one before it. What is in `more` is there for one shot only. */
const story = (start: Bakery, changes: readonly Change[]): (readonly [string, Shot])[] => {
  let bakery = start;
  return changes.map(([name, moves, more = {}]) => {
    bakery = moves.reduce((now, move) => move(now), bakery);
    return [name, { ...QUIET, bakery, ...more }];
  });
};

const DAYS = [
  ...story(asleep("Ada"), [
    ["start", []],
    ["Ben comes", [comes("Ben")]],
    ["Ben is inside", [enters]],
    ["Cid comes", [comes("Cid")]],
    ["bread", [does]],
    ["Ben calls", [calls("Ada")]],
    ["Ada is awake", [joins]],
    ["names", [], note("names")],

    ["Ben goes", [leaves]],
    ["ask gets", [], asks("gets")],
    ["Cid is inside", [enters]],
    ["Cid takes", [does]],
    ["Cid goes", [leaves]],
    ["Ada is inside", [enters]],

    ["wrong", [], { ...code("if"), ...note("wrong"), nothing: 1 }],
    ["loop", [], { ...code("while"), ...note("order") }],
    ["Ada sleeps", [sleeps], code("while")],
    ["Dan comes", [comes("Dan")]],
    ["Dan is inside", [enters]],
    ["more bread", [does]],
    ["Dan calls", [calls("Ada")]],
    ["Ada is next", [joins]],
    ["Dan goes", [leaves]],
    ["Ada is in again", [enters]],
    ["Ada takes", [does]],
  ]),
  ...story(NOBODY, [["evening", []]]),
  ...story(asleep("Ada", "Cid"), [
    ["next day", []],
    ["both bakers", [comes("Ben"), comes("Dan")]],
    ["Ben first", [enters]],
    ["bread again", [does]],
    ["Ben calls Ada", [calls("Ada")]],
    ["Ada is last", [joins]],
    ["Ben is done", [leaves]],
    ["Dan is in", [enters]],
    ["Dan sleeps", [sleeps]],
    ["Ada is in", [enters]],
    ["Ada has it", [does]],
    ["ask needs", [], asks("needs")],
    ["Ada calls Cid", [calls("Cid")]],
    ["Cid is awake", [joins]],
    ["Ada is done", [leaves]],
    ["Cid is in", [enters]],
    ["Cid sleeps", [sleeps]],
  ]),
] as const;

const bakeryAt = (shot: string): Bakery => {
  const found = DAYS.find(([name]) => name === shot);
  if (found === undefined) {
    throw new Error(`There is no shot "${shot}".`);
  }
  return found[1].bakery;
};

/** The last step starts with the call of Ada. */
const CHOICE: Shot = { ...QUIET, bakery: bakeryAt("Ada has it"), buttons: 1 };

export const FILM = filmWith<Shot, Moment>(
  [...DAYS, ["back", { ...CHOICE, buttons: 0 }], ["try", CHOICE]],
  (before, after, k) => ({ before, after, k }),
);

/** The last step: the end of the day after the choice of the person. */
export function tried(wake: Wake): Moment {
  const { now, visits } = endOf(CHOICE.bakery, wake);
  const shot: Shot = { ...CHOICE, bakery: now, visits, cut: wake === "benches" };
  return { before: shot, after: shot, k: 0 };
}

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
