/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment
 * of rest. The timeline goes from shot to shot.
 */

import { AWAY, type Reach, reachBetween, THERE } from "../../../math/cards";
import { filmOf, forAll } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import {
  agrees,
  allHave,
  type End,
  EVENTS,
  endOf,
  type Line,
  type Lines,
  linesAfter,
  MACHINES,
  type Machine,
  MUST_WAIT,
  PASTS,
  type Past,
  safeEnd,
} from "./commit";

type OfMachines<Value = number> = Readonly<Record<Machine, Value>>;
type OfPasts<Value = number> = Readonly<Record<Past, Value>>;

/** The words on a machine. A machine without a line can say so, or say nothing. */
export const WORDS = {
  promised: "promised",
  none: "no promise",
  commit: "commit",
  abort: "abort",
} as const;
export type WordId = keyof typeof WORDS;
export const WORD_IDS = Object.keys(WORDS) as readonly WordId[];

/** What an action does to one past. */
export const MARKS = ["safe", "not safe"] as const;
export type Mark = (typeof MARKS)[number];

/** What the machines can do now. */
export const ACTIONS = ["commit", "abort", "wait"] as const;
export type Action = (typeof ACTIONS)[number];

/**
 * Five machines are the desk. More than half of them write the result, and then two of these
 * are lost. The three that are left cannot know how many have written it. So they write it
 * again, on more than half, before they tell it.
 */
export const DESKS = [0, 1, 2, 3, 4] as const;
const WRITERS = [0, 1, 2] as const;
const LOST_DESKS = [0, 2] as const;

/** One page of the desk: one thing that it can have written. */
interface Page {
  /** 1: the page is in the picture. A page that does not agree with the machines goes away. */
  readonly there: number;
  /** 1: nobody can see what is on this page. */
  readonly cover: number;
  readonly marks: Readonly<Record<Mark, number>>;
  /** The line from the machines to this page. */
  readonly line: Reach;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  readonly words: OfMachines<Readonly<Record<WordId, number>>>;
  /** 1: the machine is bright. */
  readonly light: OfMachines;
  /** 1: the three machines are one object. */
  readonly together: number;
  readonly locks: number;
  readonly pages: OfPasts<Page>;
  /** 0: the pages of the desk are one on the other. 1: each page has its own place. */
  readonly apart: number;
  /** The messages between the desk and each machine. */
  readonly asks: OfMachines<Reach>;
  readonly answers: OfMachines<Reach>;
  /** 1: five machines are the desk. For each of them, 1: it has written the result, and 1: it is lost. */
  readonly group: number;
  readonly wrote: readonly number[];
  readonly lost: readonly number[];
  /** 1: the machines are lines in time. */
  readonly time: number;
  readonly band: number;
  /** The moment on the time line: so many events are before it. */
  readonly now: number;
  readonly hasNow: number;
  readonly answer: Readonly<Record<Action, number>>;
}

const wordOf = (line: Line): WordId | null => (line === "nothing" ? null : line);

/** What the picture shows of the desk. */
type Desk =
  | { readonly is: "away" }
  /** The page that the desk really has. `covered`: the desk is lost. */
  | { readonly is: "one"; readonly past: Past; readonly covered?: boolean }
  /** All three pages. Only the pages of `open` show what is on them. */
  | { readonly is: "pasts"; readonly open: readonly Past[]; readonly away?: readonly Past[] };

/** A moment of rest, in the words of the idea. */
interface Moment {
  readonly lines: Lines;
  readonly desk?: Desk;
  readonly together?: boolean;
  /** True: a machine without a promise says so. */
  readonly saysNone?: boolean;
  readonly locks?: boolean;
  readonly messages?: "asks" | "answers";
  /** The machines do this, and each past says if it fits. */
  readonly tested?: End;
  readonly answer?: Action;
  readonly group?: boolean;
  /** The desks that have the result. */
  readonly wrote?: readonly number[];
  readonly lost?: readonly number[];
  readonly time?: boolean;
  readonly band?: boolean;
  readonly now?: number;
}

const on = (value: boolean): number => (value ? 1 : 0);
const reach = (value: boolean): Reach => (value ? THERE : AWAY);

function pageOf(past: Past, desk: Desk, tested: End | undefined): Page {
  const isAway = desk.is === "pasts" && (desk.away ?? []).includes(past);
  const isThere = desk.is === "one" ? desk.past === past : desk.is === "pasts" && !isAway;
  const mark: Mark | null =
    tested === undefined || isAway || desk.is !== "pasts"
      ? null
      : endOf(past) === tested
        ? "safe"
        : "not safe";
  return {
    there: on(isThere),
    cover: on(
      desk.is === "one" ? desk.covered === true : desk.is === "pasts" && !desk.open.includes(past),
    ),
    marks: forAll(MARKS, (one) => on(one === mark)),
    line: reach(desk.is === "pasts" && !isAway),
  };
}

function shotFor({
  lines,
  desk = { is: "away" },
  together = false,
  saysNone = false,
  locks = false,
  messages,
  tested,
  answer,
  group = false,
  wrote = [0],
  lost = [],
  time = false,
  band = false,
  now,
}: Moment): Shot {
  const word = (machine: Machine): WordId | null =>
    lines[machine] === "nothing" && saysNone ? "none" : wordOf(lines[machine]);
  return {
    words: forAll(MACHINES, (machine) => forAll(WORD_IDS, (id) => on(id === word(machine)))),
    light: forAll(MACHINES, (machine) => on(lines[machine] !== "nothing")),
    together: on(together),
    locks: on(locks),
    pages: forAll(PASTS, (past) => pageOf(past, desk, tested)),
    apart: on(desk.is === "pasts"),
    asks: forAll(MACHINES, () => reach(messages === "asks")),
    answers: forAll(MACHINES, () => reach(messages === "answers")),
    group: on(group),
    wrote: DESKS.map((one) => on(wrote.includes(one))),
    lost: DESKS.map((one) => on(lost.includes(one))),
    time: on(time),
    band: on(band),
    now: now ?? 0,
    hasNow: on(now !== undefined),
    answer: forAll(ACTIONS, (action) => on(action === answer)),
  };
}

const NOTHING = allHave("nothing");
const PROMISED = allHave("promised");
const COMMIT = allHave("commit");
const EMPTY: Desk = { is: "one", past: "nothing" };
const DECIDED: Desk = { is: "one", past: "commit" };
const pasts = (lines: Lines): Desk => ({
  is: "pasts",
  open: PASTS,
  away: PASTS.filter((past) => !agrees(past, lines)),
});
/** The action that the rule gives for these lines. */
export const actionFor = (lines: Lines): Action => safeEnd(lines) ?? "wait";
/** The three machines compare what they have, and all three pages are open. */
const compare = (lines: Lines, more: Partial<Moment> = {}): Moment => ({
  lines,
  desk: pasts(lines),
  together: true,
  saysNone: true,
  ...more,
});
/** The same, before the reader knows which pages are not possible. */
const ALL_OPEN: Desk = { is: "pasts", open: PASTS };
const ONE_WITHOUT: Lines = { ...PROMISED, car: "nothing" };
const ONE_WITH: Lines = { ...PROMISED, flight: "commit" };
/** The time line, with the moment after so many events. */
export const atMoment = (now: number | undefined, more: Partial<Moment> = {}): Moment => ({
  lines: COMMIT,
  time: true,
  ...(now === undefined ? {} : { now, answer: actionFor(linesAfter(now)) }),
  ...more,
});
const [FIRST_WAIT = 0] = MUST_WAIT;
const TWO_LOST = { desk: DECIDED, group: true, wrote: WRITERS, lost: LOST_DESKS } as const;

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["start", { lines: NOTHING }],
  ["the desk", { lines: NOTHING, desk: EMPTY }],
  ["it asks", { lines: NOTHING, desk: EMPTY, messages: "asks" }],
  ["promises", { lines: PROMISED, desk: EMPTY }],
  ["all say yes", { lines: PROMISED, desk: EMPTY, messages: "answers" }],
  ["it decides", { lines: PROMISED, desk: DECIDED }],
  ["it tells", { lines: PROMISED, desk: DECIDED, messages: "asks" }],
  ["all commit", { lines: COMMIT, desk: DECIDED }],

  ["lost", { lines: PROMISED, desk: { ...DECIDED, covered: true } }],
  ["still there", { lines: PROMISED, desk: { ...DECIDED, covered: true }, together: true }],

  ["pages", compare(PROMISED, { desk: { is: "pasts", open: [] } })],
  ["perhaps nothing", compare(PROMISED, { desk: { is: "pasts", open: ["nothing"] } })],
  ["perhaps commit", compare(PROMISED, { desk: { is: "pasts", open: ["nothing", "commit"] } })],
  ["perhaps abort", compare(PROMISED)],

  ["abort now", compare(allHave("abort"), { desk: ALL_OPEN })],
  ["abort, tested", compare(allHave("abort"), { desk: ALL_OPEN, tested: "abort" })],
  ["commit now", compare(COMMIT, { desk: ALL_OPEN })],
  ["commit, tested", compare(COMMIT, { desk: ALL_OPEN, tested: "commit" })],
  ["wait", compare(PROMISED, { answer: "wait" })],
  ["locks", compare(PROMISED, { answer: "wait", locks: true })],
  ["the desk is back", { lines: PROMISED, desk: DECIDED, together: true, locks: true }],
  ["it tells again", { lines: PROMISED, desk: DECIDED, locks: true, messages: "asks" }],
  ["all know", { lines: COMMIT, desk: DECIDED }],

  ["one without", compare(ONE_WITHOUT, { desk: ALL_OPEN })],
  ["no commit", compare(ONE_WITHOUT)],
  ["abort is safe", compare(ONE_WITHOUT, { tested: "abort", answer: "abort" })],
  ["one with", compare(ONE_WITH, { desk: ALL_OPEN })],
  ["one past", compare(ONE_WITH)],
  ["commit is safe", compare(ONE_WITH, { tested: "commit", answer: "commit" })],

  ["one desk again", { lines: PROMISED, desk: DECIDED }],
  ["five desks", { lines: PROMISED, desk: DECIDED, group: true }],
  ["three write", { lines: PROMISED, desk: DECIDED, group: true, wrote: WRITERS }],
  ["two are lost", { ...TWO_LOST, lines: PROMISED }],
  ["three again", { ...TWO_LOST, wrote: DESKS, lines: PROMISED }],
  ["the group tells", { ...TWO_LOST, wrote: DESKS, lines: PROMISED, messages: "asks" }],
  ["the end", { ...TWO_LOST, wrote: DESKS, lines: COMMIT }],

  ["time", atMoment(undefined)],
  ["before", atMoment(FIRST_WAIT - 1)],
  ["after", atMoment((MUST_WAIT.at(-1) ?? 0) + 1)],
  ["between", atMoment(FIRST_WAIT, { band: true })],
  // The line of the moment is away before the person can click.
  ["click, away", atMoment(undefined, { band: true })],
  ["click", atMoment(undefined, { band: true })],
];

/** The picture between two shots. A line that goes stays where it is and becomes weak. */
function between(before: Shot, after: Shot, k: number): Shot {
  const reaches = <Key extends string>(
    keys: readonly Key[],
    from: Readonly<Record<Key, Reach>>,
    to: Readonly<Record<Key, Reach>>,
  ) => forAll(keys, (key) => reachBetween(from[key], to[key], k));
  const mixed = mixAll(before, after, k);
  return {
    ...mixed,
    asks: reaches(MACHINES, before.asks, after.asks),
    answers: reaches(MACHINES, before.answers, after.answers),
    pages: forAll(PASTS, (past) => ({
      ...mixed.pages[past],
      line: reachBetween(before.pages[past].line, after.pages[past].line, k),
    })),
    // The moment comes at its place, and it goes at its place.
    now: before.hasNow === 0 ? after.now : after.hasNow === 0 ? before.now : mixed.now,
  };
}

export const FILM = filmOf(
  MOMENTS.map(([name, moment]) => [name, shotFor(moment)] as const),
  between,
);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The time line at the moment that the person clicks. */
export const clicked = (now: number): Shot =>
  shotFor(atMoment(now === 0 ? undefined : now, { band: true }));

/** The number of the events, for the clicks of the person. */
export const LAST_MOMENT = EVENTS.length;
