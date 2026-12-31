/** The shots of the scene, in order. The time on the CPU is not in a shot: it moves evenly. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { JOBS, type Job } from "./run";

/** The short texts. In the tall form, each of them can have two lines. */
export const NOTES = {
  known: ["All jobs are there, and they only use", "the CPU. Their minutes are known."],
  worker: ["The CPU does one job at a time."],
  mean: ["On average, a job is done", "after 10 minutes."],
  sum: ["The work is 12 minutes in each order.", "Only the waiting changes."],
  wins: ["The mail is done 4 minutes earlier,", "and the photo 1 minute later."],
  proof: ["Here, a swap helps if it puts a shorter job", "first. Now there is no such swap."],
  mail: ["The time of the mail starts when it comes."],
  goesOn: ["If the video goes on, it is 5.5."],
  goal: ["The average should be small."],
  photo: ["The time of the photo also starts", "when it comes."],
  photoFirst: ["If the photo goes first, it is 7.5."],
  never: ["This occurs if new short jobs", "come all the time."],
  lengths: ["Turns also work", "if nobody knows the lengths."],
  waited: ["One after the other, the mail", "waited for 11 minutes."],
  best: ["Short first, it is only 6."],
  price: ["With equal lengths, the average rises.", "On a real CPU, each change also costs time."],
  aim: ["Find the order with the average 6."],
} as const;
type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** 1: the rows show. 0: they are away, and another run can start. */
  readonly seen: number;
  /** 1: the lengths of the jobs are known, so each row shows the work that is left. */
  readonly known: number;
  /** How many swaps are done: a place in `SWAPS`. */
  readonly swap: number;
  /** 1: the scene talks about the row of this job. */
  readonly row: Readonly<Record<Job, number>>;
  /** 1: the scene talks about the time in which this job has the CPU. */
  readonly runner: Readonly<Record<Job, number>>;
  /** 1: the average shows, if all jobs are done. */
  readonly average: number;
  /** 1: the answers to the question show. */
  readonly who: number;
  /** 1: the person can change the order. */
  readonly free: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const START: Shot = {
  seen: 1,
  known: 1,
  swap: 0,
  row: lit(JOBS, JOBS),
  runner: lit(JOBS, JOBS),
  average: 0,
  who: 0,
  free: 0,
  notes: lit(NOTE_IDS, []),
};
const note = (shown: NoteId) => ({ notes: lit(NOTE_IDS, [shown]) });
const rows = (...bright: readonly Job[]) => ({ row: lit(JOBS, bright) });
const ALL = { ...rows(...JOBS), runner: START.runner };

export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes }, [
    ["start", note("known")],
    ["runs", note("worker")],
    ["average", { average: 1, ...note("mean") }],

    ["mail waits", rows("mail")],
    ["video blocks", { ...ALL, runner: lit(JOBS, ["video"]) }],

    ["before", { ...ALL, ...note("sum") }],
    ["first swap", { swap: 1, ...rows("photo", "mail"), ...note("wins") }],
    ["second swap", { swap: 2, ...rows("video", "mail") }],
    ["third swap", { swap: 3, ...rows("video", "photo") }],
    ["sorted", { ...ALL, ...note("proof") }],

    ["away", { seen: 0, average: 0 }],
    ["late", { seen: 1 }],
    ["mail comes", {}],
    ["mail first", note("mail")],
    ["mail done", {}],
    ["mail average", { average: 1, ...note("goesOn") }],
    ["away again", { seen: 0, average: 0 }],
    ["photo late", { seen: 1 }],
    ["ask", { who: 1, ...note("goal") }],
    ["video goes on", { who: 0 }],
    ["photo waits", note("photo")],
    ["photo average", { average: 1, ...note("photoFirst") }],
    ["for ever", { ...rows(), ...note("never") }],

    ["away for turns", { ...ALL, seen: 0, known: 0, average: 0 }],
    ["turns", { seen: 1, ...note("lengths") }],
    ["soon", note("waited")],
    ["all done", { average: 1, ...note("best") }],
    ["price", note("price")],

    ["away at last", { seen: 0, known: 1, swap: 0, average: 0 }],
    ["try", { seen: 1, average: 1, free: 1, ...note("aim") }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
