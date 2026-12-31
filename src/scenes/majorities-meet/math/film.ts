/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment
 * of rest. The timeline goes from shot to shot.
 */
import { filmOf, forAll, lit } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import {
  afterWrite,
  COPIES,
  type Copy,
  everywhere,
  NEW,
  NEXT,
  newestOf,
  OLD,
  type State,
  VALUE_IDS,
  type ValueId,
  WRITE_ORDER,
} from "./copies";

type OfCopies<Value = number> = Readonly<Record<Copy, Value>>;
type OfValues = Readonly<Record<ValueId, number>>;

/** Two groups and all copies: the numbers of the sentence below the picture. */
export interface Sum {
  readonly written: number;
  readonly read: number;
  readonly copies: number;
}
const SUMS = {
  "3 and 3 of 5": { written: 3, read: 3, copies: 5 },
  "3 and 2 of 5": { written: 3, read: 2, copies: 5 },
  "4 and 2 of 5": { written: 4, read: 2, copies: 5 },
} as const satisfies Record<string, Sum>;
const WORDS = {
  finished: "the write is finished",
  open: "the write is not finished",
  waits: "all must wait",
} as const;
/** What the picture says in words, below the copies. */
export const SAID = { ...WORDS, ...SUMS };
export type SaidId = keyof typeof SAID;
export const SAID_IDS = Object.keys(SAID) as readonly SaidId[];

/** Places beside each other, from the left end of the first one to the right end of the last one. */
interface Strip {
  readonly from: number;
  readonly to: number;
  readonly strength: number;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** For each copy: 1 at the value that it has. */
  readonly has: OfCopies<OfValues>;
  /** 1: the copy has the newest value. */
  readonly light: OfCopies;
  readonly off: OfCopies;
  /** 1: another write must wait at this machine. */
  readonly locked: OfCopies;
  /** 1: the reader has the answer of this machine. */
  readonly read: OfCopies;
  readonly got: OfCopies<OfValues>;
  /** The place of each machine, from the left. */
  readonly slot: OfCopies;
  readonly versions: number;
  readonly writeStrip: Strip;
  readonly readStrip: Strip;
  /** 1: the places that both strips have are one part of the picture. */
  readonly joint: number;
  readonly said: Readonly<Record<SaidId, number>>;
  /** 1: the reader takes this value. It is the newest one of all, or an old one. */
  readonly answer: OfValues;
  readonly oldAnswer: OfValues;
}

const inGroup = (group: readonly Copy[]): OfCopies => lit(COPIES, group);
const one = (value: ValueId | null): OfValues => forAll(VALUE_IDS, (id) => (id === value ? 1 : 0));

/** A moment of rest, in the words of the idea. */
interface Moment {
  readonly state: State;
  readonly read?: readonly Copy[];
  readonly off?: readonly Copy[];
  readonly locked?: readonly Copy[];
  /** The machines from the left to the right. */
  readonly order?: readonly Copy[];
  readonly versions?: boolean;
  /** The strips below the two groups. The first one starts at the left, the second one ends at the right. */
  readonly strips?: { readonly write: number; readonly read: number };
  readonly joint?: boolean;
  readonly says?: SaidId;
  /** True: the reader takes the newest value of its group. */
  readonly takes?: boolean;
}

function shotFor({
  state,
  read = [],
  off = [],
  locked = [],
  order = COPIES,
  versions = false,
  strips = { write: 0, read: 0 },
  joint = false,
  says,
  takes = false,
}: Moment): Shot {
  const newest = newestOf(state, COPIES);
  const taken = takes ? newestOf(state, read) : null;
  return {
    has: forAll(COPIES, (copy) => one(state[copy])),
    light: forAll(COPIES, (copy) => (state[copy] === newest ? 1 : 0)),
    off: inGroup(off),
    locked: inGroup(locked),
    read: inGroup(read),
    got: forAll(COPIES, (copy) => one(state[copy])),
    slot: forAll(COPIES, (copy) => order.indexOf(copy)),
    versions: versions ? 1 : 0,
    writeStrip: { from: 0, to: strips.write, strength: strips.write > 0 ? 1 : 0 },
    readStrip: {
      from: COPIES.length - strips.read,
      to: COPIES.length,
      strength: strips.read > 0 ? 1 : 0,
    },
    joint: joint ? 1 : 0,
    said: forAll(SAID_IDS, (id) => (id === says ? 1 : 0)),
    answer: one(taken === newest ? taken : null),
    oldAnswer: one(taken === newest ? null : taken),
  };
}

const old = everywhere(OLD);
/** The first machines of the order have the write. */
export const written = (count: number): State => afterWrite(old, WRITE_ORDER.slice(0, count), NEW);
const three = written(3);
/** Both old copies, and one more. The next write takes the same machines. */
const READER = [1, 3, 4] as const satisfies readonly Copy[];
const LAST_TWO = [1, 3] as const satisfies readonly Copy[];
const next = afterWrite(three, READER, NEXT);
/** The machines in the order of the first write, with the numbers of the values. */
const SORTED = { order: WRITE_ORDER, versions: true } as const satisfies Partial<Moment>;

const BOTH: Moment = {
  state: three,
  read: READER,
  order: WRITE_ORDER,
  strips: { write: 3, read: 3 },
};
const TWO_OFF: Moment = { ...SORTED, state: next, off: LAST_TWO };

const MOMENTS: readonly (readonly [name: string, moment: Moment])[] = [
  ["start", { state: old }],
  ["one is off", { state: old, off: [3] }],
  ["again on", { state: old }],
  ["write one", { state: written(1), says: "finished" }],
  ["write one, read", { state: written(1), read: [3], takes: true, says: "finished" }],
  ["one, again", { state: written(1) }],
  ["write all", { state: written(5), says: "finished" }],
  ["write all, read", { state: written(5), read: [3], takes: true, says: "finished" }],
  ["before it", { state: old, off: [3] }],
  ["all but one", { state: written(4), off: [3], says: "open" }],

  ["majority", { state: old }],
  ["on one", { state: written(1), says: "open" }],
  ["on two", { state: written(2), says: "open" }],
  ["on two, read", { state: written(2), read: READER, takes: true, says: "open" }],
  ["on two, again", { state: written(2), says: "open" }],
  ["on three", { state: three, says: "finished" }],
  ["the question", { state: three }],

  ["try one", { state: three, read: [1] }],
  ["try two", { state: three, read: [1, 3] }],
  ["try three", { state: three, read: READER }],

  ["why", { state: three, read: READER }],
  ["apart", { state: three, read: READER, order: WRITE_ORDER }],
  ["left strip", { state: three, read: READER, order: WRITE_ORDER, strips: { write: 3, read: 0 } }],
  ["both strips", BOTH],
  ["the sum", { ...BOTH, says: "3 and 3 of 5" }],
  ["they meet", { ...BOTH, says: "3 and 3 of 5", joint: true }],
  ["strips away", { state: three, read: READER, order: WRITE_ORDER }],

  ["numbers", { ...SORTED, state: three, read: READER }],
  ["largest", { ...SORTED, state: three, read: READER, takes: true }],
  ["next", { ...SORTED, state: three }],
  ["next, reads", { ...SORTED, state: three, read: READER }],
  ["next, locks", { ...SORTED, state: three, read: READER, locked: READER }],
  ["next, writes", { ...SORTED, state: next, says: "finished" }],

  ["two are off", TWO_OFF],
  ["two are off, read", { ...TWO_OFF, read: [0, 2, 4], takes: true }],
  ["two are off, again", TWO_OFF],
  ["three are off", { ...TWO_OFF, off: READER, says: "waits" }],

  ["sizes", { ...SORTED, state: three }],
  ["read two", { ...SORTED, state: three, read: LAST_TWO, says: "3 and 2 of 5", takes: true }],
  ["write four", { ...SORTED, state: written(4) }],
  [
    "write four, read two",
    { ...SORTED, state: written(4), read: LAST_TWO, says: "4 and 2 of 5", takes: true },
  ],
  ["free", { ...SORTED, state: three }],
];

/** A strip grows when it comes. When it goes, it keeps its places and becomes weak. */
const stripBetween = (before: Strip, after: Strip, mixed: Strip): Strip =>
  after.strength < before.strength ? { ...before, strength: mixed.strength } : mixed;

/** The picture between two shots. */
function between(before: Shot, after: Shot, k: number): Shot {
  const mixed = mixAll(before, after, k);
  return {
    ...mixed,
    writeStrip: stripBetween(before.writeStrip, after.writeStrip, mixed.writeStrip),
    readStrip: stripBetween(before.readStrip, after.readStrip, mixed.readStrip),
  };
}

export const FILM = filmOf(
  MOMENTS.map(([name, moment]) => [name, shotFor(moment)] as const),
  between,
);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The picture when the person clicks the copies to read. */
export const readBy = (state: State, read: readonly Copy[]): Shot =>
  shotFor({ ...SORTED, state, read, takes: true });
