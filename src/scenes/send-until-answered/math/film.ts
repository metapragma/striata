/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment
 * of rest. The timeline goes from shot to shot.
 */
import { filmOf, forAll, lit } from "../../../math/film";
import { mixAll, within } from "../../../math/motion";
import {
  type Bank,
  bankAfter,
  FIRST,
  MOST_COPIES,
  PASTS,
  PAYS,
  receive,
  togetherWith,
  UNPAID,
  type Way,
} from "./bank";

/** The rows of the picture. Each row is one payment. */
export const ROWS = [0, 1, 2] as const;
export type Row = (typeof ROWS)[number];
export const SIDES = ["ada", "bo"] as const;
export type Side = (typeof SIDES)[number];

/** The money that a person can have in the picture, and all money together. */
export const MONEY = {
  ada: [FIRST.ada, FIRST.ada - PAYS],
  // The first message and each copy can add 10.
  bo: Array.from({ length: MOST_COPIES + 2 }, (_, times) => FIRST.bo + times * PAYS),
} as const satisfies Record<Side, readonly number[]>;
export const SUMS = MONEY.bo.map((bo) => togetherWith({ bo }));
/** The name of a row. */
export const HEADS = [
  ...PASTS,
  "10 first",
  "7 first",
  "failed before",
  "failed after",
  "answer first",
  "answer last",
] as const;
export type Head = (typeof HEADS)[number];
/** What is below a bank. */
export const NOTES = ["no answer", "failed", "one step"] as const;
export type Note = (typeof NOTES)[number];

/** Where a message is: in Ada's bank, on its way, at the door of Bo's bank, or in it. */
export const WAY_POINTS = ["start", "middle", "door", "end"] as const;
type Point = (typeof WAY_POINTS)[number];
/** What goes from bank to bank: the message from Ada's to Bo's, the answer back. */
export const TRIPS = ["message", "answer"] as const;
export type Trip = (typeof TRIPS)[number];

type Lights<Key extends string | number> = Readonly<Record<Key, number>>;

export interface OnWay {
  /** From 0 at its start to 3 at its end. */
  readonly at: number;
  readonly there: number;
  /** 0: it is lost. */
  readonly light: number;
}

interface RowShot {
  readonly head: Lights<Head>;
  readonly sum: Lights<number>;
  /** 1: a line joins the number of the copy and the noted number. */
  readonly equal: number;
  readonly trips: Readonly<Record<Trip, OnWay>>;
  readonly banks: Readonly<
    Record<
      Side,
      {
        readonly money: Lights<number>;
        /** 1: the bank has the number. */
        readonly number: number;
        readonly note: Lights<Note>;
        readonly light: number;
      }
    >
  >;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** So many rows more than one. */
  readonly more: number;
  readonly rows: Readonly<Record<Row, RowShot>>;
  /** 1: the message has a number, and each bank has a place for it. */
  readonly numbered: number;
  /** 1: the money and the number of this bank are one piece. */
  readonly joined: Lights<Side>;
  /** 1: Ada's bank cannot see what happened. */
  readonly cover: number;
  /** 1: a band shows that Ada's bank sees the same in all rows. */
  readonly same: number;
}

/** A row at a moment of rest, in the words of the idea. */
interface RowMoment {
  readonly head?: Head | undefined;
  /** Before she pays, while her bank keeps the message, and after the answer. */
  readonly ada?: "before" | "sends" | "done";
  readonly bo?: Bank;
  readonly message?: Point | undefined;
  readonly answer?: Point | undefined;
  readonly lost?: Trip | undefined;
  readonly equal?: boolean;
  readonly note?: Partial<Record<Side, Note>>;
  readonly sum?: boolean;
}
interface Moment {
  readonly rows: readonly RowMoment[];
  readonly numbered?: boolean;
  readonly joined?: Side;
  readonly cover?: boolean;
  readonly same?: boolean;
}

const one = <Key extends string | number>(
  keys: readonly Key[],
  key: Key | undefined,
): Lights<Key> => lit(keys, key === undefined ? [] : [key]);

function rowFor(
  { head, ada = "sends", bo = UNPAID, message, answer, lost, equal, note, sum }: RowMoment,
  { numbered = false }: Moment,
): RowShot {
  const points = { message, answer } as const satisfies Record<Trip, Point | undefined>;
  const bank = (side: Side, money: number, number: boolean) => {
    const says = note?.[side];
    return {
      money: one<number>(MONEY[side], money),
      number: numbered && number ? 1 : 0,
      note: one(NOTES, says),
      light: says === "failed" ? 0 : 1,
    };
  };
  return {
    head: one(HEADS, head),
    sum: one<number>(SUMS, sum ? togetherWith(bo) : undefined),
    equal: equal ? 1 : 0,
    trips: forAll(TRIPS, (trip) => {
      const point = points[trip];
      return {
        at: point === undefined ? 0 : WAY_POINTS.indexOf(point),
        there: point === undefined ? 0 : 1,
        light: trip === lost ? 0 : 1,
      };
    }),
    banks: {
      ada: bank("ada", ada === "before" ? FIRST.ada : FIRST.ada - PAYS, ada === "sends"),
      bo: bank("bo", bo.bo, bo.knows),
    },
  };
}

function shotFor(moment: Moment): Shot {
  const { rows, numbered, joined, cover, same } = moment;
  return {
    more: rows.length - 1,
    // A row that is not there yet is behind the row before it and looks the same.
    rows: forAll(ROWS, (row) => rowFor(rows[row] ?? rows.at(-1) ?? {}, moment)),
    numbered: numbered ? 1 : 0,
    joined: one(SIDES, joined),
    cover: cover ? 1 : 0,
    same: same ? 1 : 0,
  };
}

/** Bo's bank after the first message, without a number and with one. */
const PAID = receive(UNPAID, "no number");
const NOTED = receive(UNPAID, "one step");
const addTen = (bank: Bank): Bank => receive(bank, "no number");

const silent = { note: { ada: "no answer" } } as const;
const MESSAGE_LOST: RowMoment = {
  ...silent,
  head: "message lost",
  message: "middle",
  lost: "message",
};
const ANSWER_LOST: RowMoment = {
  ...silent,
  head: "answer lost",
  bo: PAID,
  answer: "middle",
  lost: "answer",
};
const COPY = { note: {}, message: "door", answer: undefined, lost: undefined } as const;
const IN = { ...COPY, message: "end" } as const;
const ANSWERS = { ...IN, message: undefined, answer: "door" } as const;

/** Two payments that look the same for Ada's bank. */
const pair = (above: object, below: object, more: Partial<Moment> = {}): Moment => ({
  rows: [
    { ...MESSAGE_LOST, ...above },
    { ...ANSWER_LOST, ...below },
  ],
  same: true,
  ...more,
});
/** The same with a number: Bo's bank has noted it below. */
const numbered = (above: object, below: object, more: Partial<Moment> = {}): Moment =>
  pair(above, { bo: NOTED, ...below }, { numbered: true, ...more });

/** Two rows with a number and with these names. */
const named =
  (names: readonly [above: Head, below: Head], more: Partial<Moment> = {}) =>
  (above: RowMoment, below: RowMoment): Moment => ({
    rows: [
      { head: names[0], ...above },
      { head: names[1], ...below },
    ],
    numbered: true,
    ...more,
  });
/** Bo's bank with the two orders of its work, with one step, and with an early answer. */
const orders = named(["10 first", "7 first"]);
const oneStep = named(["failed before", "failed after"], { joined: "bo" });
const answers = named(["answer first", "answer last"], { joined: "bo" });
/** Ada's bank: it fails before it takes the 10 and keeps the message, or after it. */
const adaToo = named(["failed before", "failed after"], { joined: "ada" });
/** Before the bank does its work, the two rows are equal and have no names. */
const equalRows = (row: RowMoment): readonly [above: RowMoment, below: RowMoment] => [
  { ...row, head: undefined },
  { ...row, head: undefined },
];
const [TEN, SEVEN] = [receive(UNPAID, "10 first", true), receive(UNPAID, "7 first", true)];
const failed = { note: { bo: "failed" } } as const;

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["start", { rows: [{ ada: "before" }] }],
  ["sent", { rows: [{ message: "door" }] }],
  ["added", { rows: [{ message: "end", bo: PAID }] }],
  ["answered", { rows: [{ answer: "end", bo: PAID, ada: "done", sum: true }] }],

  ["again", { rows: [{ ada: "before" }] }],
  ["no answer", { rows: [{ ...silent, message: "door" }], cover: true }],
  ["perhaps the message", { rows: [MESSAGE_LOST] }],
  ["perhaps the answer", pair({}, {}, { same: false })],
  ["the same", pair({}, {})],
  ["stop", pair({ sum: true }, { sum: true })],
  ["send again", pair(COPY, COPY)],
  ["added above", pair({ ...IN, bo: addTen(UNPAID), sum: true }, COPY)],
  [
    "added again",
    pair({ ...IN, bo: addTen(UNPAID), sum: true }, { ...IN, bo: addTen(PAID), sum: true }),
  ],

  ["a number", numbered({}, {})],
  ["the copy", numbered(COPY, { ...COPY, equal: true })],
  ["new above", numbered({ ...IN, bo: receive(UNPAID, "one step") }, { ...COPY, equal: true })],
  [
    "known below",
    numbered(
      { ...IN, bo: receive(UNPAID, "one step"), sum: true },
      { ...IN, bo: receive(NOTED, "one step"), sum: true },
    ),
  ],
  ["answers too", numbered({ ...ANSWERS, bo: NOTED, sum: true }, { ...ANSWERS, sum: true })],
  [
    "stops now",
    numbered(
      { ...ANSWERS, answer: "end", ada: "done", bo: NOTED, sum: true },
      { ...ANSWERS, answer: "end", ada: "done", sum: true },
    ),
  ],

  ["two things", orders(...equalRows({ message: "door" }))],
  ["two orders", orders({ message: "door" }, { message: "door" })],
  [
    "fails between",
    orders({ message: "end", bo: TEN, ...failed }, { message: "end", bo: SEVEN, ...failed }),
  ],
  [
    "works again",
    orders({ message: "door", bo: TEN }, { message: "door", bo: SEVEN, equal: true }),
  ],
  [
    "both wrong",
    orders(
      { message: "end", bo: receive(TEN, "10 first"), sum: true },
      { message: "end", bo: receive(SEVEN, "7 first"), sum: true },
    ),
  ],
  ["one step", oneStep(...equalRows({ message: "door", note: { bo: "one step" } }))],
  [
    "before or after",
    oneStep({ message: "end", ...failed }, { message: "end", bo: NOTED, ...failed }),
  ],
  ["7 comes again", oneStep({ message: "door" }, { message: "door", bo: NOTED, equal: true })],
  [
    "both right",
    oneStep(
      { message: "end", bo: receive(UNPAID, "one step"), sum: true },
      { message: "end", bo: receive(NOTED, "one step"), sum: true },
    ),
  ],

  // Above, the answer goes out before the step. Then Ada's bank does not send again.
  ["answers first", answers({ answer: "middle" }, { bo: NOTED })],
  ["both fail", answers({ answer: "end", ada: "done", ...failed }, { bo: NOTED, ...failed })],
  [
    "again below",
    answers({ ada: "done", sum: true }, { message: "door", bo: NOTED, equal: true, sum: true }),
  ],
  ["Ada's bank before", adaToo(...equalRows({ ada: "before" }))],
  [
    "Ada's bank fails",
    adaToo({ ada: "before", note: { ada: "failed" } }, { note: { ada: "failed" } }),
  ],
  ["Ada's bank works", adaToo({ ada: "before" }, {})],
  ["goes out", adaToo({ ada: "before" }, { message: "door" })],
];

/** Where the person starts: Bo's bank works in one step, and no copy was sent. */
export const START = { way: "one step", copies: 0 } as const;

/** The picture when the person has a way for Bo's bank and a number of copies. */
export function ownShot(way: Way, copies: number): Shot {
  const first: Readonly<Record<(typeof PASTS)[number], RowMoment>> = {
    "message lost": { ...silent, message: "middle", lost: "message" },
    "bank failed": { note: { ada: "no answer", bo: "failed" } },
    "answer lost": { ...silent, answer: "middle", lost: "answer" },
  };
  // Ada's bank sends again only because it has no answer. So the answer to each copy is lost too.
  const later: RowMoment = { ...silent, message: "end", answer: "middle", lost: "answer" };
  return shotFor({
    rows: PASTS.map((past) => ({
      ...(copies === 0 ? first[past] : later),
      head: past,
      bo: bankAfter(past, way, copies),
      sum: true,
    })),
    numbered: way !== "no number",
    same: true,
    ...(way === "one step" ? { joined: "bo" } : {}),
  });
}

/** An old message is away after this part of the motion. Then the next one comes. */
const GONE = 0.35;
/** The new money and number of a bank show after this part of the motion. Then its message goes out. */
const READY = 0.5;
/** The bank that sends it. */
const SENDER = { message: "ada", answer: "bo" } as const satisfies Record<Trip, Side>;
/** How long a message needs to show when it comes out of its bank. */
const STARTS = 0.1;

/** It goes on from its place, and it is not a new one. */
const goesOn = (before: OnWay, after: OnWay): boolean =>
  before.there === 1 && before.light === after.light && before.at <= after.at;

/** After this part of the motion, the new messages of a row can start. */
function waitFor(trip: Trip, before: RowShot, after: RowShot): number {
  const [old, next] = [before.trips[trip], after.trips[trip]];
  if (next.there === 0 || goesOn(old, next)) {
    return 0;
  }
  const [bank, later] = [before.banks[SENDER[trip]], after.banks[SENDER[trip]]];
  const isReady =
    bank.number === later.number &&
    MONEY[SENDER[trip]].every((amount) => bank.money[amount] === later.money[amount]);
  return next.light === 1 && !isReady ? READY : old.there * GONE;
}

/**
 * A message on its way. It goes only forward. A copy does not start where a lost message is: the old one
 * goes away at its place, and the new one comes out of the bank. A lost message comes at its place.
 * `waits`: the new one starts only after this part of the motion.
 */
function onWayBetween(before: OnWay, after: OnWay, waits: number, k: number): OnWay {
  if (after.there === 0) {
    return { ...before, there: before.there * (1 - k) };
  }
  if (goesOn(before, after)) {
    return mixAll(before, after, k);
  }
  if (k < waits) {
    return { ...before, there: before.there * (1 - k / waits) };
  }
  return after.light === 0
    ? { ...after, there: within(k, waits, 1) }
    : { ...after, at: after.at * within(k, waits, 1), there: within(k, waits, waits + STARTS) };
}

function between(before: Shot, after: Shot, k: number): Shot {
  // A row can have to wait. Then the new messages start together in all rows.
  const waits = forAll(TRIPS, (trip) =>
    Math.max(...ROWS.map((row) => waitFor(trip, before.rows[row], after.rows[row]))),
  );
  return {
    ...mixAll(before, after, k),
    rows: forAll(ROWS, (row) => {
      const [first, last] = [before.rows[row], after.rows[row]];
      return {
        ...mixAll(first, last, k),
        trips: forAll(TRIPS, (trip) =>
          onWayBetween(first.trips[trip], last.trips[trip], waits[trip], k),
        ),
      };
    }),
  };
}

export const FILM = filmOf(
  [
    ...MOMENTS.map(([name, moment]) => [name, shotFor(moment)] as const),
    ["free", ownShot(START.way, START.copies)] as const,
  ],
  between,
);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
