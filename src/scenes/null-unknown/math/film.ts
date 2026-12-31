/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, within } from "../../../math/motion";
import { answersTo, CHEN, FLEW, notInList, PILOTS, type QuestionId, UNKNOWN } from "./pilots";

/** The short texts below the picture. */
export const NOTES = {
  chen: "The hours of Chen are not recorded.",
  five: "Do the two answers together have all five names?",
  only: "Only Chen is still in the middle.",
  middle: "It is not a yes and not a no. Chen stays in the middle.",
  where: "In SQL, “where” keeps only the rows with a yes.",
  sides: "Bo and Dara were a yes. Now they are a no.",
  both: "Without the hours, nobody can say yes or no.",
  four: "The two answers together have only four names.",
  null: "In SQL, an empty cell is called null.",
  equal: "But “hours = null” finds nobody: unknown for all.",
  ids: "The list has the ids of the pilots who flew it.",
  other: "20, 30 and 50 are different from each id in the list.",
  flight: "No pilot is recorded, so an empty cell joins the list.",
  still: "10 and 40 are in the list, with or without the empty cell.",
  different: "20 is not 10 and not 40. But the empty cell?",
  perhaps: "Perhaps Bo was the pilot, perhaps not.",
  cure: "Keep empty cells out of such a list.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** The questions beside the rows: the three about the hours, and the one about the list. */
export const LINES = ["under", "other", "empty", "list"] as const satisfies readonly (
  | QuestionId
  | "list"
)[];
export type LineId = (typeof LINES)[number];

export interface Shot {
  /** Which questions are there, which one the scene talks about, and which ones have their answer. */
  readonly asked: Readonly<Record<LineId, number>>;
  readonly now: Readonly<Record<LineId, number>>;
  readonly answered: Readonly<Record<LineId, number>>;
  /** For each pilot: the place from 0 (no) over 1 (unknown) to 2 (yes), and how bright the row is. */
  readonly places: readonly number[];
  readonly light: readonly number[];
  /** The words "no" and "yes" over the places, and the word "unknown". */
  readonly sides: number;
  readonly middle: number;
  /** The answer takes the rows with a yes. */
  readonly taken: number;
  /** The line around the empty cell. */
  readonly mark: number;
  /** 0: each row has its hours. 1: each row has its id. */
  readonly ids: number;
  /** The flight without a pilot is in the list. */
  readonly flight: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** From 0, the picture of the film, to 1, the picture of the person. */
  readonly own: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const lines = (...bright: readonly LineId[]) => lit(LINES, bright);
/** The rows of these pilots are bright. */
const on = (...names: readonly string[]): readonly number[] =>
  PILOTS.map(({ name }) => (names.includes(name) ? 1 : 0));
const MIDDLE: readonly number[] = PILOTS.map(() => UNKNOWN);
/** These rows go to their place, and the others stay in the middle. */
const only = (names: readonly string[], answers: readonly number[]): readonly number[] =>
  PILOTS.map(({ name }, i) => (names.includes(name) ? (answers[i] ?? UNKNOWN) : UNKNOWN));

const UNDER = answersTo("under", CHEN);
const OTHER = answersTo("other", CHEN);
const EMPTY = answersTo("empty", CHEN);
const LIST = notInList(FLEW);
const LONGER = notInList([...FLEW, null]);
const ALL = on(...PILOTS.map(({ name }) => name));

const START: Shot = {
  asked: lines(),
  now: lines(),
  answered: lines(),
  places: MIDDLE,
  light: ALL,
  sides: 0,
  middle: 0,
  taken: 0,
  mark: 0,
  ids: 0,
  flight: 0,
  notes: lit(NOTE_IDS, []),
  own: 0,
};

/** A new question, and no row has its answer yet: all rows are in the middle, and no place has a word. */
const UNTESTED = { taken: 0, places: MIDDLE, light: ALL, sides: 0, middle: 0 } as const;

/** In this first part of a motion, the answer lets its rows go, and the words of the places come. */
const FIRST = 0.4;

/** Rows move only when the answer has let them go and the places have their words. */
function between(before: Shot, after: Shot, k: number): Shot {
  const [first, rest] = [within(k, 0, FIRST), within(k, FIRST, 1)];
  const waits = before.taken > after.taken || before.sides < after.sides;
  // From one answer to another one: the ground goes, the rows move, and the ground comes again.
  const isOther = before.taken === 1 && after.taken === 1;
  return {
    ...mixAll(before, after, k),
    // The old note goes at the start of a long motion.
    notes: mixAll(before.notes, after.notes, within(k, 0, 0.6)),
    taken: isOther
      ? 1 - within(k, 0, 0.3) + within(k, 0.8, 1)
      : mix(before.taken, after.taken, first),
    sides: mix(before.sides, after.sides, first),
    middle: mix(before.middle, after.middle, first),
    places: mixAll(before.places, after.places, isOther ? within(k, 0.3, 0.8) : waits ? rest : k),
  };
}

/** All shots, in order. In between, `between` mixes two of them. */
export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes, mark: 0 }, [
    ["pilots", note("chen")],
    ["asks", { asked: lines("under", "other"), now: lines("under", "other"), ...note("five") }],

    ["ada", { now: lines("under"), sides: 1, places: only(["Ada"], UNDER), light: on("Ada") }],
    ["bo", { places: only(["Ada", "Bo"], UNDER), light: on("Bo") }],
    ["last", { places: UNDER, light: on("Dara", "Eli"), ...note("only") }],
    ["chen", { light: on("Chen"), mark: 1 }],
    ["stuck", { middle: 1, mark: 1, ...note("middle") }],
    ["take", { taken: 1, light: on(), answered: lines("under"), ...note("where") }],

    [
      "not",
      {
        taken: 0,
        now: lines("other"),
        light: on("Ada", "Bo", "Dara", "Eli"),
        places: OTHER,
        ...note("sides"),
      },
    ],
    ["still", { light: on("Chen"), ...note("both") }],
    ["other", { taken: 1, light: on(), answered: lines("under", "other"), ...note("where") }],
    ["neither", { now: lines("under", "other"), light: on("Chen"), ...note("four") }],

    [
      "null",
      {
        taken: 0,
        asked: lines("under", "other", "empty"),
        now: lines("empty"),
        places: EMPTY,
        light: ALL,
        ...note("null"),
      },
    ],
    [
      "has",
      { taken: 1, light: on(), answered: lines("under", "other", "empty"), ...note("equal") },
    ],

    [
      "ids",
      {
        ...UNTESTED,
        asked: lines("list"),
        now: lines("list"),
        answered: lines(),
        ids: 1,
        ...note("ids"),
      },
    ],
    ["two", { places: LIST, sides: 1, middle: 1, ...note("other") }],
    ["three", { taken: 1, light: on(), answered: lines("list") }],
    ["flight", { ...UNTESTED, flight: 1, mark: 1, answered: lines(), ...note("flight") }],
    ["many", { mark: 1 }],
    ["said", { mark: 1 }],
    ["again", { places: LONGER, sides: 1, light: on("Ada", "Dara"), mark: 1, ...note("still") }],
    ["maybe", { light: on("Bo"), mark: 1, ...note("different") }],
    ["perhaps", { middle: 1, mark: 1, ...note("perhaps") }],
    ["same", { light: on("Chen", "Eli"), mark: 1 }],
    ["nobody", { taken: 1, light: on(), answered: lines("list"), ...note("cure") }],

    [
      "try",
      {
        asked: lines("under", "other", "empty"),
        now: lines("under"),
        answered: lines("under", "other", "empty"),
        places: UNDER,
        ids: 0,
        flight: 0,
        own: 1,
      },
    ],
  ]),
  between,
);
