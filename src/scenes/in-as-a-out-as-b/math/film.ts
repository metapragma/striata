/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmWith, lit } from "../../../math/film";
import {
  calls,
  goesTo,
  type Machine,
  type Move,
  makes,
  PROGRAMS,
  type Program,
  returns,
  steps,
  stopped,
  stops,
  writes,
} from "./machine";

/** The parts of a note. On a phone, each part has its own line. */
export const NOTES = {
  words: ["Pile: kernel stack.", "Note: saved registers."],
  map: ["The kernel also changes", "to the memory map of the music."],
  straight: ["Some kernels switch to a scheduler first."],
  waits: ["A program that waits for a disk", "stops in the same call."],
  real: ["In real kernels, the upper note", "names a small start function."],
  click: ["Each new click: the timer rings,", "and the kernel calls switch."],
  stays: ["If the program stays,", "many kernels do not call switch."],
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The state of the picture at a moment of rest. */
export interface Shot {
  readonly machine: Machine;
  /** The piles that the caption talks about. Their notes are bright. */
  readonly bright: Readonly<Record<Program, number>>;
  /** The CPU came from the pile of this program, and an arrow shows it. Null: no arrow. */
  readonly from: Program | null;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person can click on the name of this program. */
  readonly buttons: Readonly<Record<Program, number>>;
}

/** The picture between two shots: how far it is from the first one to the second one, from 0 to 1. */
export interface Moment {
  readonly before: Shot;
  readonly after: Shot;
  readonly k: number;
}

const lights = (...programs: readonly Program[]) => ({ bright: lit(PROGRAMS, programs) });
const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const buttons = (...programs: readonly Program[]) => ({ buttons: lit(PROGRAMS, programs) });
const from = (program: Program) => ({ from: program });

/** A shot without more. The pile below the CPU is bright. */
const shotAt = (machine: Machine, more: Partial<Shot> = {}): Shot => ({
  machine,
  ...lights(machine.at),
  from: null,
  notes: lit(NOTE_IDS, []),
  ...buttons(),
  ...more,
});

const START: Machine = {
  at: "Game",
  does: { program: "Game", step: 7 },
  piles: { Music: stopped("Music", 5), Game: [], Mail: null },
};

type Change = readonly [name: string, moves: readonly Move[], more?: Partial<Shot>];

/** The story up to the last step. What is in the last part is there for one shot only. */
const CHANGES: readonly Change[] = [
  ["start", []],
  ["step 8", [steps]],
  ["it rings", [stops]],
  ["words", [], note("words")],
  ["it works", []],
  ["back", [returns]],
  ["step 10", [steps]],

  ["it rings again", [stops]],
  ["it picks", [], lights("Game", "Music")],
  ["it calls", [calls], lights("Game", "Music")],
  ["it moves", [goesTo("Music")]],
  ["map", [], note("map")],
  ["ask", [], buttons("Music", "Game")],
  ["answer", [], from("Game")],
  ["first return", [returns], from("Game")],
  ["music", [returns], from("Game")],
  ["step 6", [steps], { ...from("Game"), ...note("straight") }],

  ["still open", [], { ...lights("Music", "Game"), ...note("waits") }],
  ["music stops", [stops]],
  ["music calls", [calls], lights("Game", "Music")],
  ["it moves back", [goesTo("Game")], from("Music")],
  ["old call", [returns], from("Music")],
  ["game", [returns], from("Music")],
  ["step 12", [steps], from("Music")],

  ["key", [stops]],
  ["mail comes", [makes("Mail")], lights()],
  ["by hand", [writes("Mail")], { ...lights("Mail"), ...note("real") }],
  ["game calls", [calls], lights("Mail")],
  ["it moves on", [goesTo("Mail")], from("Game")],
  ["mail returns", [returns], from("Game")],
  ["mail", [returns], from("Game")],
  ["step 2", [steps], from("Game")],

  ["mail stops", [stops]],
  ["mail calls", [calls]],
  ["alike", [], lights(...PROGRAMS)],
];

let now = START;
const STORY = CHANGES.map(([name, moves, more]): readonly [string, Shot] => {
  now = moves.reduce((state, move) => move(state), now);
  return [name, shotAt(now, more)];
});
/** The last step starts here: the kernel has called for the mail, and each pile has two notes. */
const ALIKE = now;

/** What the last step shows with and without a choice. */
const CHOICE: Partial<Shot> = { ...lights(...PROGRAMS), ...buttons(...PROGRAMS) };

export const FILM = filmWith<Shot, Moment>(
  [...STORY, ["try", shotAt(ALIKE, CHOICE)]],
  (before, after, k) => ({ before, after, k }),
);

/** The number of a shot, for the timeline. */
export const shotOf = FILM.numberOf;

/** What the person did in the last step: the last change of the pile, and the turns that are over. */
export interface Turns {
  readonly from: Program;
  readonly to: Program;
  readonly over: Readonly<Record<Program, number>>;
}
/** The most turns that each program can have before the last one. Then a click starts again. */
export const MOST = 20;

/** The turn after the first click on a program. */
export const firstTurn = (to: Program): Turns => ({
  from: ALIKE.at,
  to,
  over: { Music: 0, Game: 0, Mail: 0 },
});

/** The turn after one more click. Null: the program on the CPU has no more turns. */
export function nextTurn({ to: before, over }: Turns, to: Program): Turns | null {
  return over[before] === MOST
    ? null
    : { from: before, to, over: { ...over, [before]: over[before] + 1 } };
}

/** The picture after these turns. The program of the last turn is on the CPU, and all others are stopped. */
export function tried({ from: before, to, over }: Turns): {
  readonly shot: Shot;
  readonly step: number;
} {
  const stepOf = (program: Program): number => {
    const place = ALIKE.piles[program]?.[0];
    if (place === undefined || place === "after switch") {
      throw new Error(`There is no place of ${program}.`);
    }
    return place.step + over[program];
  };
  const step = stepOf(to);
  const pileOf = (program: Program) => (program === to ? [] : stopped(program, stepOf(program)));
  const machine: Machine = {
    at: to,
    does: { program: to, step },
    piles: { Music: pileOf("Music"), Game: pileOf("Game"), Mail: pileOf("Mail") },
  };
  return {
    shot: shotAt(machine, {
      ...CHOICE,
      ...note(before === to ? "stays" : "click"),
      from: before,
    }),
    step,
  };
}
