/**
 * The machine: one CPU, and one pile of notes for each program. A note says where to go on. The CPU
 * stands on one pile. A call puts a note on this pile, and a return takes the top note. The real name
 * of a pile is "kernel stack", and a note is a saved set of registers.
 */
export type Program = "Music" | "Game" | "Mail";
export const PROGRAMS: readonly Program[] = ["Music", "Game", "Mail"];

/** A place in a program: its next step. */
export interface Step {
  readonly program: Program;
  readonly step: number;
}
/** "after switch": the place in the kernel after the call of `switch`. */
export type Note = Step | "after switch";

export interface Machine {
  /** The CPU stands on the pile of this program. */
  readonly at: Program;
  /** What the CPU does now. */
  readonly does: Step | "kernel";
  /** The notes of each program, from below. Null: there is no such program yet. */
  readonly piles: Readonly<Record<Program, readonly Note[] | null>>;
}

export type Move = (now: Machine) => Machine;

/** The notes of a program that does not run: its place in the program, and its place in the kernel. */
export const stopped = (program: Program, step: number): readonly Note[] => [
  { program, step },
  "after switch",
];

const pileOf = ({ piles }: Machine, program: Program): readonly Note[] => {
  const pile = piles[program];
  if (pile === null) {
    throw new Error(`There is no pile of ${program}.`);
  }
  return pile;
};
const withPile = (now: Machine, program: Program, pile: readonly Note[]): Machine => ({
  ...now,
  piles: { ...now.piles, [program]: pile },
});
const puts = (now: Machine, note: Note): Machine =>
  withPile(now, now.at, [...pileOf(now, now.at), note]);

/** The next step of the program on the CPU. */
const nextOf = ({ does }: Machine): Step => {
  if (does === "kernel") {
    throw new Error("The kernel runs, and not a program.");
  }
  return { ...does, step: does.step + 1 };
};
/** The program on the CPU does its next step. */
export const steps: Move = (now) => ({ ...now, does: nextOf(now) });

/** The timer rings, or the program calls the kernel. The note says: go on with the next step. */
export const stops: Move = (now) => ({ ...puts(now, nextOf(now)), does: "kernel" });

const kernelRuns = (now: Machine): void => {
  if (now.does !== "kernel") {
    throw new Error("Only the kernel can do this.");
  }
};

/** The kernel calls `switch`. The note says: go on after this call. */
export const calls: Move = (now) => {
  kernelRuns(now);
  return puts(now, "after switch");
};

/** In `switch`, the CPU goes to another pile. No note moves. */
export const goesTo =
  (program: Program): Move =>
  (now) => {
    kernelRuns(now);
    pileOf(now, program);
    return { ...now, at: program };
  };

/** A return: the CPU takes the top note of its pile, and goes on there. */
export const returns: Move = (now) => {
  kernelRuns(now);
  const pile = pileOf(now, now.at);
  const top = pile.at(-1);
  if (top === undefined) {
    throw new Error("The pile has no note.");
  }
  const left = withPile(now, now.at, pile.slice(0, -1));
  return { ...left, does: top === "after switch" ? "kernel" : top };
};

/** The kernel makes a program with an empty pile. */
export const makes =
  (program: Program): Move =>
  (now) => {
    kernelRuns(now);
    return withPile(now, program, []);
  };
/** The kernel writes the notes of a new program: as if it had stopped before its first step. */
export const writes =
  (program: Program): Move =>
  (now) => {
    kernelRuns(now);
    return withPile(now, program, stopped(program, 1));
  };
