/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit } from "../../../math/film";
import {
  allStart,
  endOf,
  type Held,
  NEEDS,
  onRing,
  PEOPLE,
  type Person,
  type Plans,
  RING,
  RULED,
  type Thing,
  waitOf,
} from "./locks";

export const NOTES = {
  time: "More time does not help.",
  victim: "Many databases stop one person of the ring.",
  limit: "To take a lower lock later, first let go of all.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The questions. The picture has a row of pills with the answers for each one. */
export type Question = "who" | "dan" | "again";
export const QUESTIONS: readonly Question[] = ["who", "dan", "again"];

/** An arm goes from a person to a thing. Each number is from 0 to 1. */
export interface Arm {
  /** How far the arm is out. */
  readonly reach: number;
  /** 1: the hand is on the thing. 0: it stops before the thing. */
  readonly hold: number;
  /** 1: the arm has the head of an arrow. The arrow goes to the second thing. */
  readonly head: number;
  readonly light: number;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** 0: the things stand around a ring. 1: they stand on their levels. */
  readonly levels: number;
  readonly here: Readonly<Record<Person, number>>;
  /** 1: the person is at work. 0: the person is done, or has given up. */
  readonly awake: Readonly<Record<Person, number>>;
  /** The arms to the two things of a person, in the order of `NEEDS`. */
  readonly arms: Readonly<Record<Person, readonly [Arm, Arm]>>;
  readonly bag: number;
  /** 1: the people and the things of the ring lie on a band. */
  readonly ring: number;
  /** The people who are done: the place in the list, and 1 if the name shows. */
  readonly done: Readonly<Record<Person, { readonly place: number; readonly shown: number }>>;
  /** 1: the list says that nobody gets done. */
  readonly nobody: number;
  readonly asks: Readonly<Record<Question, number>>;
  /** 1: the person can turn the arrows. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** What a moment shows. */
interface Moment {
  readonly plans: Plans;
  readonly held: Held;
  /** The arms of these people are bright, although they do not ask for a thing yet. */
  readonly bright?: readonly Person[];
  /** These people have the first lock and do not want the second one yet. */
  readonly calm?: readonly Person[];
  /** All who get done in this part of the story, and how many of them are done now. */
  readonly list: readonly [order: readonly Person[], count: number];
  readonly levels?: boolean;
  readonly bag?: boolean;
  readonly nobody?: boolean;
  readonly ring?: boolean;
  readonly ask?: Question;
  readonly note?: NoteId;
  readonly buttons?: boolean;
}

const one = (yes: boolean | undefined): number => (yes === true ? 1 : 0);
const IN: Arm = { reach: 0, hold: 0, head: 0, light: 0 };

function armsOf(person: Person, moment: Moment): readonly [Arm, Arm] {
  const count = moment.held[person];
  const [first] = moment.plans[person] ?? NEEDS[person];
  const armTo = (thing: Thing): Arm => {
    const isFirst = thing === first;
    if (count === undefined) {
      // The arms come out again as they were: the arrow goes to the second thing.
      return { ...IN, head: isFirst ? 0 : 1 };
    }
    const holds = count > (isFirst ? 0 : 1);
    // With an empty hand, a person asks for the first thing. With one thing, for the second one.
    const asks =
      (count === 0 ? isFirst && waitOf(person, moment.plans, moment.held) !== null : !isFirst) &&
      !(moment.calm ?? []).includes(person);
    return {
      reach: 1,
      hold: one(holds),
      head: one(!isFirst && !holds),
      light: one(holds || asks || (moment.bright ?? []).includes(person)),
    };
  };
  const [a, b] = NEEDS[person];
  return [armTo(a), armTo(b)];
}

function shotAt(moment: Moment): Shot {
  const [order, count] = moment.list;
  const isAwake = (person: Person): boolean => moment.held[person] !== undefined;
  return {
    levels: one(moment.levels),
    here: forAll(PEOPLE, (person) => one(moment.plans[person] !== undefined)),
    awake: forAll(PEOPLE, (person) => one(isAwake(person))),
    arms: forAll(PEOPLE, (person) => armsOf(person, moment)),
    bag: one(moment.bag),
    ring: one(moment.ring),
    done: forAll(PEOPLE, (person) => {
      const place = order.indexOf(person);
      return { place: Math.max(place, 0), shown: one(place >= 0 && place < count) };
    }),
    nobody: one(moment.nobody),
    asks: lit(QUESTIONS, moment.ask === undefined ? [] : [moment.ask]),
    buttons: one(moment.buttons),
    notes: lit(NOTE_IDS, moment.note === undefined ? [] : [moment.note]),
  };
}

/** A line of waiting: Cem and Dan are not there. */
const TWO: Plans = { Ada: NEEDS.Ada, Ben: NEEDS.Ben };
const THREE: Plans = { ...TWO, Cem: NEEDS.Cem };
const FOUR: Plans = { ...THREE, Dan: NEEDS.Dan };

const LINE_START: Held = { Ada: 1, Ben: 1 };
export const RING_START: Held = { Ada: 1, Ben: 1, Cem: 1 };
const lineEnd = endOf(TWO, LINE_START);
/** Dan and Ben give up. The others go on, and then Ben and Dan start again. */
const FREED: Held = { Ada: 1, Cem: 1 };
const freed = endOf(THREE, FREED);
const second = [...freed, "Ben", "Dan"] as const satisfies readonly Person[];
const RULED_START = allStart(RULED);
const ruledEnd = endOf(RULED, RULED_START);

const line = (held: Held, count: number, more: Partial<Moment> = {}) =>
  shotAt({ plans: TWO, held, list: [lineEnd, count], ...more });
const ring = (held: Held, count: number, more: Partial<Moment> = {}) =>
  shotAt({ plans: THREE, held, list: [second, count], ...more });
const all = (held: Held, count: number, more: Partial<Moment> = {}) =>
  shotAt({ plans: FOUR, held, list: [second, count], bag: true, ...more });
const up = (held: Held, count: number, more: Partial<Moment> = {}) =>
  shotAt({ plans: RULED, held, list: [ruledEnd, count], levels: true, ...more });

const STUCK = { nobody: true, ring: true } as const;
const NONE: Held = { Ada: 0, Ben: 0, Cem: 0 };

export const FILM = filmOf<Shot>([
  ["start", line({ Ada: 0, Ben: 0 }, 0)],
  ["one each", line(LINE_START, 0, { calm: ["Ada", "Ben"] })],
  ["Ada waits", line(LINE_START, 0, { calm: ["Ben"] })],
  ["Ben goes on", line({ Ada: 1, Ben: 2 }, 0)],
  ["Ben is done", line({ Ada: 1 }, 1)],
  ["Ada goes on", line({ Ada: 2 }, 1)],
  ["Ada is done", line({}, 2)],

  ["again", ring(RING_START, 0, { calm: ["Cem"], list: [lineEnd, 0] })],
  ["Cem waits", ring(RING_START, 0)],
  ["ask who", ring(RING_START, 0, { ask: "who" })],
  ["nobody", ring(RING_START, 0, { nobody: true })],
  ["ring", ring(RING_START, 0, { ...STUCK, note: "time" })],

  ["Dan", all({ ...RING_START, Dan: 1 }, 0, STUCK)],
  ["ask Dan", all({ ...RING_START, Dan: 1 }, 0, { ...STUCK, ask: "dan" })],
  ["Dan gives up", all(RING_START, 0, STUCK)],
  ["Ben gives up", all(FREED, 0)],
  ["Ada takes the shirt", all({ Ada: 2, Cem: 1 }, 0)],
  ["Ada lets go", all({ Cem: 1 }, 1)],
  ["Cem takes the hat", all({ Cem: 2 }, 1)],
  ["Cem lets go", all({}, 2)],
  ["both again", all({ Ben: 2, Dan: 2 }, 2)],
  ["all done", all({}, 4, { note: "victim" })],

  ["levels", shotAt({ plans: THREE, held: NONE, list: [second, 0], levels: true, bright: RING })],
  ["Ada turns", up(NONE, 0, { bright: RING })],
  ["ask again", up(NONE, 0, { bright: RING, ask: "again" })],
  ["all go up", up(NONE, 0, { bright: RING })],
  ["all start", up(RULED_START, 0)],
  ["Cem has the highest", up({ ...RULED_START, Cem: 2 }, 0)],
  ["Cem is done", up({ Ada: 1, Ben: 0 }, 1)],
  ["Ada has the highest", up({ Ada: 2, Ben: 0 }, 1)],
  ["Ada is done too", up({ Ben: 0 }, 2)],
  ["Ben has both", up({ Ben: 2 }, 2)],
  ["all done, no ring", up({}, 3, { note: "limit" })],

  ["try", tried(RULED)],
]);

/** The last step: the plans of the person. The picture shows the first locks, and the list shows how it ends. */
export function tried(plans: Plans): Shot {
  const held = allStart(plans);
  const done = endOf(plans, held);
  const stuck = onRing(plans, held).length > 0;
  return shotAt({
    plans,
    held,
    list: [done, done.length],
    levels: true,
    bright: RING,
    nobody: stuck,
    ring: stuck,
    buttons: true,
  });
}

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
