/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, forAll, lit, shotsFrom } from "../../../math/film";
import { mix, mixAll, smooth, staggered, within } from "../../../math/motion";
import {
  atOnceLook,
  BAR_IDS,
  DELETED,
  type Look,
  lineOf,
  markerLook,
  mergedLook,
  mergeLook,
  OLD_AGAIN,
  ownLook,
  pagesLook,
  runsLook,
  searchLook,
  WAYS_LOOK,
  writtenLook,
} from "./look";
import { LINES, LOADS, NUMBERS, runsAfter, runsWith } from "./rows";

/** The short texts below the picture. */
export const NOTES = {
  pages: "4 pages: 1 to 6, 7 to 12, 13 to 18 and 19 to 24.",
  order: "First 14, then 3, then 20, then 9.",
  read: "The disk must go to this page and read it.",
  back: "Each page must also be written back: not counted here.",
  large: "In a large index, almost each new row does this.",
  room: "The memory has room for 4 rows here.",
  sorted: "It is full now, and its rows are in order.",
  run: "This is a sorted run, as in a sort.",
  stay: "The old rows are one more run. They stay as they are.",
  log: "A log on the disk keeps the memory safe in a crash.",
  newest: "The newest run is at the top.",
  first: "A search starts at the newest rows.",
  stop: "From the newest run to the oldest. Stop at the row.",
  filter: "A filter in memory could skip most of these runs.",
  front: "As in a sort: each time, the smallest front goes.",
  gap: "No row has the number 10, so there is a gap.",
  sum: "16 rows for the 4 runs, and 23 for the merge.",
  once: "First 7 old and 4 new rows: 11. Then 15, 19 and 23.",
  name: "LSM: log-structured merge. Old runs never change.",
  marker: "A run never changes, so row 9 stays on the disk.",
  hides: "A search finds the marker first, and stops there.",
  others: "Other new rows go with it. They are not drawn here.",
  drops: "No run is older than these two, so both can go.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

/** What the large number counts. */
export const COUNT_IDS = ["jumps", "looks", "merging", "written", "own"] as const;
export type CountId = (typeof COUNT_IDS)[number];

/** The rows that the scene searches: one is in a new run, and one is old. */
export const SOUGHT = { near: 5, far: 13 } as const;
/** The runs and the number of the person before the first click. */
export const OWN = { merged: 0, find: SOUGHT.far } as const;

const ALL = runsAfter(LOADS.length);
const PILE = runsLook(LOADS.length, false);
const ROWS = ALL.flatMap(({ rows }) => rows).length;

/** The two merges of the scene, after so many rows: the one of all runs, and the one that drops the deleted row. */
const MERGING = {
  runs: (out: number): Look => mergeLook(PILE, ALL, out),
  marker: (out: number): Look => mergeLook(markerLook("run 1"), [OLD_AGAIN], out, DELETED),
};

export interface Shot {
  readonly look: Look;
  /** The merge that goes on, and how many of its rows are out. "": there is no merge. */
  readonly going: "" | keyof typeof MERGING;
  readonly out: number;
  /** The new rows of this load come one after the other. 0: all rows move together. */
  readonly load: number;
  readonly counts: Readonly<Record<CountId, number>>;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the runs and the number of the person. */
  readonly own: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const counts = (...ids: readonly CountId[]): Partial<Shot> => ({ counts: lit(COUNT_IDS, ids) });
const merged = (going: keyof typeof MERGING, out: number): Partial<Shot> => ({
  look: MERGING[going](out),
  going,
  out,
});
const search = (number: number, looks?: number): Partial<Shot> => ({
  look: searchLook(PILE, ALL, number, looks),
});

/** The band of a search is only in the memory. */
const lookFrom = (look: Look, number: number): Look => ({
  ...look,
  band: { at: number, end: lineOf("memory"), shows: 1 },
});

type Band = Look["band"];
const START: Shot = {
  look: pagesLook(0, false),
  going: "",
  out: 0,
  load: 0,
  counts: lit(COUNT_IDS, []),
  notes: lit(NOTE_IDS, []),
  own: 0,
};
const once: Partial<Shot> = { notes: START.notes, load: 0, going: "" };

/** A band that comes or goes does not move: it is at its number. */
const bandBetween = (before: Band, after: Band, mixed: Band): Band =>
  before.shows === 0
    ? { ...after, shows: mixed.shows }
    : after.shows === 0
      ? { ...before, shows: mixed.shows }
      : mixed;

/** A merge goes on row after row, and a new load comes row after row. Other motions go together. */
function between(before: Shot, after: Shot, k: number): Shot {
  const mixed = mixAll(before, after, k);
  if (before.going !== "" && before.going === after.going) {
    const out = mix(before.out, after.out, k);
    return { ...mixed, look: MERGING[before.going](out), out };
  }
  // The table with the ways to merge stands where the rows are. So the rows go before it comes, and
  // they come after it has gone. They stay at their lines on the way.
  const [toTable, fromTable] = [after.look.ways > 0, before.look.ways > 0];
  const load = LOADS[after.load - 1] ?? [];
  const partOf = (number: number): number =>
    load.includes(number) ? smooth(staggered(k, load.indexOf(number), load.length, 1.4)) : k;
  const each = (key: "y" | "there" | "light") =>
    NUMBERS.map((number, i) =>
      mix(before.look[key][i] ?? 0, after.look[key][i] ?? 0, partOf(number)),
    );
  // The jump and its rows count when the rows are at their place, and both at the same moment.
  const { jumps, rows } = k < 0.9 && before.counts.jumps > 0 ? before.look : after.look;
  /** A number that goes keeps its value, and one that comes has its value at once. It changes with the picture. */
  const numberOf = (key: "looks" | "merging" | "written", id: CountId): number =>
    (before.counts[id] === 0 || (after.counts[id] > 0 && k >= 0.9) ? after : before).look[key];
  /** A search goes on: its band goes down, and the number of the looks grows with it. */
  const [from, to] = [before.look.band, after.look.band];
  const goesOn = from.shows > 0 && from.at === to.at && after.counts.looks > 0;
  return {
    ...mixed,
    going: "",
    look: {
      ...mixed.look,
      jumps,
      rows,
      // A bar joins its rows when they are at their line. It goes before they go.
      bars: forAll(BAR_IDS, (id) => {
        const [from, to] = [before.look.bars[id], after.look.bars[id]];
        return from.strength === 0
          ? { ...to, strength: to.strength * within(k, 0.98, 1) }
          : to.strength === 0
            ? { ...from, strength: from.strength * (1 - within(k, 0, 0.02)) }
            : mixed.look.bars[id];
      }),
      y: toTable ? before.look.y : fromTable ? after.look.y : each("y"),
      there: toTable
        ? before.look.there.map((there) => there * (1 - within(k, 0, 0.5)))
        : fromTable
          ? after.look.there.map((there) => there * within(k, 0.5, 1))
          : each("there"),
      light: each("light"),
      // The band comes to the row first, and then the row is found.
      found: NUMBERS.map((_, i) => {
        const [from, to] = [before.look.found[i] ?? 0, after.look.found[i] ?? 0];
        return mix(from, to, to > from ? within(k, 0.8, 1) : within(k, 0, 0.2));
      }),
      band: bandBetween(before.look.band, after.look.band, mixed.look.band),
      looks: goesOn ? mixed.look.looks : numberOf("looks", "looks"),
      merging: numberOf("merging", "merging"),
      written: numberOf("written", "written"),
      // One merge comes after the other.
      again: before.look.again.map((line, i) =>
        mixAll(line, after.look.again[i] ?? line, smooth(staggered(k, i, LINES.length, 2))),
      ),
      // An empty place does not move. It goes where it is.
      home: NUMBERS.map((_, i) =>
        (before.look.left[i] ?? 0) > 0 ? (before.look.home[i] ?? 0) : (after.look.home[i] ?? 0),
      ),
    },
  };
}

const afterMerge = mergedLook();

/** The scene goes to the first shot of a step in a very short time, so a button of a step shows its picture. */
export const FILM = filmOf(
  shotsFrom(START, once, [
    ["index", note("pages")],
    ["rows", { look: pagesLook(0, true), load: 1, ...note("order") }],
    ["fall 1", { look: pagesLook(1, true), ...counts("jumps"), ...note("read") }],
    ["fall 2", { look: pagesLook(2, true) }],
    ["fall 3", { look: pagesLook(3, true) }],
    ["fall 4", { look: pagesLook(4, true) }],
    ["back", note("back")],
    ["large", note("large")],

    ["empty", { look: runsLook(0, false), ...counts(), ...note("room") }],
    ["load 1", { look: runsLook(0, true), load: 1, ...note("sorted") }],
    ["run 1", { look: runsLook(1, false, "run 1"), ...counts("jumps"), ...note("run") }],
    ["stay", note("stay")],
    ["load 2", { look: runsLook(1, true), load: 2, ...note("log") }],
    ["run 2", { look: runsLook(2, false, "run 2"), ...note("log") }],
    ["load 3", { look: runsLook(2, true), load: 3, ...note("log") }],
    ["run 3", { look: runsLook(3, false, "run 3") }],
    ["load 4", { look: runsLook(3, true), load: 4 }],
    ["run 4", { look: runsLook(4, false, "run 4") }],
    ["pile", { look: PILE, ...note("newest") }],

    ["where", { look: lookFrom(PILE, SOUGHT.near), ...counts(), ...note("first") }],
    ["look 1", { ...search(SOUGHT.near, 1), ...counts("looks") }],
    ["look 2", search(SOUGHT.near)],
    ["ask", { look: lookFrom(PILE, SOUGHT.far), ...counts(), ...note("stop") }],
    ["looks", { ...search(SOUGHT.far), ...counts("looks"), ...note("filter") }],

    ["merge", { ...merged("runs", 0), ...counts("merging"), ...note("front") }],
    ["merged", { ...merged("runs", ROWS), ...note("front") }],
    [
      "one",
      {
        look: searchLook(afterMerge, runsWith(LOADS.length), SOUGHT.far),
        ...counts("looks"),
        ...note("gap"),
      },
    ],
    ["again", { look: writtenLook(), ...counts("written"), ...note("sum") }],
    ["once", { look: atOnceLook(), ...note("once") }],
    ["choose", { look: WAYS_LOOK, ...counts() }],
    ["name", note("name")],

    ["marker", { look: markerLook("memory"), ...note("marker") }],
    ["hides", { look: lookFrom(markerLook("memory"), DELETED), ...note("hides") }],
    ["down", { look: markerLook("run 1"), ...note("others") }],
    ["meets", { ...merged("marker", 0), ...counts("merging"), ...note("drops") }],
    ["drops", { ...merged("marker", ROWS), ...note("drops") }],

    ["try", { look: ownLook(OWN.merged, OWN.find), ...counts("own"), own: 1 }],
  ]),
  between,
);
