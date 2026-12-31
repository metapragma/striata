/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { mixAll } from "../../../math/motion";
import { LINES, type Line, type Pair, type Template, type Term, templateFor } from "./types";

/** The short texts below the picture, each in two parts. */
export const NOTES = {
  code: ["In many languages, we write this type", "as int -> bool."],
  part: ["These are only the first types.", "The table goes on without end."],
  ml: ["The language is like ML.", "For example, + takes only ints."],
  holes: ["X and Y are holes, or open types.", "A hole takes any one type."],
  open: ["The hole X is filled now.", "Y is still open: no line returns yet."],
  row: ["X is open, and each type fits there.", "In a data cube, “all” says the same."],
  full: ["Both holes are filled.", "Only this type is right for both lines."],
  twice: ["X stands in both places. It is one hole,", "so it takes the same type two times."],
  both: ["An int fills the hole X,", "so it stands in both places."],
  cases: ["It returns true in one case,", "and x in another case."],
  error: ["The result must be an int and a bool.", "The compiler stops with an error."],
  mix: [
    "Int and bool go in: the left half is a hole.",
    "Both come out: the right half is one, too.",
  ],
  other: ["With two holes, each tile fits,", "and not only these two."],
  never: ["This is true for a language like ML.", "With overloading, such a mix can fit."],
  proved: ["Proved for the core of ML. The type for", "exactly these is called principal type."],
  own: ["A second click takes a line away again."],
} as const satisfies Record<string, readonly string[]>;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** What a half of the large type can show. */
export const TERMS = ["X", "Y", "int", "bool"] as const satisfies readonly Term[];
type OfTerms = Readonly<Record<(typeof TERMS)[number], number>>;
type OfLines = Readonly<Record<Line, number>>;

/** All numbers go from 0 to 1, if there is no other word. */
export interface Shot {
  /** The two halves of the first tile, and then all other tiles. */
  readonly result: number;
  readonly tiles: number;
  /** The function with its lines. `lines`: they are in the code. `cuts`: the tiles show what they ask for. */
  readonly code: number;
  readonly lines: OfLines;
  readonly cuts: OfLines;
  /** 1: only the two tiles of the mix are bright. */
  readonly mix: number;
  /** The large type: its place, what its two halves show, and the words "no type". */
  readonly large: number;
  readonly halves: { readonly input: OfTerms; readonly result: OfTerms };
  readonly none: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the person changes the code. */
  readonly free: number;
}

const isShown = (term: Term): term is (typeof TERMS)[number] =>
  (TERMS as readonly Term[]).includes(term);
const half = (term: Term): OfTerms => lit(TERMS, isShown(term) ? [term] : []);
/** The large type for a template. Null: no type fits. */
export const largeFor = (template: Template | null): Pick<Shot, "large" | "halves" | "none"> =>
  template === null
    ? { large: 0, halves: { input: half("X"), result: half("Y") }, none: 1 }
    : { large: 1, halves: { input: half(template.input), result: half(template.result) }, none: 0 };

/** These lines are in the code, and the tiles and the large type show what they ask for. */
export const answerFor = (lines: readonly Line[]) => ({
  lines: lit(LINES, lines),
  cuts: lit(LINES, lines),
  ...largeFor(templateFor(lines)),
});

const note = (id: NoteId) => ({ notes: lit(NOTE_IDS, [id]) });
const START: Shot = {
  result: 0,
  tiles: 0,
  code: 0,
  mix: 0,
  ...answerFor([]),
  large: 0,
  notes: lit(NOTE_IDS, []),
  free: 0,
};

/** A line comes into the code first. The tiles show what it asks for in the next motion. */
export const FILM = filmOf<Shot>(
  shotsFrom<Shot>(START, { notes: lit(NOTE_IDS, []) }, [
    ["input", {}],
    ["result", { result: 1, ...note("code") }],
    ["tiles", { tiles: 1, ...note("part") }],

    ["code", { code: 1, ...note("ml") }],
    ["holes", { ...answerFor([]), ...note("holes") }],

    ["add line", { lines: lit(LINES, ["add"]) }],
    ["add", { ...answerFor(["add"]), ...note("open") }],
    ["truth line", { ...answerFor([]), lines: lit(LINES, ["truth"]) }],
    ["truth", { ...answerFor(["truth"]), ...note("row") }],
    ["both lines", { lines: lit(LINES, ["add", "truth"]) }],
    ["both", { ...answerFor(["add", "truth"]), ...note("full") }],

    ["same line", { ...answerFor([]), lines: lit(LINES, ["same"]) }],
    ["same", { ...answerFor(["same"]), ...note("twice") }],
    ["ask", { lines: lit(LINES, ["add", "same"]) }],
    ["one", { ...answerFor(["add", "same"]), ...note("both") }],

    ["all lines", { lines: lit(LINES, LINES), ...note("cases") }],
    ["none", { ...answerFor(LINES), ...note("error") }],

    ["mix", { ...answerFor([]), code: 0, mix: 1, large: 0 }],
    ["holes again", { ...answerFor([]), code: 0, mix: 1, ...note("mix") }],
    ["other", { ...answerFor([]), code: 0, mix: 0, ...note("other") }],
    ["never", note("never")],
    ["proved", { ...answerFor(["same"]), code: 1, ...note("proved") }],

    ["back", { ...answerFor([]), lines: lit(LINES, LINES), ...note("own") }],
    ["try", { free: 1, ...note("own") }],
  ]),
  (a, b, k) => ({ ...mixAll(a, b, k), free: k < 1 ? a.free : b.free }),
);

/** What the person has put together. */
export interface Own {
  readonly lines: readonly Line[];
  /** The type that the person asks for. */
  readonly picked: Pair | null;
}
/** In the last step, all lines are there, and the tiles show what the lines of the person ask for. */
export const momentOf = (shot: Shot, own: Own): Shot =>
  shot.free < 1
    ? shot
    : { ...shot, cuts: lit(LINES, own.lines), ...largeFor(templateFor(own.lines)) };
