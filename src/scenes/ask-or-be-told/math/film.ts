/** The shots of the scene: one hour or all rows, the messages, the numbers, the notes and the question. */
import { filmWith, forAll, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smoother, within } from "../../../math/motion";
import {
  CHANGES,
  changeOf,
  END,
  endOf,
  LOST_ROW,
  longestOf,
  oldFor,
  PERIODS,
  questionsOf,
  STORY_ROW,
  type Ways,
} from "./hour";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  blind: ["Nobody has told the phone,", "and it has not asked."],
  answer: ["The question of 9:20 came too early.", "The next one, at 9:40, brings the new gate."],
  rows: ["Each row is the same hour.", "Only the time of the change is another one."],
  nearly: ["The longest pieces begin", "just after a question."],
  cost: [
    "The time is shorter, but two times as many",
    "questions go out, also if nothing changes.",
  ],
  asks: ["NFS asks if its copy of a file is old.", "On Linux, it then waits 3 to 60 seconds."],
  list: ["The call takes a minute. The airline needs", "a list of all phones that have a copy."],
  told: [
    "The airline promises to call. In the file",
    "system AFS, this promise is named a callback.",
  ],
  silence: ["For the phone, a lost call looks the same", "as an hour without a change."],
  others: ["In all other rows, the call arrives.", "There, the copy is old for one minute only."],
  together: ["The file system AFS did both. Its computers", "also asked every ten minutes."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The times at which a question can stand. */
export const QUESTIONS = questionsOf(10);
/** The times that the line of time can name. */
export const TIMES = [0, ...QUESTIONS];
type Word = "old for" | "longest";

/** The state of the picture at a moment of rest. */
export interface Shot {
  /** The time that the strips have reached, in minutes. */
  readonly now: number;
  /** From 0 to 1, as the numbers below. 1: the phone has its copy. */
  readonly phone: number;
  /** 0: one hour, with a strip for the airline and one for the phone. 1: twelve rows. */
  readonly rows: number;
  /** For each row, the minute at which the copy is no longer old. */
  readonly ends: readonly number[];
  readonly questions: Readonly<Record<number, number>>;
  /** The times below the picture. Each question has its time there. */
  readonly times: Readonly<Record<number, number>>;
  /** 1: the call of the one hour has arrived. */
  readonly call: number;
  /** 1: the light is on the old gate of the airline, on its new gate, or on the new copy. */
  readonly first: number;
  readonly change: number;
  readonly copy: number;
  /** 0: the strip of the phone is one piece, because nobody talks about its old gate yet. 1: that piece is bright. */
  readonly old: number;
  /** 1: the row that loses its call shows nothing after the change. */
  readonly unknown: number;
  /** 1: a question mark stands there. */
  readonly mark: number;
  /** The row whose time is bright, or null. */
  readonly pick: number | null;
  /** The number at the bottom and the word before it, and the number of messages. Empty: none. */
  readonly number: string;
  readonly word: Word;
  readonly cost: string;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the answers to the question show. */
  readonly ask: number;
  /** 1: a person can click. */
  readonly free: number;
}

/** What the picture shows of the ways to hear of a change. */
const by = (ways: Ways) => ({
  ends: CHANGES.map((_, row) => endOf(row, ways) ?? END),
  questions: lit(QUESTIONS, questionsOf(ways.every)),
  times: lit(TIMES, [0, ...questionsOf(ways.every === 0 ? 20 : ways.every)]),
});
const minutes = (time: number | null): string => (time === null ? "no limit" : `${time} min`);
const costOf = ({ every, calls }: Ways): string => {
  const asked = every === 0 ? "no questions" : `${questionsOf(every).length} questions in one hour`;
  return calls ? `${asked}, 1 call for each change` : asked;
};
/** The number for one row, and the number for all rows. */
const one = (ways: Ways) => ({
  number: minutes(oldFor(STORY_ROW, ways)),
  word: "old for" as const,
  cost: costOf(ways),
});
const all = (ways: Ways) => ({
  number: minutes(longestOf(ways)),
  word: "longest" as const,
  cost: costOf(ways),
});

const nothing: Ways = { every: 0, calls: false, lost: null };
const asking = (every: number): Ways => ({ ...nothing, every });
const told: Ways = { ...nothing, calls: true };
/** All calls arrive, but nobody knows yet what the row without its call shows. */
const unknown = {
  ...by(told),
  ends: by(told).ends.map((end, row) => (row === LOST_ROW ? changeOf(row) : end)),
};
const silent: Ways = { ...told, lost: LOST_ROW };
/** Both ways, and one lost call. The last step begins with it. */
export const BOTH: Ways = { ...silent, every: 20 };
/** The same as values of the controls. */
export const FIRST = {
  every: PERIODS.indexOf(BOTH.every),
  calls: Number(BOTH.calls),
  lost: (BOTH.lost ?? -1) + 1,
} as const;

const START: Shot = {
  now: 17,
  phone: 0,
  rows: 0,
  ...by(nothing),
  call: 0,
  first: 0,
  change: 0,
  copy: 0,
  old: 0,
  unknown: 0,
  mark: 0,
  pick: null,
  number: "",
  word: "old for",
  cost: "",
  notes: lit(NOTE_IDS, []),
  ask: 0,
  free: 0,
};
/** These parts are there for one shot only. */
const ONCE = {
  first: 0,
  change: 0,
  copy: 0,
  mark: 0,
  number: "",
  cost: "",
  notes: START.notes,
  ask: 0,
};
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });

/**
 * A question ends all pieces that it meets, also while the picture moves. So a piece is short before the
 * line of its question is full, and it is long after this line has gone.
 */
function messagesBetween(before: Shot, after: Shot, way: number): Pick<Shot, "ends" | "questions"> {
  const [first, last] = [smoother(within(way, 0, 0.6)), smoother(within(way, 0.4, 1))];
  const on = (from: number, to: number, isFirst: boolean) => mix(from, to, isFirst ? first : last);
  return {
    ends: before.ends.map((end, row) => {
      const next = after.ends[row] ?? end;
      return on(end, next, next < end);
    }),
    questions: forAll(QUESTIONS, (time) => {
      const [was, is] = [before.questions[time] ?? 0, after.questions[time] ?? 0];
      return on(was, is, is < was);
    }),
  };
}

/** The picture between two shots. The words of both are there, and the numbers are on their way. */
export interface Moment {
  readonly shot: Shot;
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}

export const FILM = filmWith<Shot, Moment>(
  shotsFrom<Shot>(START, ONCE, [
    ["begin", { first: 1 }],
    ["copy", { phone: 1, now: 22, copy: 1 }],
    ["change", { now: 46, change: 1 }],
    ["still", { now: END, old: 1, ...note("blind") }],
    ["asks", { ...by(asking(20)), ...one(asking(20)), ...note("answer") }],

    ["all", { rows: 1, ...all(asking(20)), number: "", ...note("rows") }],
    ["longest", { ...all(asking(20)), ...note("nearly") }],
    ["more", { ...by(asking(10)), ...all(asking(10)), ...note("cost") }],
    // The numbers of the phone are not the numbers of a file system.
    ["files", note("asks")],

    ["nothing", { ...by(nothing), cost: costOf(nothing) }],
    ["one hour", { rows: 0, cost: costOf(nothing) }],
    ["call", { ...by(told), ...one(told), call: 1, change: 1, ...note("list") }],
    ["all told", { rows: 1, ...all(told), ...note("told") }],

    ["lost", { ...unknown, unknown: 1, mark: 1, pick: LOST_ROW, cost: costOf(told) }],
    ["ask", { mark: 1, cost: costOf(told), ask: 1 }],
    ["no limit", { ...by(silent), ...all(silent), ...note("silence") }],
    ["both", { ...by(BOTH), ...all(BOTH), unknown: 0, ...note("others") }],
    ["together", { ...all(BOTH), ...note("together") }],

    // The same picture as before the first click, so nothing jumps.
    ["try", { ...all(BOTH), free: 1 }],
  ]),
  (before, after, way) => {
    const k = smoother(way);
    const shot = { ...mixAll(before, after, k), ...messagesBetween(before, after, way) };
    return { shot, before, after, k };
  },
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** The last step, with the ways that the person has chosen. */
export function tried(ways: Ways): Moment {
  const shot: Shot = {
    ...FILM.at(shotOf("try")).after,
    ...by(ways),
    ...all(ways),
    pick: ways.calls ? ways.lost : null,
  };
  return { shot, before: shot, after: shot, k: 0 };
}
