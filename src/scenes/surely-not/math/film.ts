/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, within } from "../../../math/motion";
import { NAMES, OVER } from "./names";

/** The short texts below the picture. */
export const NOTES = {
  real: "A real list can have millions of names.",
  small: "Can something small in the memory answer first?",
  row: "It is small, so it can stay in the memory.",
  hash: "A hash function calculates them from the letters.",
  same: "The letters of Ada always give these three numbers.",
  each: "Each name fills the cells with its numbers.",
  stays: "A full cell stays full. Kai fills only cell 1.",
  only: "The list stays on the disk. We look only at the row.",
  nobody: "So no name in the list has the number 7.",
  proof: "One empty cell is a proof.",
  saved: "This is certain, so nobody has to read the disk.",
  filled: "All three are full. But who filled them?",
  three: "Ada filled cell 6, Bo filled 9, and Ida filled 11.",
  nothing: "Lin is not in the list. The read was for nothing.",
  own: "The cells of Kai are 1, 4 and 10. All are full.",
  always: "So all cells of a name in the list stay full.",
  gets: "A name in the list always gets “perhaps”.",
  many: "More names fill more cells.",
  mia: "Mia filled cell 7.",
  rate: "10 cells a name: about 2 false alarms for 100 others.",
  files: "Some databases have one for each file on the disk.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** How many lines the list has. The last one is always just over the row. */
  readonly lines: number;
  /** How well the list shows: its names and their numbers. The words beside it stay. */
  readonly list: number;
  readonly head: number;
  readonly row: number;
  /**
   * How many names have filled their cells. Between two numbers, the next name is on its way: first
   * its numbers come, and then they fall.
   */
  readonly added: number;
  /** 1: the numbers of the last name in the list are bright. */
  readonly recent: number;
  /** The place of the name in the question, in the list of all names. */
  readonly who: number;
  readonly asked: number;
  /** The lines from the three numbers up to their cells. */
  readonly look: number;
  /** The line around the empty cell. */
  readonly proof: number;
  readonly answer: number;
  /** The lines from the names that filled the three cells. */
  readonly makers: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

/** At this part of the way of a name, its numbers are there, and they do not fall yet. */
export const NUMBERS = 0.4;

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const placeOf = (name: string): number => NAMES.findIndex((one) => one.name === name);
/** Another name in the question. Nothing about the one before stays. */
const ask = (name: string): Partial<Shot> => ({
  who: placeOf(name),
  asked: 1,
  look: 0,
  proof: 0,
  answer: 0,
  makers: 0,
});

const START: Shot = {
  lines: 4,
  list: 1,
  head: 0,
  row: 0,
  added: 0,
  recent: 1,
  who: placeOf("Otto"),
  asked: 0,
  look: 0,
  proof: 0,
  answer: 0,
  makers: 0,
  notes: lit(NOTE_IDS, []),
  own: 0,
};

/** In this part of its time, a list that gets longer makes room for the new names. */
const ROOM = 0.2;

/** Another name comes to the place of the question when the one before is away. */
function between(before: Shot, after: Shot, k: number): Shot {
  const mixed = {
    ...mixAll(before, after, k),
    // The old note goes at the start of a long motion.
    notes: mixAll(before.notes, after.notes, within(k, 0, 0.5)),
    // First the list makes room, and then the new names come.
    ...(before.lines === after.lines
      ? {}
      : {
          lines: mix(before.lines, after.lines, within(k, 0, ROOM)),
          added: mix(before.added, after.added, within(k, ROOM, 1)),
        }),
  };
  if (before.who === after.who) {
    return mixed;
  }
  const now = k < 0.5 ? before : after;
  const there = k < 0.5 ? 1 - within(k, 0, after.asked > 0 ? 0.5 : ROOM) : within(k, 0.5, 1);
  return {
    ...mixed,
    who: now.who,
    asked: now.asked * there,
    look: now.look * there,
    proof: now.proof * there,
    answer: now.answer * there,
    makers: now.makers * there,
  };
}

/** All shots, in order. In between, `between` mixes two of them. */
export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes }, [
    ["question", note("real")],
    ["slow", { head: 1, ...note("small") }],

    ["row", { row: 1, ...note("row") }],
    ["numbers", { added: NUMBERS, ...note("hash") }],
    ["ada", { added: 1, ...note("same") }],
    ["ida", { added: 3, ...note("each") }],
    ["kai", { added: 4, ...note("stays") }],

    ["away", { list: 0, recent: 0, ...note("only") }],
    ["otto", ask("Otto")],
    ["empty", { look: 1, ...note("nobody") }],
    ["proof", { proof: 1, ...note("proof") }],
    ["not", { answer: 1, ...note("saved") }],

    ["lin", { ...ask("Lin"), look: 1 }],
    ["tells", {}],
    ["said", note("filled")],
    ["makers", { list: 1, makers: 1, ...note("three") }],
    ["perhaps", { answer: 1, ...note("three") }],
    ["alarm", note("nothing")],

    ["own", { ...ask("Kai"), look: 1, makers: 1, answer: 1, ...note("own") }],
    ["cells", note("always")],
    ["never", note("gets")],

    ["seven", { ...ask("Otto"), asked: 0, recent: 1, lines: OVER, added: OVER, ...note("many") }],
    ["again", { asked: 1, recent: 0, look: 1, makers: 1, answer: 1, ...note("mia") }],
    ["long", note("rate")],
    ["bloom", note("files")],

    ["try", { own: 1 }],
  ]),
  between,
);
