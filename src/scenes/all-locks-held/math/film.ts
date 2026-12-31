/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit } from "../../../math/film";
import {
  allHeld,
  EACH,
  HAT,
  KEPT,
  type Keeps,
  type Lock,
  PEOPLE,
  type Person,
  priceAt,
  type Row,
  type Run,
  runOf,
  type SharedRow,
  STUCK,
  TO_THE_END,
} from "./locks";

export type LockId = `${Person} ${Row}`;
/** Only Ben changes the price of the hat. */
export const LOCKS: readonly { readonly id: LockId; readonly person: Person; readonly row: Row }[] =
  HAT.map(({ person, row }) => ({ id: `${person} ${row}` as const, person, row }));
const LOCK_IDS = LOCKS.map(({ id }) => id);

export const NOTES = {
  lock: "This lock: nobody else can use the price now.",
  each: "Each step has its own lock.",
  alone: "The result stays: its lock keeps others out.",
  name: "Two-phase locking: first take, then only let go.",
  back: "Until then, nobody uses what Ada may undo.",
  deadlock: "A deadlock: the rule does not prevent it.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

type Times = Pick<Lock, "from" | "to" | "step">;
interface Wait {
  readonly from: number;
  readonly to: number;
  readonly shown: number;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** The time now. Nothing shows that is after it. */
  readonly now: number;
  /** When each lock is taken and goes back, and when its step is. */
  readonly locks: Readonly<Record<LockId, Times>>;
  /** 1: the run has this lock. */
  readonly there: Readonly<Record<LockId, number>>;
  /** 1: the scene talks about this lock. */
  readonly light: Readonly<Record<LockId, number>>;
  /** How far the steps of a person have moved along their locks to the line. */
  readonly slid: Readonly<Record<Person, number>>;
  /** The line through all locks of a person: its time, and how much of it is there. */
  readonly line: Readonly<Record<Person, { readonly at: number; readonly shown: number }>>;
  /** A person waits for a price: the minutes, and how much the picture shows it. */
  readonly waits: Readonly<Record<SharedRow, Wait>>;
  /** 1: the words say who comes first, and who comes then. */
  readonly order: number;
  /** 1: the two prices of the shirt agree, and the picture says it. */
  readonly agree: number;
  /** 1: the row of the hat is there. */
  readonly third: number;
  /** 1: the answers to the first question, and to the second question, show. */
  readonly enough: number;
  readonly first: number;
  /** 1: the person can choose who keeps the first lock. */
  readonly buttons: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}

/** The count of the minutes on the clock. */
export const TIMES = 6;
/** The picture goes from the start of the first minute to the end of the last one. */
export const BEFORE_ALL = 0.5;
const after = (minute: number): number => minute + 0.5;

const note = (shown: NoteId) => ({ notes: lit(NOTE_IDS, [shown]) });
const light = (person: Person) => ({
  light: lit(
    LOCK_IDS,
    LOCKS.filter((lock) => lock.person === person).map(({ id }) => id),
  ),
});

/**
 * The time of the line of a person: the first minute at which the person has all of the own
 * locks. Without such a minute no line shows, and the line goes away at the place where it was.
 */
const lineAt = (run: Run, person: Person): number =>
  (allHeld(run, person) ?? allHeld(TO_THE_END, person))?.[0] ?? 0;

const NO_WAIT: Wait = { from: 2, to: 2, shown: 0 };

/** The picture of a run at a time. `lines`: the people whose line shows. */
function during(
  run: Run,
  now: number,
  lines: readonly Person[] = [],
  more: Partial<Shot> = {},
): Shot {
  const lineOf = (person: Person) => ({
    at: lineAt(run, person),
    shown: lines.includes(person) ? 1 : 0,
  });
  // A lock that the run does not have stays where it was, and does not show.
  const locks = HAT.map((own) => {
    const { from, to, step } =
      run.find(({ person, row }) => person === own.person && row === own.row) ?? own;
    return [`${own.person} ${own.row}`, { from, to, step }];
  });
  return {
    now,
    locks: Object.fromEntries(locks) as Shot["locks"],
    there: lit(
      LOCK_IDS,
      LOCK_IDS.filter((id) => run.some(({ person, row }) => id === `${person} ${row}`)),
    ),
    light: lit(LOCK_IDS, LOCK_IDS),
    slid: { Ada: 0, Ben: 0 },
    line: { Ada: lineOf("Ada"), Ben: lineOf("Ben") },
    waits: { shop: NO_WAIT, web: NO_WAIT },
    order: 0,
    agree: 0,
    third: 0,
    enough: 0,
    first: 0,
    buttons: 0,
    notes: lit(NOTE_IDS, []),
    ...more,
  };
}

const SLID = { slid: forAll(PEOPLE, () => 1) };
/** Ben asks for the price in the shop while Ada holds it. */
const benWaits = (from: number, to: number) => ({
  waits: { shop: { from, to, shown: 1 }, web: NO_WAIT },
});
const WAITS = benWaits(1, 2);
const HAT_WAITS = { third: 1, ...benWaits(2, 3) };
const WAITS_LONG = benWaits(1, 3);
const waiting = { from: 2, to: 6, shown: 1 };
const BOTH_WAIT = { waits: { shop: waiting, web: waiting } };

/** Both prices of the shirt after all steps are the same. */
const isEqual = (run: Run): boolean => priceAt(run, "shop") === priceAt(run, "web");

export const FILM = filmOf<Shot>([
  ["start", during(EACH, BEFORE_ALL, [], { agree: 1 })],
  ["Ada shop", during(EACH, after(1), [], note("lock"))],
  ["Ben shop", during(EACH, after(2))],
  ["enough", during(EACH, after(2), [], { enough: 1 })],
  ["Ben web", during(EACH, after(3), [], note("each"))],
  ["Ada web", during(EACH, after(4), [], note("each"))],
  ["between", during(EACH, after(4), [], { ...light("Ben") })],

  ["again", during(EACH, BEFORE_ALL, [], { agree: 1 })],
  ["again, empty", during(KEPT, BEFORE_ALL, [], { ...WAITS, agree: 1 })],
  ["keeps", during(KEPT, after(2), [], WAITS)],
  ["Ada has both", during(KEPT, after(2), ["Ada"], WAITS)],
  ["lets go", during(KEPT, after(3), ["Ada"], WAITS)],
  ["Ben too", during(KEPT, after(5), ["Ada"], WAITS)],
  ["Ben has both", during(KEPT, after(5), PEOPLE, WAITS)],
  ["agree", during(KEPT, after(5), PEOPLE, { ...WAITS, agree: 1 })],
  ["slide", during(KEPT, after(5), PEOPLE, { ...WAITS, ...SLID, agree: 1, ...note("alone") })],
  [
    "order",
    during(KEPT, after(5), PEOPLE, { ...WAITS, ...SLID, agree: 1, order: 1, ...note("name") }),
  ],

  ["new day", during(KEPT, BEFORE_ALL, [], { agree: 1 })],
  ["with a hat", during(HAT, BEFORE_ALL, [], { ...HAT_WAITS, agree: 1 })],
  ["Ben starts", during(HAT, after(1), [], HAT_WAITS)],
  ["all work", during(HAT, after(6), [], { ...HAT_WAITS, agree: 1 })],
  ["first", during(HAT, after(6), [], { ...HAT_WAITS, agree: 1, first: 1 })],
  ["line of Ada", during(HAT, after(6), ["Ada"], { ...HAT_WAITS, agree: 1, ...light("Ada") })],
  ["line of Ben", during(HAT, after(6), PEOPLE, { ...HAT_WAITS, agree: 1, ...light("Ben") })],
  ["hat slide", during(HAT, after(6), PEOPLE, { ...HAT_WAITS, ...SLID, agree: 1, order: 1 })],

  ["two rows", during(KEPT, after(5), PEOPLE, { ...WAITS, agree: 1 })],
  ["to the end", during(TO_THE_END, after(6), PEOPLE, { ...WAITS_LONG, agree: 1 })],
  [
    "taken back",
    during(TO_THE_END, after(6), PEOPLE, { ...WAITS_LONG, agree: 1, ...note("back") }),
  ],
  ["once more", during(TO_THE_END, BEFORE_ALL, [], { ...WAITS_LONG, agree: 1 })],
  ["once more, empty", during(STUCK, BEFORE_ALL, [], { ...BOTH_WAIT, agree: 1 })],
  ["one lock each", during(STUCK, after(1), [], BOTH_WAIT)],
  ["stuck", during(STUCK, after(6), [], { ...BOTH_WAIT, ...note("deadlock") })],

  ["last day", during(STUCK, BEFORE_ALL, [], { ...BOTH_WAIT, agree: 1 })],
  ["last day, empty", during(EACH, BEFORE_ALL, [], { agree: 1 })],
  ["try", tried({ Ada: false, Ben: false })],
]);

/** The last step: the person says who keeps the first lock. */
export function tried(keeps: Keeps): Shot {
  const run = runOf(keeps);
  return during(
    run,
    after(5),
    PEOPLE.filter((person) => keeps[person]),
    {
      buttons: 1,
      agree: isEqual(run) ? 1 : 0,
      order: keeps.Ada && keeps.Ben ? 1 : 0,
      ...(keeps.Ada && keeps.Ben ? WAITS : {}),
    },
  );
}

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
