/**
 * The shots of the scene, in order. A shot is the state of the picture at a
 * moment of rest. The timeline goes from shot to shot.
 */
import { BAD_DISK, END_DISK, NOTE_DISK, OLD, START_DISK } from "./story";

export const NOTES = {
  early: "Memory is small. A page can go down early.",
  lost: "The note was only in the memory.",
  same: `The repair writes ${OLD} over ${OLD}.`,
  log: "All notes together are the log.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** From 0 (quiet) to 1 (bright), for each part. */
interface Lights {
  readonly memoryPage: number;
  readonly memoryNote: number;
  readonly diskPage: number;
  readonly diskNote: number;
}

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** From 0 to 1: a copy of the page comes up to the memory. */
  readonly lifted: number;
  /** From 0 to 1: the price in the memory changes. */
  readonly edited: number;
  /** From 0 to 1: the note comes to the memory. */
  readonly noted: number;
  /** From 0 to 1: a copy of the page, or of the note, goes down to the disk. */
  readonly page: number;
  readonly note: number;
  /** 0: the power is off, and the memory is lost. */
  readonly power: number;
  /** From 0 to 1: the repair gives the price back. */
  readonly repair: number;
  /** The two prices that the shirt can have had before. */
  readonly pasts: { readonly old: number; readonly new: number };
  readonly light: Lights;
  /** From 0 to 1: the four disks go to their corners. */
  readonly square: number;
  readonly disks: readonly number[];
  /** The two ways from the first disk to the last one. */
  readonly ways: { readonly page: number; readonly note: number };
  /** 1: the way is there, but the scene talks about the other one. */
  readonly quiet: { readonly page: number; readonly note: number };
  /** 1: the way of the note is the answer. */
  readonly answer: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person can say what goes down first, can pick a disk, or can do all of it. */
  readonly asksFirst: number;
  readonly asksDisk: number;
  readonly free: number;
}

const DARK: Lights = { memoryPage: 0, memoryNote: 0, diskPage: 0, diskNote: 0 };
const lights = (...bright: readonly (keyof Lights)[]): Lights => ({
  ...DARK,
  ...Object.fromEntries(bright.map((key) => [key, 1])),
});
const note = (shown: NoteId | null) =>
  Object.fromEntries(NOTE_IDS.map((id) => [id, id === shown ? 1 : 0])) as Shot["notes"];
const disks = (...bright: readonly number[]): readonly number[] =>
  [START_DISK, BAD_DISK, NOTE_DISK, END_DISK].map((i) => (bright.includes(i) ? 1 : 0));

const START: Shot = {
  lifted: 0,
  edited: 0,
  noted: 0,
  page: 0,
  note: 0,
  power: 1,
  repair: 0,
  pasts: { old: 0, new: 0 },
  light: lights("diskPage"),
  square: 0,
  disks: disks(START_DISK, BAD_DISK, NOTE_DISK, END_DISK),
  ways: { page: 0, note: 0 },
  quiet: { page: 0, note: 0 },
  answer: 0,
  notes: note(null),
  asksFirst: 0,
  asksDisk: 0,
  free: 0,
};

/** The page and the note are in the memory, and nothing is on the disk yet. */
const READY: Shot = {
  ...START,
  lifted: 1,
  edited: 1,
  noted: 1,
  light: lights("memoryPage", "memoryNote"),
};

/** First the page went down, and then the power failed. */
const PAGE_DOWN: Shot = { ...READY, page: 1, light: lights("memoryPage", "diskPage") };
const PAGE_CRASH: Shot = { ...PAGE_DOWN, power: 0, light: lights("diskPage") };

const NOTE_DOWN: Shot = { ...READY, note: 1, light: lights("memoryNote", "diskNote") };
const NOTE_CRASH: Shot = { ...NOTE_DOWN, power: 0, light: lights("diskPage", "diskNote") };
const BOTH_DOWN: Shot = {
  ...NOTE_DOWN,
  page: 1,
  light: lights("memoryPage", "diskPage", "diskNote"),
};
const BOTH_CRASH: Shot = { ...BOTH_DOWN, power: 0, light: lights("diskPage", "diskNote") };
const REPAIRED: Shot = { ...BOTH_CRASH, repair: 1 };

/** After the repair the disk has 60 and the note. It is one of the four disks. */
const SQUARE: Shot = { ...REPAIRED, square: 1 };

const FILM: readonly (readonly [string, Shot])[] = [
  ["price", START],
  ["copy", { ...START, lifted: 1, light: lights("memoryPage") }],
  ["new price", { ...START, lifted: 1, edited: 1, light: lights("memoryPage") }],
  ["with note", READY],
  ["early", { ...READY, notes: note("early") }],
  ["which first", { ...READY, asksFirst: 1 }],

  ["reply", READY],
  ["page down", PAGE_DOWN],
  ["page crash", PAGE_CRASH],
  ["lost", { ...PAGE_CRASH, notes: note("lost") }],
  ["before", PAGE_CRASH],
  ["was old", { ...PAGE_CRASH, pasts: { old: 1, new: 0 } }],
  ["was new", { ...PAGE_CRASH, pasts: { old: 1, new: 1 } }],

  ["again", READY],
  ["note down", NOTE_DOWN],
  ["note crash", NOTE_CRASH],
  ["note repair", { ...NOTE_CRASH, repair: 1, notes: note("same") }],
  ["power again", NOTE_DOWN],
  ["both down", BOTH_DOWN],
  ["both crash", BOTH_CRASH],
  ["both repair", REPAIRED],

  ["square", SQUARE],
  ["which disk", { ...SQUARE, asksDisk: 1 }],
  ["this disk", { ...SQUARE, disks: disks(BAD_DISK) }],
  ["first disk", { ...SQUARE, disks: disks(START_DISK) }],
  ["two ways", { ...SQUARE, disks: disks(START_DISK, END_DISK), ways: { page: 1, note: 1 } }],
  [
    "bad way",
    { ...SQUARE, disks: disks(BAD_DISK), ways: { page: 1, note: 1 }, quiet: { page: 0, note: 1 } },
  ],
  [
    "good way",
    {
      ...SQUARE,
      disks: disks(START_DISK, NOTE_DISK, END_DISK),
      ways: { page: 1, note: 1 },
      quiet: { page: 1, note: 0 },
      answer: 1,
    },
  ],
  [
    "name",
    {
      ...SQUARE,
      disks: disks(START_DISK, NOTE_DISK, END_DISK),
      ways: { page: 1, note: 1 },
      quiet: { page: 1, note: 0 },
      answer: 1,
      notes: note("log"),
    },
  ],

  ["try", { ...READY, light: lights("memoryPage", "memoryNote", "diskPage"), free: 1 }],
];

const names = FILM.map(([name]) => name);
export const SHOTS: readonly Shot[] = FILM.map(([, shot]) => shot);

/** The number of a shot, for the timeline. */
export function shotOf(name: string): number {
  const found = names.indexOf(name);
  if (found < 0 || names.lastIndexOf(name) !== found) {
    throw new Error(`The scene needs one shot "${name}".`);
  }
  return found;
}

/** The shot after the person has sent the page or the note, or has cut the power. */
export function shotAfter(shot: Shot, sent: { page: boolean; note: boolean }, cut: boolean): Shot {
  const [page, noteDown] = [sent.page ? 1 : 0, sent.note ? 1 : 0];
  const lost = sent.page && !sent.note;
  return {
    ...shot,
    page,
    note: noteDown,
    power: cut ? 0 : 1,
    repair: cut && !lost ? 1 : 0,
    pasts: { old: cut && lost ? 1 : 0, new: cut && lost ? 1 : 0 },
    light: { memoryPage: 1, memoryNote: 1, diskPage: 1, diskNote: 1 },
  };
}
