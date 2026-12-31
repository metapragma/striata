/** The shots of the scene, in order. The time on the CPU is not in a shot: it moves evenly. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { JOBS, type PerJob } from "./run";

/** The short texts. In the tall form, each of them can have two lines. */
export const NOTES = {
  part: ["So of 6 minutes,", "they should get 3, 2 and 1."],
  equal: ["If two counts are equal,", "the upper job goes first."],
  wrong: ["The game should get 3 times", "as much as the backup."],
  divided: ["Take any number, here 6,", "and divide it by the share."],
  why: ["It had 2 minutes already,", "but its count is only 4."],
  exact: ["So each job has", "exactly its share."],
  gap: ["While all want the CPU,", "no count is more than 6 ahead."],
  ready: ["Of 3 minutes, the video gets 2", "and the backup gets 1."],
  longer: ["After a longer pause,", "they wait even longer."],
  level: ["It gets the smallest count", "of the others."],
  lost: ["The game had 9 of 24 min.", "Without a pause, it gets 12."],
  often: ["A job that often pauses", "can get less than its share."],
  own: ["A new run without a pause.", "A share can be 1, 2 or 3."],
} as const;
type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** For each job, 1: its pieces, its mark and its CPU time show. 0: they are away, and the time can jump. */
  readonly seen: PerJob;
  /** 1: the share of each job shows. */
  readonly shares: number;
  /** 1: each job has a mark at its count, and its CPU time shows. */
  readonly counted: number;
  /** 0: a minute counts the same for all jobs. 1: it counts less for a larger share. */
  readonly weighted: number;
  /** 1: the job that goes next has the word "next". */
  readonly next: number;
  /** 1: the CPU times are the answer. */
  readonly exact: number;
  /** 0: the rows go up to 12. 1: they go up to 30. */
  readonly far: number;
  /** 1: the game does not want the CPU. */
  readonly asleep: number;
  /** 1: the distance between the game and the others shows. */
  readonly behind: number;
  /** 1: a line from the others to the row of the game. */
  readonly line: number;
  /** 1: after the pause, the game has moved up to the others. */
  readonly up: number;
  /** 1: the answers to the question show. */
  readonly who: number;
  /** 1: the person can change the shares. */
  readonly free: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

const START: Shot = {
  seen: lit(JOBS, JOBS),
  shares: 0,
  counted: 0,
  weighted: 0,
  next: 0,
  exact: 0,
  far: 0,
  asleep: 0,
  behind: 0,
  line: 0,
  up: 0,
  who: 0,
  free: 0,
  notes: lit(NOTE_IDS, []),
};
const note = (shown: NoteId) => ({ notes: lit(NOTE_IDS, [shown]) });

export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes }, [
    ["jobs", {}],
    ["shares", { shares: 1, ...note("part") }],

    ["counts", { counted: 1 }],
    ["smallest first", note("equal")],
    ["all the same", note("wrong")],
    ["counts less", { weighted: 1, ...note("divided") }],

    ["again", {}],
    ["ask", { who: 1 }],
    ["next", { who: 0, next: 1, ...note("why") }],
    ["last one", { next: 0 }],
    ["exact", { exact: 1, ...note("exact") }],
    ["close", { exact: 0, ...note("gap") }],

    ["pause", { asleep: 1 }],
    ["farther", { far: 1 }],
    ["two share", note("ready")],
    ["far behind", { asleep: 0, behind: 1, line: 1 }],
    ["alone", { behind: 0 }],
    ["others wait", { line: 0, ...note("longer") }],

    ["not yet", { seen: lit(JOBS, ["video", "backup"]) }],
    ["once more", { seen: lit(JOBS, JOBS), behind: 1, line: 1 }],
    ["up", { behind: 0, up: 1, ...note("level") }],
    ["all run", { line: 0 }],
    ["price", note("lost")],
    ["often", note("often")],

    ["away", { seen: lit(JOBS, []) }],
    ["own", { seen: lit(JOBS, JOBS), up: 0, next: 1, free: 1, ...note("own") }],
  ]),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
