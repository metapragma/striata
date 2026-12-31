/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit } from "../../../math/film";
import {
  BOTH,
  endOf,
  FIVE_EACH,
  historyOf,
  LATER,
  PEOPLE,
  type Person,
  type Run,
  realAt,
  tryAt,
} from "./stock";

export const NOTES = {
  name: "A lost update: Ada's change is gone.",
  step: "The check and the write must be one step.",
  version: "Systems count the writes: a 10 can come back.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The questions. The picture has a row of pills with the answers for each one. */
export type Question = "writes" | "high" | "again";
export const QUESTIONS: readonly Question[] = ["writes", "high", "again"];

/** The most sales of one person in a run. Each shot has this many places for each person. */
const MOST = 5;
/** A sale that the run does not have: it never starts. */
const NEVER = 99;

export interface Work {
  readonly sells: number;
  readonly read: number;
  readonly write: number;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** The time now. Nothing shows that is after it. */
  readonly now: number;
  /** How many minutes the picture has room for. */
  readonly span: number;
  /** 1: the times of the clock show. */
  readonly clock: number;
  /** The sales of each person, in order. */
  readonly work: Readonly<Record<Person, readonly Work[]>>;
  /** 1: each write checks the copy. It changes only while no work shows. */
  readonly check: number;
  /** 1: the last number is right, and the picture says it. */
  readonly right: number;
  readonly asks: Readonly<Record<Question, number>>;
  /** 1: the person can choose when Ben reads, and if there is a check. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** The count of the minutes on the clock. */
export const TIMES = 7;
/** A day with two sales, and a day with ten. */
const DAYS = {
  two: { span: TIMES, clock: 1, start: 1.5 },
  ten: { span: 27, clock: 0, start: 3.5 },
} as const;
const after = (minute: number): number => minute + 0.5;

const workOf = (run: Run, person: Person): readonly Work[] => {
  const own = run
    .filter((sale) => sale.person === person)
    .sort((a, b) => a.read - b.read)
    .map(({ sells, read, write }): Work => ({ sells, read, write }));
  return [
    ...own,
    ...Array.from({ length: MOST - own.length }, () => ({ sells: 1, read: NEVER, write: NEVER })),
  ];
};
/** The run of a shot, also while the picture is on its way between two shots. */
export const runOf = ({ work }: Shot): Run =>
  PEOPLE.flatMap((person) => work[person].map((own) => ({ person, ...own })));

interface More {
  readonly check?: boolean;
  readonly right?: number;
  readonly ask?: Question;
  readonly note?: NoteId;
  readonly buttons?: number;
}

/** The picture of a run at a time. */
function during(run: Run, now: number, more: More = {}, day: keyof typeof DAYS = "two"): Shot {
  const { span, clock } = DAYS[day];
  return {
    now,
    span,
    clock,
    work: { Ada: workOf(run, "Ada"), Ben: workOf(run, "Ben") },
    check: more.check === true ? 1 : 0,
    right: more.right ?? 0,
    asks: lit(QUESTIONS, more.ask === undefined ? [] : [more.ask]),
    buttons: more.buttons ?? 0,
    notes: lit(NOTE_IDS, more.note === undefined ? [] : [more.note]),
  };
}

const EARLY = DAYS.two.start;
const TRIED = tryAt(3, true);
const CHECK = { check: true } as const;

export const FILM = filmOf<Shot>([
  ["start", during(BOTH, EARLY)],
  ["Ada reads", during(BOTH, after(2))],
  ["Ben reads", during(BOTH, after(3))],
  ["Ada writes", during(BOTH, after(4))],
  ["ask writes", during(BOTH, after(4), { ask: "writes" })],
  ["Ben writes", during(BOTH, after(5))],
  ["lost", during(BOTH, after(5), { note: "name" })],

  ["old copy", during(BOTH, after(5))],
  ["later", during(LATER, after(7))],
  ["right", during(LATER, after(7), { right: 1 })],

  ["evening", during(LATER, EARLY)],
  ["ten", during(FIVE_EACH, DAYS.ten.start, {}, "ten")],
  ["ask high", during(FIVE_EACH, DAYS.ten.start, { ask: "high" }, "ten")],
  ["Ada is slow", during(FIVE_EACH, after(4), {}, "ten")],
  ["Ben sells four", during(FIVE_EACH, after(13), {}, "ten")],
  ["Ada is late", during(FIVE_EACH, after(14), {}, "ten")],
  ["Ben is slow", during(FIVE_EACH, after(15), {}, "ten")],
  ["Ada sells four", during(FIVE_EACH, after(24), {}, "ten")],
  ["Ben is late", during(FIVE_EACH, after(27), {}, "ten")],

  ["ten, empty", during(FIVE_EACH, DAYS.ten.start, {}, "ten")],
  ["check", during(TRIED, EARLY, CHECK)],
  ["both read", during(TRIED, after(3), CHECK)],
  ["Ada can write", during(TRIED, after(4), CHECK)],
  ["refused", during(TRIED, after(5), CHECK)],
  ["one step", during(TRIED, after(5), { ...CHECK, note: "step" })],
  ["ask again", during(TRIED, after(5), { ...CHECK, ask: "again" })],
  ["new try", during(TRIED, after(7), CHECK)],
  ["right again", during(TRIED, after(7), { ...CHECK, right: 1, note: "version" })],

  ["last day", during(TRIED, EARLY, CHECK)],
  ["last day, empty", during(BOTH, EARLY)],
  ["try", tried(3, false)],
]);

/** The last step: the person says when Ben reads, and if each write has a check. */
export function tried(start: number, check: boolean): Shot {
  const run = tryAt(start, check);
  const isRight = endOf(run, check) === realAt(historyOf(run, check));
  return during(run, after(TIMES), { check, right: isRight ? 1 : 0, buttons: 1 });
}

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
