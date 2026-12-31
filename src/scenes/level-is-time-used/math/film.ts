/** The shots of the scene, in order. The time on the CPU is not in a shot: it moves evenly. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { COLUMNS, type Column } from "./form";

/** The short texts. In the tall form, each of them can have two lines. */
export const NOTES = {
  guess: ["It can be short, so it is treated", "as a short one."],
  highest: ["The video had to wait,", "although it came first."],
  meaning: ["Here, it does not say", "how important a job is."],
  pause: ["The break is short:", "no other job gets a minute."],
  zero: ["The number below its name", "still counts all minutes."],
  sinks: ["Its 5 minutes count now,", "so it sinks to the bottom."],
  nothing: ["The video did not get a minute", "since the game came."],
  turns: ["On one level, they get", "one minute each, in turns."],
  waits: ["Each mail is short,", "and the CPU is never free."],
  since: ["The levels count from 0 again.", "The CPU time goes on."],
  own: ["A new run.", "The game makes breaks."],
  // The person has chosen both rules: then the lift changes nothing.
  noMails: ["No new mails:", "the lift does not help."],
} as const;
type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** 1: the jobs show. 0: they are away, and another run can start. */
  readonly seen: number;
  /** 1: the name of the job shows above its column. */
  readonly there: Readonly<Record<Column, number>>;
  /** 1: the block of the job is on its level. */
  readonly placed: Readonly<Record<Column, number>>;
  /** 1: the scene talks about the jobs that wait. */
  readonly waiting: number;
  /** 1: at the minute of the new count, all minutes of a job count. */
  readonly recount: number;
  /** 1: at the minute of the lift, all jobs are at the top. */
  readonly lift: number;
  /** 1: the answers to the question show. */
  readonly start: number;
  /** 1: the person can choose the rules. */
  readonly free: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const jobs = (...here: readonly Column[]) => ({
  there: lit(COLUMNS, here),
  placed: lit(COLUMNS, here),
});
const START: Shot = {
  seen: 1,
  ...jobs("video"),
  waiting: 0,
  recount: 0,
  lift: 0,
  start: 0,
  free: 0,
  notes: lit(NOTE_IDS, []),
};
const note = (shown: NoteId) => ({ notes: lit(NOTE_IDS, [shown]) });

export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes }, [
    ["one job", {}],
    ["as if short", note("guess")],
    ["works", {}],

    ["mail comes", jobs("video", "mail")],
    ["mail first", {}],
    ["mail done", note("highest")],

    ["photo comes", { there: lit(COLUMNS, ["video", "mail", "photo"]) }],
    ["ask", { start: 1 }],
    ["photo starts", { start: 0, ...jobs("video", "mail", "photo") }],
    ["photo works", {}],
    ["meaning", note("meaning")],

    ["short ones go", jobs("video")],
    ["game comes", jobs("video", "game")],
    ["game works", {}],
    ["break", note("pause")],
    ["zero", note("zero")],
    ["again", {}],
    ["still up", { waiting: 1, ...note("nothing") }],
    ["count all", { waiting: 0, recount: 1, ...note("sinks") }],
    ["turns", note("turns")],

    ["mails", jobs("video", "mail", "game")],
    ["they wait", { waiting: 1, ...note("waits") }],
    ["lift", { waiting: 0, lift: 1, ...note("since") }],
    ["all take turns", {}],

    ["away", { seen: 0 }],
    ["own", { seen: 1, free: 1, ...jobs("video", "game"), ...note("own") }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
