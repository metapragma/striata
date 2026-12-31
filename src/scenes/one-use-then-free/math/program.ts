/**
 * The rules. A program has a few lines and at most two names. A line can give a box a name, and it can use
 * a name. The rule of the memory is short: a use of a name takes its box. The box is then free, or it goes
 * on to the new name of the same line.
 */
export const SIDES = ["first", "second"] as const;
/** The two names of a program. Each one has its own column in the memory. */
export type Side = (typeof SIDES)[number];

export interface Line {
  readonly code: string;
  readonly makes?: Side;
  readonly uses?: Side;
}
export interface Program {
  readonly names: Readonly<Record<Side, string>>;
  /** What stands in the box of each name. */
  readonly holds: Readonly<Record<Side, string>>;
  /** Null: this line is empty. */
  readonly lines: readonly (Line | null)[];
}

/** From which line on a name has a box, and the line where it goes. Lines count from 1. */
export interface Life {
  readonly from: number;
  readonly to: number;
  /** 1: at its last line, the box goes on to the other name. 0: the box is then free. */
  readonly moves: number;
}
/** What happens to the boxes. All parts are numbers, so a picture can be between two runs. */
export interface Run {
  readonly lives: Readonly<Record<Side, Life>>;
  /** For each line. 1: it uses a name, and there is no box. */
  readonly missed: readonly number[];
}

/** The moment after the last line. */
export const endOf = ({ lines }: Pick<Program, "lines">): number => lines.length + 1;
/** The end of a box that nobody frees: after the end of the program. */
export const neverIn = (program: Pick<Program, "lines">): number => endOf(program) + 1;

/** Runs a program. `keeps`: the lines that only read a box and leave it in memory. */
export function runOf(program: Program, keeps: readonly number[] = []): Run {
  const never = neverIn(program);
  const lives: Record<Side, Life> = {
    first: { from: never, to: never, moves: 0 },
    second: { from: never, to: never, moves: 0 },
  };
  const missed = program.lines.map((line, i) => {
    const now = i + 1;
    let isMissed = false;
    if (line?.uses !== undefined) {
      const { from, to } = lives[line.uses];
      isMissed = !(from < now && to > now);
      if (!isMissed && !keeps.includes(now)) {
        lives[line.uses] = { from, to: now, moves: line.makes === undefined ? 0 : 1 };
      }
    }
    if (line?.makes !== undefined) {
      lives[line.makes] = { from: now, to: never, moves: 0 };
    }
    return isMissed ? 1 : 0;
  });
  return { lives, missed };
}

/** How many boxes are in memory after the end of the program. */
export const staysIn = (program: Program): number => {
  const { lives } = runOf(program);
  const end = endOf(program);
  return SIDES.filter((side) => lives[side].from < end && lives[side].to > end).length;
};
/** How many lines use each name. */
export const usesOf = ({ lines }: Program): Readonly<Record<Side, number>> => {
  const count = (side: Side) => lines.filter((line) => line?.uses === side).length;
  return { first: count("first"), second: count("second") };
};
/** The rule of linear types: each name has exactly one use. */
export const isLinear = (program: Program): boolean =>
  SIDES.every((side) => usesOf(program)[side] === 1);

const NAMES = { first: "a", second: "b" } as const;
const HOLDS = { first: "5", second: "2" } as const;
const MAKES: readonly Line[] = [
  { code: `a = box(${HOLDS.first})`, makes: "first" },
  { code: `b = box(${HOLDS.second})`, makes: "second" },
];
const print = (side: Side): Line => ({ code: `print(${NAMES[side]})`, uses: side });
const boxes = (...lines: Program["lines"]): Program => ({
  names: NAMES,
  holds: HOLDS,
  lines: [...MAKES, ...lines],
});

/** The same first three lines, with two different ends. */
export const ENDS = {
  once: boxes(print("first"), print("second"), null),
  again: boxes(print("first"), print("first"), print("second")),
} as const;
/** The first one without the use of `b`. */
export const UNUSED: Program = boxes(print("first"), null, null);

/** A function that takes a box. The box goes from the name `a` to the name `f`. */
export const CALLS: Program = {
  names: { first: "a", second: "f" },
  holds: { first: "5", second: "5" },
  lines: [
    { code: "a = box(5)", makes: "first" },
    { code: "f = () => print(a)", uses: "first", makes: "second" },
    { code: "f()", uses: "second" },
    { code: "f()", uses: "second" },
  ],
};
/** A file. A write gives it a new name, and the close ends its last name. */
export const FILE: Program = {
  names: { first: "f1", second: "f2" },
  holds: { first: "log", second: "log" },
  lines: [
    { code: 'f1 = open("log")', makes: "first" },
    { code: 'f2 = write(f1, "hi")', uses: "first", makes: "second" },
    { code: "close(f2)", uses: "second" },
  ],
};

/** The lines that a person can set on or off in the last step. */
export const SLOTS = ["first", "second", "first", "second"] as const satisfies readonly Side[];
export type Slots = readonly [boolean, boolean, boolean, boolean];
export const lineOfSlot = (i: number): Line => print(SLOTS[i] ?? "first");
export const ownProgram = (slots: Slots): Program =>
  boxes(...SLOTS.map((side, i) => (slots[i] ? print(side) : null)));
