/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit } from "../../../math/film";
import { AFTER, BEFORE, BETWEEN, type Repair } from "./visit";

export const NOTES = {
  kept: "The bread stays, but the wake-up is gone.",
  name: "Programmers call this a lost wakeup.",
  wait: "wait() unlocks and sleeps in one step.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The questions. The picture has a row of pills with the answers for each one. */
export type Question = "early" | "between" | "unlock";
export const QUESTIONS: readonly Question[] = ["early", "between", "unlock"];

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** The time now. Nothing shows that is after it. */
  readonly now: number;
  /** When Ben wants to come. It changes only while nothing shows. */
  readonly wants: number;
  /** 1: Ada holds a lock from the look to the sleep. It changes only while nothing shows. */
  readonly lock: number;
  /** 1: Ben leaves a note on an empty bench. */
  readonly note: number;
  readonly asks: Readonly<Record<Question, number>>;
  /** 1: the person can choose when Ben comes, and the repair. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** The count of the minutes on the clock. The picture ends half a minute after the last one. */
export const TIMES = 7;
export const END = TIMES + 0.5;
/** Nothing has happened yet. */
const EARLY = 1.4;

interface More {
  readonly lock?: boolean;
  readonly ask?: Question;
  readonly note?: NoteId;
}

/** The picture of a day at a time. */
const during = (wants: number, now: number, more: More = {}): Shot => ({
  now,
  wants,
  lock: more.lock === true ? 1 : 0,
  note: 0,
  asks: lit(QUESTIONS, more.ask === undefined ? [] : [more.ask]),
  buttons: 0,
  notes: lit(NOTE_IDS, more.note === undefined ? [] : [more.note]),
});

const LOCK = { lock: true } as const;

export const FILM = filmOf<Shot>([
  ["start", during(AFTER, EARLY)],
  ["Ada comes", during(AFTER, 2.7)],
  ["Ada looks", during(AFTER, 3.4)],
  ["Ada sleeps", during(AFTER, 5.7)],
  ["Ben comes", during(AFTER, 6.4)],
  ["Ada eats", during(AFTER, END)],

  ["next day", during(AFTER, EARLY)],
  ["next day, empty", during(BEFORE, EARLY)],
  ["Ben is early", during(BEFORE, 2.55)],
  ["ask early", during(BEFORE, 2.55, { ask: "early" })],
  ["bread is there", during(BEFORE, 4)],
  ["not kept", during(BEFORE, 4, { note: "kept" })],

  ["third day", during(BEFORE, EARLY)],
  ["third day, empty", during(BETWEEN, EARLY)],
  ["no bread yet", during(BETWEEN, 3.4)],
  ["Ben is between", during(BETWEEN, 4.55)],
  ["ask between", during(BETWEEN, 4.55, { ask: "between" })],
  ["asleep", during(BETWEEN, END)],
  ["lost", during(BETWEEN, END, { note: "name" })],

  ["same day", during(BETWEEN, EARLY)],
  ["same day, lock", during(BETWEEN, EARLY, LOCK)],
  ["Ada locks", during(BETWEEN, 3.4, LOCK)],
  ["Ben waits", during(BETWEEN, 4.75, LOCK)],
  ["ask unlock", during(BETWEEN, 4.75, { ...LOCK, ask: "unlock" })],
  ["one step", during(BETWEEN, 5.45, { ...LOCK, note: "wait" })],
  ["Ben finds Ada", during(BETWEEN, 5.9, { ...LOCK, note: "wait" })],
  ["Ada eats again", during(BETWEEN, END, LOCK)],

  ["last day", during(BETWEEN, EARLY, LOCK)],
  ["last day, empty", during(BETWEEN, EARLY)],
  ["try", tried(BETWEEN, "none")],
]);

/** The last step: the person says when Ben comes, and which repair there is. */
export function tried(wants: number, repair: Repair): Shot {
  return {
    ...during(wants, END, { lock: repair === "lock" }),
    note: repair === "note" ? 1 : 0,
    buttons: 1,
  };
}

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
