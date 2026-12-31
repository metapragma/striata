/** The shots of the scene, in order, and the notes at the bottom. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { boxesOf, endOf } from "./lives";

/** The rounds of the loop in the film. */
export const ROUNDS = 5;
/** The boxes of the three ways, for the film. */
export const LOOPS = {
  blocks: boxesOf("blocks", ROUNDS),
  free: boxesOf("free", ROUNDS),
  copy: boxesOf("copy", ROUNDS),
} as const;

/** The first step: a block with another block in it. `early`: the end of the outer one that cannot be. */
export const PAIR = {
  outer: [0, 6.4],
  inner: [2.2, 4.9],
  early: 3.7,
} as const;

/** Two parts for each note: on a phone, each part has its own line. */
export const NOTES = {
  block: ["A block is a part of a program. Its box", "comes at its start and goes at its end."],
  axes: ["Time goes to the right. The height of a", "bar is the place of its box in memory."],
  stack: ["So the memory is a stack: a box can go", "only if no other box is on top of it."],
  hole: ["The inner block is a part of the outer", "one, so it cannot go on without it."],
  table: ["Each total gets its own box. In a real", "program, a box can be a large table."],
  overlap: ["Round 1 reads the 0 while it writes the 3.", "But the 3 is needed longer than the 0."],
  above: ["Its block cannot end yet: the block of", "the new box is in it."],
  inside: ["Round 2 needs the 3, and the box of the 3", "is there only in its block."],
  bright: ["The bright parts are needed. The dark", "parts only wait."],
  hundred: ["100 rounds would take 101 boxes. Without", "an end, the loop would fill the memory."],
  cut: ["Now a box can stand above a hole. With", "blocks, this cannot happen."],
  again: ["The same loop runs again. Each new box", "takes the lowest free place."],
  linear: ["Linear types give each box exactly one", "use. So that use is also the last one."],
  reads: ["Round 1 again: it reads the 0 and writes", "the 3 into a new box."],
  down: ["The old box has the new total now, so", "the block of the new box can end."],
  price: ["Now blocks are enough. But each new total", "is written two times."],
  turns: ["Two boxes from before the loop can take", "turns: no copy, if each new total fits."],
} as const satisfies Record<string, readonly [string, string]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** All numbers go from 0 to 1, if nothing else is said. */
export interface Shot {
  /** How well the two blocks of the first step show, the time there, and how far the early end is. */
  readonly pair: number;
  readonly pairTime: number;
  readonly early: number;
  /** How well the loop shows. */
  readonly loop: number;
  /** The time in the loop with blocks, and how far the ends go back to the last reads. */
  readonly blocksTime: number;
  readonly cut: number;
  /** The time in the second run, in which the next box takes a free place. 0: it has not started. */
  readonly freeTime: number;
  readonly copy: number;
  readonly copyTime: number;
  /** How well the number of boxes shows. */
  readonly counted: number;
  readonly own: number;
  readonly asks: number;
  readonly notes: Readonly<Record<NoteId, number>>;
}
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const START: Shot = {
  pair: 1,
  pairTime: 0,
  early: 0,
  loop: 0,
  blocksTime: 0,
  cut: 0,
  freeTime: 0,
  copy: 0,
  copyTime: 0,
  counted: 0,
  own: 0,
  asks: 0,
  notes: lit(NOTE_IDS, []),
};
const ONCE: Partial<Shot> = { notes: START.notes, asks: 0, early: 0 };

const SHOTS = shotsFrom<Shot>(START, ONCE, [
  ["start", {}],
  ["outer", { pairTime: 2.1, ...note("block") }],
  ["inner", { pairTime: 4.3, ...note("axes") }],
  ["ended", { pairTime: PAIR.outer[1], ...note("stack") }],
  ["early", { early: 1, ...note("hole") }],
  ["back", note("hole")],

  ["loop", { pair: 0, loop: 1, blocksTime: 0.9, ...note("table") }],
  ["both", { blocksTime: 1.4, ...note("overlap") }],
  ["waits", { blocksTime: 1.9, ...note("above") }],

  ["inside", { blocksTime: 2.38, ...note("inside") }],
  ["ask", { asks: 1 }],
  ["counted", { counted: 1 }],
  ["grown", { blocksTime: ROUNDS + 1.2 }],
  ["all ended", { blocksTime: endOf(LOOPS.blocks), ...note("bright") }],
  ["hundred", note("hundred")],

  ["cut", { cut: 1, ...note("cut") }],
  ["next run", { freeTime: 0.9, ...note("again") }],
  ["again", { freeTime: endOf(LOOPS.free), ...note("again") }],
  ["linear", { copyTime: 1.4, ...note("linear") }],

  ["copy", { loop: 0, copy: 1, ...note("reads") }],
  ["down", { copyTime: 1.99, ...note("down") }],
  ["next copy", { copyTime: 2.35, ...note("price") }],
  ["copies", { copyTime: endOf(LOOPS.copy), ...note("price") }],
  ["turns", note("turns")],

  ["try", { copy: 0, counted: 0, own: 1 }],
]);

export const FILM = filmOf(SHOTS);
/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;
/** The last shot is the picture of the person. */
export const LAST = FILM.names.length - 1;
