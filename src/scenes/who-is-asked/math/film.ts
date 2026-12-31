/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment
 * of rest. The timeline goes from shot to shot.
 */

import { AWAY, type Reach, reachBetween, THERE } from "../../../math/cards";
import { filmOf } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import {
  AFTER_MOVE,
  type Asked,
  ask,
  BASES,
  type Base,
  changedBy,
  IDS,
  MACHINES,
  type Machine,
  MOVE,
  PILOTS,
  type Question,
  type Rule,
} from "./rules";

export const NOTES = {
  divide: "50 = 12 × 4 + 2. So pilot 50 is at remainder 2.",
  mix: "A real system mixes the ids more. The idea is the same.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

type OfIds = Readonly<Record<number, number>>;
type OfBases = Readonly<Record<Base, number>>;
type OfMachines = Readonly<Record<Machine, number>>;

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** 0: the machines have ranges. 1: they have remainders. */
  readonly hash: number;
  /** From 0 to 1: the rows go from the line of ids to their machines, one after the other. */
  readonly dealt: number;
  readonly rows: number;
  readonly rowLight: OfIds;
  readonly headLight: number;
  readonly idLight: OfIds;
  /** The ids of the question. */
  readonly window: { readonly from: number; readonly to: number; readonly strength: number };
  /** The lines from the ids to the machines. */
  readonly fromIds: Readonly<Record<Machine, Reach>>;
  /** 1: the question is at the machine. */
  readonly asked: OfMachines;
  readonly list: number;
  readonly listLight: OfBases;
  readonly bases: number;
  readonly baseLight: OfBases;
  /** The lines from the base to the machines. */
  readonly fromBase: Readonly<Record<Machine, Reach>>;
  /** The lines from the list to the machines with the rows that it names. */
  readonly fromList: Readonly<Record<Machine, Reach>>;
  /** 1: the pilot has moved to the other base. */
  readonly moved: number;
  /** How many machines have been asked. */
  readonly count: Readonly<Record<number, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person can ask. */
  readonly free: number;
}

const all = <Key extends string | number, Value>(
  keys: readonly Key[],
  value: (key: Key) => Value,
): Readonly<Record<Key, Value>> =>
  Object.fromEntries(keys.map((key) => [key, value(key)])) as Readonly<Record<Key, Value>>;

const ids = (on: readonly number[]): OfIds => all(IDS, (id) => (on.includes(id) ? 1 : 0));
const machines = (on: readonly Machine[]): OfMachines =>
  all(MACHINES, (machine) => (on.includes(machine) ? 1 : 0));
const linesTo = (on: readonly Machine[]) =>
  all(MACHINES, (machine) => (on.includes(machine) ? THERE : AWAY));
const bases = (on: readonly Base[]): OfBases => all(BASES, (base) => (on.includes(base) ? 1 : 0));
export const COUNTS = [1, 2, 3, 4] as const;
const count = (number: number) => all(COUNTS, (one) => (one === number ? 1 : 0));
const note = (shown: NoteId | null) => all(NOTE_IDS, (id) => (id === shown ? 1 : 0));

const EMPTY: Shot = {
  hash: 0,
  dealt: 1,
  rows: 1,
  rowLight: ids([]),
  headLight: 0,
  idLight: ids([]),
  window: { from: 40, to: 40, strength: 0 },
  fromIds: linesTo([]),
  asked: machines([]),
  list: 0,
  listLight: bases([]),
  bases: 0,
  baseLight: bases([]),
  fromBase: linesTo([]),
  fromList: linesTo([]),
  moved: 0,
  count: count(0),
  notes: note(null),
  free: 0,
};

/** The parts of the picture that stay while the questions change. */
export interface Ground {
  readonly rule: Rule;
  readonly list: boolean;
  readonly bases: boolean;
  /** True: the one pilot has moved to the other base. */
  readonly moved: boolean;
}

/** Nothing is asked. */
export const quiet = ({ rule, list, bases: hasBases, moved }: Ground): Shot => ({
  ...EMPTY,
  hash: rule === "hash" ? 1 : 0,
  list: list ? 1 : 0,
  bases: hasBases ? 1 : 0,
  moved: moved ? 1 : 0,
});

const askOn = (on: Ground, question: Question): Asked =>
  ask(on.rule, on.list, question, on.moved ? AFTER_MOVE : PILOTS);

/** The question is there, and nobody has it yet. */
function put(on: Ground, question: Question): Shot {
  const shot = quiet(on);
  return question.by === "id"
    ? {
        ...shot,
        window: { from: question.from, to: question.to, strength: 1 },
        idLight: ids(IDS.filter((id) => id >= question.from && id <= question.to)),
      }
    : { ...shot, baseLight: bases([question.base]) };
}

/** The question is at the machines that are asked first. */
function goes(on: Ground, question: Question): Shot {
  const { first } = askOn(on, question);
  const lines = linesTo(first);
  const shot = put(on, question);
  return question.by === "id" ? { ...shot, fromIds: lines } : { ...shot, fromBase: lines };
}

/** The machines that are asked first answer: with their rows, or with their part of the list. */
function answers(on: Ground, question: Question): Shot {
  const { found, first, second } = askOn(on, question);
  const shot = { ...goes(on, question), asked: machines(first), count: count(first.length) };
  return question.by === "base" && second.length > 0
    ? { ...shot, listLight: bases([question.base]) }
    : { ...shot, rowLight: ids(found) };
}

/** The end of a question: all machines that are asked, and all rows of the answer. */
export function done(on: Ground, question: Question): Shot {
  const { found, first, second, all: asked } = askOn(on, question);
  return {
    ...answers(on, question),
    asked: machines(asked),
    rowLight: ids(found),
    // A machine that has the list and a row does not ask itself.
    fromList: linesTo(second.filter((machine) => !first.includes(machine))),
    count: count(asked.length),
  };
}

/** The picture of a question from the person. Without a question, the machines wait. */
export const asks = (rule: Rule, list: boolean, question: Question | null): Shot => {
  const on: Ground = { rule, list, bases: true, moved: true };
  return { ...(question === null ? quiet(on) : done(on, question)), free: 1 };
};

const ONE: Question = { by: "id", from: 50, to: 50 };
/** Two of these ids have a pilot. */
export const FEW = { by: "id", from: 65, to: 80 } as const satisfies Question;
const KYIV: Question = { by: "base", base: "Kyiv" };
/** The pilots who came last. A new pilot gets a higher id. */
export const NEWEST = PILOTS.slice(-2).map(({ id }) => id);
/** The base with the most pilots. */
export const MOST: Base = "Oslo";
const ALL_OF_MOST: Question = { by: "base", base: MOST };
export const OF_MOST = PILOTS.filter(({ base }) => base === MOST).map(({ id }) => id);

const RANGES: Ground = { rule: "ranges", list: false, bases: false, moved: false };
const HASH: Ground = { ...RANGES, rule: "hash" };
const BY_BASE: Ground = { ...HASH, bases: true };
/** The picture with the second list. The person starts from its rule. */
export const LIST: Ground = { ...BY_BASE, list: true };

/** The question comes, it goes to the machines, and they answer. */
const asking = (name: string, on: Ground, question: Question): [string, Shot][] => [
  [name, put(on, question)],
  [`${name}, goes`, goes(on, question)],
  [`${name}, answers`, answers(on, question)],
];

/** The list has named the ids. The question goes to their machines, and they answer. */
const askingIds = (name: string, on: Ground, question: Question): [string, Shot][] => [
  [`${name}, second trip`, { ...answers(on, question), fromList: done(on, question).fromList }],
  [`${name}, found`, done(on, question)],
];

const OLD_BASE: Base = PILOTS.find(({ id }) => id === MOVE.id)?.base ?? MOVE.to;
const CHANGED = changedBy(LIST.rule, true);

const SHOTS: readonly (readonly [name: string, shot: Shot])[] = [
  ["start", { ...EMPTY, dealt: 0, idLight: ids(IDS) }],
  ["dealt", { ...EMPTY, rowLight: ids(IDS), idLight: ids(IDS), headLight: 1 }],
  ["ranges", { ...EMPTY, headLight: 1 }],
  ...asking("one", RANGES, ONE),
  ...asking("few", RANGES, FEW),
  ["newest", { ...EMPTY, rowLight: ids(NEWEST), idLight: ids(NEWEST) }],

  ["away", { ...EMPTY, rows: 0 }],
  ["away, ready", { ...EMPTY, rows: 0, dealt: 0 }],
  ["divide", { ...EMPTY, hash: 1, rows: 0, dealt: 0, headLight: 1, notes: note("divide") }],
  [
    "divide, ready",
    { ...EMPTY, hash: 1, dealt: 0, headLight: 1, idLight: ids(IDS), notes: note("divide") },
  ],
  [
    "dealt again",
    {
      ...EMPTY,
      hash: 1,
      rowLight: ids(IDS),
      idLight: ids(IDS),
      headLight: 1,
      notes: note("divide"),
    },
  ],
  ["newest again", { ...EMPTY, hash: 1, rowLight: ids(NEWEST), idLight: ids(NEWEST) }],
  ["name", { ...quiet(HASH), headLight: 1, notes: note("mix") }],
  ...asking("one again", HASH, ONE),
  ...asking("how many", HASH, FEW),

  ["bases", { ...quiet(BY_BASE), baseLight: bases(BASES) }],
  ...asking("kyiv", BY_BASE, KYIV),

  ["list", { ...quiet(LIST), listLight: bases(BASES) }],
  ["list, bases", { ...quiet(LIST), listLight: bases(BASES), baseLight: bases(BASES) }],
  ...asking("kyiv again", LIST, KYIV),
  ...askingIds("kyiv again", LIST, KYIV),
  ...asking("most", LIST, ALL_OF_MOST),
  ...askingIds("most", LIST, ALL_OF_MOST),
  ["before the move", { ...quiet(LIST), rowLight: ids([MOVE.id]), listLight: bases([OLD_BASE]) }],
  [
    "moved",
    {
      ...quiet({ ...LIST, moved: true }),
      rowLight: ids([MOVE.id]),
      listLight: bases([OLD_BASE, MOVE.to]),
    },
  ],
  [
    "changed",
    {
      ...quiet({ ...LIST, moved: true }),
      rowLight: ids([MOVE.id]),
      listLight: bases([OLD_BASE, MOVE.to]),
      asked: machines(CHANGED),
      count: count(CHANGED.length),
    },
  ],
  ["free", { ...quiet({ ...LIST, moved: true }), free: 1 }],
];

/**
 * The picture between two shots. A line that goes does not run back: it stays where
 * it is and becomes weak. A question that comes or goes stays at its ids.
 */
function between(before: Shot, after: Shot, k: number): Shot {
  const lines = (from: Readonly<Record<number, Reach>>, to: Readonly<Record<number, Reach>>) =>
    all(Object.keys(from).map(Number), (key) =>
      reachBetween(from[key] ?? AWAY, to[key] ?? AWAY, k),
    );
  const now = mixAll(before, after, k);
  const { window: was } = before;
  const { window: is } = after;
  const place = is.strength === 0 ? was : was.strength === 0 ? is : now.window;
  return {
    ...now,
    window: { ...place, strength: now.window.strength },
    fromIds: lines(before.fromIds, after.fromIds) as Shot["fromIds"],
    fromBase: lines(before.fromBase, after.fromBase) as Shot["fromBase"],
    fromList: lines(before.fromList, after.fromList) as Shot["fromList"],
  };
}

export const FILM = filmOf(SHOTS, between);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
