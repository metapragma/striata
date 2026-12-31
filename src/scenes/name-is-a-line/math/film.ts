/**
 * The shots of the scene, in order. A shot is the state of the picture at a moment
 * of rest. The timeline goes from shot to shot.
 */
import { AWAY, type Reach, reachBetween, THERE } from "../../../math/cards";
import { filmOf, forAll, lit } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import {
  FILES,
  type FileId,
  findsName,
  type Held,
  HOLDERS,
  type Holder,
  isThere,
  linesTo,
  PLAN,
} from "./story";

export const NOTES = {
  number: "Unix calls the number of a file its inode number.",
  inPlace: "He writes into file 7. Some apps make a new file.",
  hard: "In Unix: hard links, all in one file system.",
  unlink: "So in Unix, the call to remove a name is unlink.",
  symbolic: "Unix calls this shortcut a symbolic link.",
  rights: "Who may read it? Unix normally checks only now.",
  // `ls -l` shows only the number of the names.
  counts: "Unix counts names and open programs apart.",
  full: "So a file without a name can still fill a disk.",
  old: "Its words can stay until new words replace them.",
  nothing: "The shortcut finds no name now.",
  back: "All lines are back. Cut them until file 7 goes.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The numbers of lines that can end at file 7. */
export const COUNTS = [0, 1, 2, 3] as const;
export type Count = (typeof COUNTS)[number];

type OfHolders = Readonly<Record<Holder, number>>;
type OfFiles = Readonly<Record<FileId, number>>;

/** All shots have the same parts, so a picture between two shots is a mix of their numbers. */
export interface Shot {
  /** 0: each file lies beside its name, in the folder. 1: it is at its own place. */
  readonly apart: number;
  /** 1: the folder of Ben is there. */
  readonly ben: number;
  /** 1: the row is there, or its empty place. */
  readonly rows: OfHolders;
  /** 1: the row is taken away, and its place is empty. */
  readonly rowsGone: OfHolders;
  readonly rowLight: OfHolders;
  /** The line from each row to its file. */
  readonly lines: Readonly<Record<Holder, Reach>>;
  readonly files: OfFiles;
  readonly filesGone: OfFiles;
  readonly fileLight: OfFiles;
  /** 1: Ben has changed the text of file 7. */
  readonly changed: number;
  /** The line from the text of the shortcut to the name. */
  readonly path: Reach;
  /** 1: there is no name at the end of this line. */
  readonly lost: number;
  readonly counts: Readonly<Record<Count, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person can cut the lines. */
  readonly free: number;
}

/** A state of the disk: what holds a file, and which rows are taken away but have a place. */
interface Stand {
  readonly held: Held;
  readonly away?: Held;
  /** The files that are gone, but have a place. */
  readonly empty?: readonly FileId[];
}

interface Extra {
  readonly bright?: readonly (Holder | FileId)[];
  readonly counted?: boolean;
  readonly note?: NoteId;
}

const note = (shown: NoteId | undefined) => lit(NOTE_IDS, shown === undefined ? [] : [shown]);

/** The picture of a state. The lines, the files and the number of lines come from the story. */
export function stand(
  { held, away = [], empty = [] }: Stand,
  { bright, counted = false, note: shown }: Extra = {},
): Shot {
  const there = FILES.filter((file) => isThere(file, held));
  const light = <Key extends Holder | FileId>(keys: readonly Key[]) =>
    lit<Holder | FileId>(keys, bright ?? [...held, ...there]) as Readonly<Record<Key, number>>;
  return {
    apart: 1,
    ben: [...held, ...away].includes("trip") ? 1 : 0,
    rows: lit(HOLDERS, [...held, ...away]),
    rowsGone: lit(HOLDERS, away),
    rowLight: light(HOLDERS),
    lines: forAll(HOLDERS, (holder) => (held.includes(holder) ? THERE : AWAY)),
    files: lit(FILES, [...there, ...empty]),
    filesGone: lit(FILES, empty),
    fileLight: light(FILES),
    changed: 1,
    path: held.includes("quick") ? THERE : AWAY,
    lost: held.includes("quick") && !findsName(held) ? 1 : 0,
    counts: lit(COUNTS, counted ? COUNTS.filter((n) => n === linesTo(PLAN, held)) : []),
    notes: note(shown),
    free: 0,
  };
}

const ADA: Stand = { held: ["list", "plan"] };
const START: Shot = { ...stand(ADA), changed: 0 };
const BOTH: Stand = { held: ["list", "plan", "trip"] };
const NO_LIST: Stand = { held: ["plan", "trip"], away: ["list"], empty: [4] };
const NO_PLAN: Stand = { held: ["trip"], away: ["list", "plan"], empty: [4] };
const QUICK: Stand = { held: ["trip", "quick"], away: ["plan"] };
const OPEN: Stand = { held: ["trip", "quick", "program"], away: ["plan"] };
const NO_NAME: Stand = { held: ["quick", "program"], away: ["plan", "trip"] };
const NOTHING: Stand = { held: ["quick"], away: ["plan", "trip", "program"], empty: [PLAN] };

/** The state before the file goes: its last line is cut, but it is still there. */
const before = (shot: Shot, file: FileId): Shot => ({
  ...shot,
  filesGone: { ...shot.filesGone, [file]: 0 },
});

/** At the end, the person cuts the lines. */
const FREE: Stand = { held: ["plan", "trip", "quick", "program"] };
const isFree = (shot: Shot): Shot => ({ ...shot, free: 1 });

const SEVEN = ["trip", PLAN] as const;
/** The shortcut and its file are new. */
const NEW: Extra = { bright: ["quick", 9], counted: true };
const FILM = filmOf<Shot>(
  [
    ["folder", { ...START, apart: 0, lines: forAll(HOLDERS, () => AWAY) }],
    ["apart", START],
    ["number", { ...START, notes: note("number") }],
    ["seven", { ...stand(ADA, { bright: ["plan", PLAN] }), changed: 0 }],

    [
      "ben",
      {
        ...stand(BOTH, { bright: ["trip"] }),
        changed: 0,
        lines: { ...stand(BOTH).lines, trip: AWAY },
      },
    ],
    ["second line", { ...stand(BOTH, { bright: ["plan", ...SEVEN] }), changed: 0 }],
    ["change", stand(BOTH, { bright: SEVEN, note: "inPlace" })],
    ["sees", stand(BOTH, { bright: ["plan", PLAN], note: "inPlace" })],
    ["equal", stand(BOTH, { bright: ["plan", ...SEVEN], note: "hard" })],

    ["cut list", before(stand(NO_LIST, { bright: [4] }), 4)],
    ["list gone", stand(NO_LIST, { bright: [] })],
    ["ask plan", stand(NO_LIST, { bright: ["plan", PLAN] })],

    ["cut plan", stand(NO_PLAN, { bright: SEVEN })],
    ["one line", stand(NO_PLAN, { bright: SEVEN, counted: true })],
    ["unlink", stand(NO_PLAN, { bright: SEVEN, counted: true, note: "unlink" })],

    ["quick", { ...stand(QUICK, NEW), path: AWAY, lines: { ...stand(QUICK).lines, quick: AWAY } }],
    ["quick line", { ...stand(QUICK, NEW), path: AWAY }],
    ["path", stand(QUICK, { bright: ["quick", 9, "trip"], counted: true })],
    ["symbolic", stand(QUICK, { bright: ["quick", 9, "trip"], counted: true, note: "symbolic" })],

    ["open", stand(OPEN, { bright: ["program", PLAN], counted: true, note: "rights" })],
    ["cut trip", stand(NO_NAME, { bright: [PLAN] })],
    ["holds", stand(NO_NAME, { bright: ["program", PLAN], counted: true, note: "counts" })],
    ["finds nothing", stand(NO_NAME, { bright: ["quick", 9], counted: true })],
    ["full", stand(NO_NAME, { bright: ["program", PLAN], counted: true, note: "full" })],
    ["cut program", before(stand(NOTHING, { bright: [PLAN], counted: true }), PLAN)],
    ["file gone", stand(NOTHING, { bright: [], counted: true })],
    ["old words", stand(NOTHING, { bright: [], counted: true, note: "old" })],

    ["try", isFree(stand(FREE, { counted: true, note: "back" }))],
  ],
  (a, b, k) => ({
    ...mixAll(a, b, k),
    lines: forAll(HOLDERS, (holder) => reachBetween(a.lines[holder], b.lines[holder], k)),
    path: reachBetween(a.path, b.path, k),
    free: Math.floor(a.free + (b.free - a.free) * k),
  }),
);

export const { numberOf: shotOf, at: shotAt, names: SHOTS } = FILM;

/** What the person has cut at the end of the scene. */
export type Cut = Readonly<Record<Exclude<Holder, "list">, boolean>>;

/** What still holds a file after the person has cut some lines. */
export const heldAfter = (cut: Cut): Held =>
  FREE.held.filter((holder) => holder === "list" || !cut[holder]);

/** The picture after the person has cut some lines. */
export function shotAfter(cut: Cut): Shot {
  const held = heldAfter(cut);
  const away = FREE.held.filter((holder) => !held.includes(holder));
  const empty = FILES.filter((file) => isThere(file, FREE.held) && !isThere(file, held));
  const isLost = held.includes("quick") && !findsName(held);
  const says = empty.includes(PLAN)
    ? "old"
    : isLost
      ? "nothing"
      : away.length === 0
        ? "back"
        : undefined;
  return isFree(
    stand({ held, away, empty }, { counted: true, ...(says === undefined ? {} : { note: says }) }),
  );
}
