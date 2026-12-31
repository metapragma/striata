/** The shots of the scene: the notes, the question and the buttons. The time runs on its own. */
import { filmOf, lit, shotsFrom } from "../../../math/film";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  alone: ["If not, a reader could see", "half of a change."],
  lock: ["A lock decides who may start.", "This one is a reader-writer lock."],
  starves: ["To wait without an end is called", "starvation."],
  real: ["The language Go does this. The usual", "lock of Linux threads lets readers pass."],
  again: ["If Ben now asks for the lock again,", "nobody can go on: a deadlock."],
  database: ["In Postgres, an ALTER TABLE that waits", "can stop all new queries of its table."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The state of the picture at a moment of rest. All numbers go from 0 to 1. */
export interface Shot {
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the time that Ada has waited is the answer. */
  readonly answer: number;
  /** 1: the answers to the question show. */
  readonly ask: number;
  /** 1: a person can click the readers and the rule. */
  readonly free: number;
}

const START: Shot = { notes: lit(NOTE_IDS, []), answer: 0, ask: 0, free: 0 };
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });

/** All parts are there for one shot only. */
export const FILM = filmOf(
  shotsFrom(START, START, [
    ["start", {}],
    ["alone", note("alone")],
    ["share", note("lock")],
    ["no gap", {}],
    ["never", note("starves")],
    ["at last", {}],
    ["late", { answer: 1 }],
    ["back", {}],
    ["ask", { ask: 1 }],
    ["answer", {}],
    ["soon", { answer: 1 }],
    ["together", {}],
    ["price", note("real")],
    ["long", {}],
    ["again", note("again")],
    ["all wait", note("database")],
    ["after", {}],
    ["try", { answer: 1, free: 1 }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
