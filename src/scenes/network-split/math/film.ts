/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment
 * of rest. The timeline goes from shot to shot.
 */
import { filmOf, forAll, lit } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import {
  afterWrite,
  answerOf,
  CUTS,
  type Cut,
  everywhere,
  MACHINES,
  type Machine,
  NEW,
  OLD,
  OTHER,
  type Rule,
  type Say,
  type State,
  sideOf,
  VALUES,
  type Value,
  type Verdict,
  verdictOn,
  writeWith,
} from "./split";

/** The two things that can have happened at the left side. Each one has its own row. */
export const PASTS = ["moved", "nobody"] as const;
export type Past = (typeof PASTS)[number];
export const SIDES = ["left", "right"] as const;
export type Side = (typeof SIDES)[number];

/** What a side says. "?": it has the question, and it has not said anything. */
export const SAYS = ["?", ...VALUES, "no answer"] as const;
export type Said = (typeof SAYS)[number];
export const VERDICTS = ["newest", "old", "wrong", "no help"] as const satisfies Verdict[];
/** The name of a row. */
export const HEADS = ["Rome written", "nobody wrote", "Rome refused"] as const;
export type Head = (typeof HEADS)[number];
/** The writes at the two ends of the row, and what became of them. */
export const WRITES = ["asks", "done", "refused"] as const;
export type Write = (typeof WRITES)[number];
export const WRITER_AT = { left: NEW, right: OTHER } as const satisfies Record<Side, Value>;
/** The newest value below the one row. Two sides that write can have two of them. */
export const NEWEST = ["Rome", "Oslo", "Rome or Kyiv"] as const;
export type Newest = (typeof NEWEST)[number];

type Lights<Key extends string | number> = Readonly<Record<Key, number>>;

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** 0: one large row. 1: two small rows, one for each past. */
  readonly apart: number;
  readonly rows: Readonly<
    Record<
      Past,
      {
        readonly has: Readonly<Record<Machine, Lights<Value>>>;
        readonly head: Lights<Head>;
        readonly newest: Lights<Value>;
        readonly verdict: Lights<Verdict>;
      }
    >
  >;
  /** For each connection: 1 if it is cut. */
  readonly cut: Lights<(typeof CUTS)[number]>;
  /** 1: the right side cannot see the left side. */
  readonly cover: number;
  /** 1: a band and lines show that the right sides are equal. */
  readonly same: number;
  readonly sides: Readonly<
    Record<
      Side,
      {
        /** The first machine and the last one. */
        readonly from: number;
        readonly to: number;
        /** 1: the scene talks about this side. */
        readonly light: number;
        readonly says: Lights<Said>;
        readonly write: Lights<Write>;
      }
    >
  >;
  /** 1: the count of the machines is below each side. */
  readonly counts: number;
  readonly newest: Lights<Newest>;
  /** 1: the person asks this machine. */
  readonly asked: Lights<Machine>;
}

/** A moment of rest, in the words of the idea. */
interface Moment {
  readonly state: State;
  readonly cut?: Cut;
  /** Two rows: the name of the first one, and its newest value. */
  readonly two?: { readonly head: Head; readonly newest: Value };
  readonly judged?: boolean;
  readonly same?: boolean;
  readonly cover?: boolean;
  /** The scene does not talk about this side. */
  readonly quiet?: Side;
  readonly says?: Partial<Record<Side, Said>>;
  readonly writes?: Partial<Record<Side, Write>>;
  readonly counts?: boolean;
  readonly newest?: Newest;
  readonly asked?: Machine;
}

const one = <Key extends string>(keys: readonly Key[], key: Key | undefined): Lights<Key> =>
  lit(keys, key === undefined ? [] : [key]);
const isSaid = (said: Said | undefined): said is Say => said !== undefined && said !== "?";

const old = everywhere(OLD);

function shotFor({
  state,
  cut = 3,
  two,
  judged = false,
  same = false,
  cover = false,
  quiet,
  says = {},
  writes = {},
  counts = false,
  newest,
  asked,
}: Moment): Shot {
  const row = (has: State, head: Head | undefined, truth: Value | undefined) => {
    const isJudged = judged && truth !== undefined && isSaid(says.right);
    return {
      has: forAll(MACHINES, (machine) => one(VALUES, has[machine])),
      head: one(HEADS, head),
      newest: one(VALUES, truth),
      verdict: one(VERDICTS, isJudged ? verdictOn(says.right as Say, truth) : undefined),
    };
  };
  const ends = {
    left: sideOf(cut, 0),
    right: cut === 0 ? [] : sideOf(cut, 4),
  };
  return {
    apart: two === undefined ? 0 : 1,
    rows: {
      moved: row(state, two?.head, two?.newest),
      nobody: two === undefined ? row(old, undefined, undefined) : row(old, "nobody wrote", OLD),
    },
    cut: lit(CUTS, cut === 0 ? [] : [cut]),
    cover: cover ? 1 : 0,
    same: same ? 1 : 0,
    sides: forAll(SIDES, (side) => ({
      from: ends[side][0] ?? MACHINES.length,
      to: ends[side].at(-1) ?? MACHINES.length,
      light: side === quiet ? 0 : 1,
      says: one(SAYS, says[side]),
      write: one(WRITES, writes[side]),
    })),
    counts: counts ? 1 : 0,
    newest: one(NEWEST, newest),
    asked: lit(MACHINES, asked === undefined ? [] : [asked]),
  };
}

const [leftSide, rightSide] = [sideOf(3, 0), sideOf(3, 4)];
const moved = afterWrite(old, leftSide, NEW);
const both = afterWrite(moved, rightSide, OTHER);

const MOVED: Moment = { state: moved, writes: { left: "done" }, newest: "Rome" };
const TWO: Moment = { state: moved, two: { head: "Rome written", newest: NEW }, same: true };
const tested = (right: Say): Moment => ({ ...TWO, says: { right }, judged: true });

/** The picture when the person has a cut, a rule and a machine to ask. */
export function ownShot(cut: Cut, rule: Rule, asked: Machine | undefined): Shot {
  const { state, isDone, newest } = writeWith(cut, rule);
  const side = asked === undefined ? undefined : cut === 0 || asked < cut ? "left" : "right";
  const says = asked === undefined ? null : answerOf(cut, rule, asked);
  /** With a majority, one side refuses. */
  const quiet = rule !== "majority" || cut === 0 ? undefined : isDone ? "right" : "left";
  return shotFor({
    state,
    cut,
    writes: { left: isDone ? "done" : "refused" },
    newest: newest === NEW ? "Rome" : "Oslo",
    counts: rule === "majority",
    ...(quiet === undefined ? {} : { quiet }),
    ...(side === undefined ? {} : { says: { [side]: says ?? "no answer" } }),
    ...(asked === undefined ? {} : { asked }),
  });
}

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["start", { state: old, cut: 0 }],
  ["cut", { state: old }],
  ["asks to write", { state: old, writes: { left: "asks" }, newest: "Oslo" }],
  ["written", MOVED],
  ["a reader", { ...MOVED, says: { right: "?" } }],

  ["covered", { state: moved, cover: true, says: { right: "?" } }],
  ["perhaps Rome", { state: moved, says: { right: "?" } }],
  ["perhaps nobody", { ...TWO, same: false, says: { right: "?" } }],
  ["the same", { ...TWO, quiet: "left", says: { right: "?" } }],

  ["say Oslo", tested(OLD)],
  ["say Rome", tested(NEW)],
  ["say nothing", tested("no answer")],
  [
    "refuse the write",
    {
      ...tested(OLD),
      state: old,
      two: { head: "Rome refused", newest: OLD },
    },
  ],

  ["the risk", tested(OLD)],

  ["one row", MOVED],
  ["both answer", { ...MOVED, says: { left: NEW, right: OLD } }],
  [
    "both write",
    {
      state: both,
      writes: { left: "done", right: "done" },
      says: { left: NEW, right: OTHER },
      newest: "Rome or Kyiv",
    },
  ],
  [
    "a majority",
    {
      ...MOVED,
      counts: true,
      quiet: "right",
      writes: { left: "done", right: "refused" },
      says: { left: NEW, right: "no answer" },
    },
  ],
  ["repaired", { state: moved, cut: 0, newest: "Rome" }],
  ["all equal", { state: everywhere(NEW), cut: 0, newest: "Rome" }],
  ["again", { state: old, cut: 0, newest: "Oslo" }],
  ["again, cut", { state: old, newest: "Oslo" }],
];

/** Where the person starts: the cut of the steps, and each side goes on. */
export const START = { cut: 3, rule: "each side" } as const;

const total = (lights: Lights<Said>): number => SAYS.reduce((sum, key) => sum + lights[key], 0);

/** The picture between two shots. What a side has said keeps its width when it goes. */
function between(before: Shot, after: Shot, k: number): Shot {
  const mixed = mixAll(before, after, k);
  return {
    ...mixed,
    sides: forAll(SIDES, (side) => {
      const [first, last] = [before.sides[side], after.sides[side]];
      const { from, to } = total(first.says) > 0 || first.to === last.to ? first : last;
      return { ...mixed.sides[side], from, to };
    }),
  };
}

export const FILM = filmOf(
  [
    ...MOMENTS.map(([name, moment]) => [name, shotFor(moment)] as const),
    ["free", ownShot(START.cut, START.rule, undefined)] as const,
  ],
  between,
);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
