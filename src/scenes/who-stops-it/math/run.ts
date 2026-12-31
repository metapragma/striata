/**
 * Two programs and the kernel share one CPU. At each moment, exactly one of the three
 * has it. A program keeps the CPU until it calls, until it makes an error, or until a
 * device rings. Then the kernel runs and picks the next program.
 *
 * A time is a number of milliseconds. The picture ends at `END`.
 */

export type Program = "music" | "game";
export type Holder = "kernel" | Program;
export const PROGRAMS: readonly Program[] = ["music", "game"];
export const HOLDERS: readonly Holder[] = ["kernel", ...PROGRAMS];

/** What brings the kernel back. The first piece of a run is the start of the computer. */
export type Cause = "start" | "call" | "key" | "timer" | "error";

/** What a program does with the CPU. */
export type Habit =
  /** It works for some time and then calls the kernel, again and again. */
  | { readonly kind: "calls"; readonly every: number }
  /** It never calls. */
  | { readonly kind: "loops" }
  /** After some time it tries to stop the timer. Only the kernel may do this, so it is an error. */
  | { readonly kind: "breaks in"; readonly after: number };

export interface Rules {
  /** The timer rings this long after the kernel has let a program run. Null: there is no timer. */
  readonly timer: number | null;
  readonly habits: Readonly<Record<Program, Habit>>;
  /** Somebody presses a key at this time. */
  readonly key: number | null;
}

/** One holder has the CPU from a time to a time. A program that never gives it back has it to infinity. */
export interface Piece {
  readonly holder: Holder;
  readonly from: number;
  readonly to: number;
  /** For the kernel: what brought it back. */
  readonly cause: Cause | null;
}

/** The end of the picture. */
export const END = 44;
/** The kernel needs this time to do its work. A real kernel needs much less. */
export const KERNEL = 2;
export const TIMER = 10;

const NEVER = Number.POSITIVE_INFINITY;

const other = (program: Program): Program => (program === "music" ? "game" : "music");

/** All pieces that start before the end of the picture. */
export function piecesOf({ timer, habits, key }: Rules): readonly Piece[] {
  const pieces: Piece[] = [];
  /** How long each program has run since its last call. */
  const worked: Record<Program, number> = { music: 0, game: 0 };
  const ended = new Set<Program>();
  let next: Program = "music";
  let cause: Cause = "start";
  let time = 0;
  while (time < END) {
    pieces.push({ holder: "kernel", from: time, to: time + KERNEL, cause });
    const from = time + KERNEL;
    if (from >= END) {
      break;
    }
    const habit = habits[next];
    const works =
      habit.kind === "calls" ? habit.every : habit.kind === "breaks in" ? habit.after : NEVER;
    const ends: readonly (readonly [at: number, cause: Cause])[] = [
      [from + works - worked[next], habit.kind === "calls" ? "call" : "error"],
      [key !== null && key > from ? key : NEVER, "key"],
      [timer === null ? NEVER : from + timer, "timer"],
    ];
    const [to, why] = ends.reduce((first, one) => (one[0] < first[0] ? one : first));
    pieces.push({ holder: next, from, to, cause: null });
    worked[next] = why === "call" ? 0 : worked[next] + to - from;
    if (why === "error") {
      ended.add(next);
    }
    // After a key, the same program goes on. Else it is the turn of the other one.
    if (why !== "key" && !ended.has(other(next))) {
      next = other(next);
    }
    cause = why;
    time = to;
  }
  return pieces;
}

/** The longest time without the kernel: a piece of a program. The first one, if two are equal. */
export function longestAway(pieces: readonly Piece[]): Piece {
  const away = pieces.filter(({ holder }) => holder !== "kernel");
  const [first] = away;
  if (first === undefined) {
    throw new Error("No program runs.");
  }
  return away.reduce((long, one) => (one.to - one.from > long.to - long.from ? one : long), first);
}

/** The time at which a program ends, because it made an error. Null: it does not end. */
export function endOf(pieces: readonly Piece[], program: Program): number | null {
  const at = pieces.findIndex(({ cause }) => cause === "error");
  const before = pieces[at - 1];
  return before?.holder === program ? before.to : null;
}

const WORKS = {
  music: { kind: "calls", every: 5 },
  game: { kind: "calls", every: 7 },
} as const satisfies Record<Program, Habit>;
const LOOPS: Habit = { kind: "loops" };

/** What the person can change in the last step: stop the timer, or let a program loop. */
export type Choice = Readonly<Record<"off" | Program, boolean>>;
export const rulesOf = ({ off, music, game }: Choice): Rules => ({
  timer: off ? null : TIMER,
  habits: { music: music ? LOOPS : WORKS.music, game: game ? LOOPS : WORKS.game },
  key: null,
});

/** The runs of the scene, in their order. */
export const RUNS = {
  /** Both programs call, and somebody presses a key. */
  calm: { timer: null, habits: WORKS, key: 13 },
  stuck: rulesOf({ off: true, music: false, game: true }),
  timer: rulesOf({ off: false, music: false, game: true }),
  "breaks in": {
    timer: TIMER,
    habits: { ...WORKS, game: { kind: "breaks in", after: 5 } },
    key: null,
  },
  both: rulesOf({ off: false, music: false, game: false }),
} as const satisfies Record<string, Rules>;
export type RunId = keyof typeof RUNS;
export const RUN_IDS = Object.keys(RUNS) as readonly RunId[];
