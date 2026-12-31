/**
 * How the picture looks at a moment: the line of each row, the bars of the pages and of the runs, and
 * how far a search goes down. The heights are parts of the room of all lines, so both forms of the
 * picture use the same looks.
 */
import { forAll } from "../../../math/film";
import { bandOf, fallOf, nextOf } from "../../../math/lanes";
import { mix, unit } from "../../../math/motion";
import {
  AT_ONCE,
  LINES,
  type LineId,
  LOADS,
  NUMBERS,
  OLD,
  PAGES,
  type Run,
  runsAfter,
  runsWith,
  searchFor,
  WRITTEN_ONCE,
  writtenBy,
} from "./rows";

/** The names beside the lines. The same line can have another name in another step. */
export const NAMES = {
  arrive: "new rows",
  index: "index",
  memory: "memory",
  "run 4": "run 4",
  "run 3": "run 3",
  "run 2": "run 2",
  "run 1": "run 1",
  old: "old run",
  new: "merged run",
  "merge 1": "merge 1",
  "merge 2": "merge 2",
  "merge 3": "merge 3",
  "merge 4": "merge 4",
} as const satisfies Record<LineId | "arrive" | "index" | `merge ${number}`, string>;
export type NameId = keyof typeof NAMES;
export const NAME_IDS = Object.keys(NAMES) as readonly NameId[];

/** A bar joins the rows of one page of the index, or all rows of one run. */
export const BAR_IDS = ["page 1", "page 2", "page 3", "page 4", ...LINES] as const;
export type BarId = (typeof BAR_IDS)[number];

/** The middle of a line, as a part of the room. */
export const lineOf = (id: LineId): number => (LINES.indexOf(id) + 0.5) / LINES.length;
/** The lines of the four merges, if each load is merged at once. The last one is the new run. */
const MERGES: readonly LineId[] = LINES.slice(-LOADS.length);
export function lineOfName(id: NameId): number {
  const merge = MERGES.find((_, i) => id === `merge ${i + 1}`);
  const line = LINES.find((one) => one === id);
  return lineOf(merge ?? line ?? (id === "arrive" ? "memory" : "old"));
}

/** For each number from 1: a value. */
type Each = readonly number[];
const each = (value: (number: number) => number): Each => NUMBERS.map(value);
const isIn = (rows: readonly number[]): Each => each((number) => (rows.includes(number) ? 1 : 0));

export interface Bar {
  /** The numbers of its first row and of its last row. */
  readonly from: number;
  readonly to: number;
  readonly y: number;
  readonly light: number;
  readonly done: number;
  readonly strength: number;
}

export interface Look {
  readonly y: Each;
  /** 1: there is a row with this number. */
  readonly there: Each;
  /** 1: the row is in memory, or its run was written just now. */
  readonly light: Each;
  /** 1: a merge has written the row. */
  readonly done: Each;
  /** 1: the search has found the row. */
  readonly found: Each;
  /** For each line: the rows that were written there. `first`: with a new run. `again`: with a merge. */
  readonly first: readonly Each[];
  readonly again: readonly Each[];
  /** The place that a row has left in its run, and how much of it shows. */
  readonly home: Each;
  readonly left: Each;
  readonly bars: Readonly<Record<BarId, Bar>>;
  readonly names: Readonly<Record<NameId, number>>;
  /** The marker for the row that somebody has deleted: its line, and how well it shows. */
  readonly marker: { readonly y: number; readonly shows: number };
  /** The grounds of the pages of the index, and the ground of the memory. */
  readonly pages: number;
  readonly memory: number;
  /** The table with the three ways to merge. */
  readonly ways: number;
  /** The upright band of a search: its number, the line where it ends, and how well it shows. */
  readonly band: { readonly at: number; readonly end: number; readonly shows: number };
  /** The numbers at the lower left: jumps for so many new rows, runs that a search looked at, rows that were written. */
  readonly jumps: number;
  readonly rows: number;
  readonly looks: number;
  readonly written: number;
  /** The rows that the merge has written until now. */
  readonly merging: number;
}

const NO_BAR: Bar = { from: 1, to: 1, y: 0, light: 0, done: 0, strength: 0 };
const NO_BAND: Look["band"] = { at: 1, end: 0, shows: 0 };
const barOf = (rows: readonly number[], line: LineId, light: number): Bar => ({
  ...NO_BAR,
  from: Math.min(...rows),
  to: Math.max(...rows),
  y: lineOf(line),
  light,
  strength: 1,
});

const NOTHING: Look = {
  y: each(() => 0),
  there: each(() => 0),
  light: each(() => 0),
  done: each(() => 0),
  found: each(() => 0),
  first: LINES.map(() => each(() => 0)),
  again: LINES.map(() => each(() => 0)),
  home: each(() => 0),
  left: each(() => 0),
  bars: forAll(BAR_IDS, () => NO_BAR),
  names: forAll(NAME_IDS, () => 0),
  marker: { y: lineOf("memory"), shows: 0 },
  pages: 0,
  memory: 1,
  ways: 0,
  band: NO_BAND,
  jumps: 0,
  rows: 0,
  looks: 0,
  written: 0,
  merging: 0,
};

/** Before a new row comes, it is a little above the first line. */
const ABOVE = 0;

const FIRST = LOADS[0] ?? [];
/**
 * The old way: so many of the first new rows are in their pages. `here`: the others wait above. Only
 * the page of the last row is in memory: the disk must read each page again when its next row comes.
 */
export function pagesLook(done: number, here: boolean): Look {
  const inside = FIRST.slice(0, done);
  const waits = FIRST.slice(done);
  const last = inside.at(-1) ?? 0;
  const read = PAGES.map((numbers) => numbers.includes(last));
  const bars = Object.fromEntries(
    PAGES.map((numbers, i) => {
      const rows = numbers.filter((number) => [...OLD, ...inside].includes(number));
      const bar = barOf(rows, "old", read[i] ? 1 : 0);
      return [`page ${i + 1}`, rows.length > 1 ? bar : { ...bar, strength: 0 }];
    }),
  );
  return {
    ...NOTHING,
    y: each((number) =>
      waits.includes(number) ? (here ? lineOf("memory") : ABOVE) : lineOf("old"),
    ),
    there: isIn([...OLD, ...inside, ...(here ? waits : [])]),
    light: isIn([
      ...(here ? waits : []),
      ...PAGES.flatMap((numbers, i) => (read[i] ? numbers : [])),
    ]),
    bars: { ...NOTHING.bars, ...bars },
    names: { ...NOTHING.names, arrive: here || done > 0 ? 1 : 0, index: 1 },
    pages: 1,
    memory: 0,
    jumps: done,
    rows: done,
  };
}

/** So many loads are on the disk, each one as a run. `memory`: the next load is in memory. */
export function runsLook(loads: number, memory: boolean, bright: LineId | null = null): Look {
  const next = LOADS[loads] ?? [];
  const lines = new Map<number, LineId>();
  const runs = runsAfter(loads);
  for (const { id, rows } of runs) {
    for (const row of rows) {
      lines.set(row, id);
    }
  }
  const y = each((number) => {
    const line = lines.get(number);
    return line === undefined
      ? memory && next.includes(number)
        ? lineOf("memory")
        : ABOVE
      : lineOf(line);
  });
  return {
    ...NOTHING,
    y,
    home: y,
    there: isIn([...lines.keys(), ...(memory ? next : [])]),
    light: each((number) =>
      (memory && next.includes(number)) || (bright !== null && lines.get(number) === bright)
        ? 1
        : 0,
    ),
    bars: {
      ...NOTHING.bars,
      ...Object.fromEntries(
        runs.map(({ id, rows }) => [id, barOf(rows, id, id === bright ? 1 : 0)]),
      ),
    },
    names: { ...NOTHING.names, memory: 1, ...Object.fromEntries(runs.map(({ id }) => [id, 1])) },
    jumps: loads,
    rows: loads * FIRST.length,
  };
}

/** The band goes down to the last run that the search looks at. If it finds the row, the row is the answer. */
export function searchLook(look: Look, runs: readonly Run[], number: number, looks?: number): Look {
  const { looks: all, found } = searchFor(runs, number);
  const count = Math.min(looks ?? all.length, all.length);
  const last = all[count - 1] ?? "memory";
  return {
    ...look,
    band: { at: number, end: lineOf(last), shows: 1 },
    found: isIn(count === all.length && found !== null ? [number] : []),
    looks: count,
  };
}

/** On a phone, the name of the new run is over so many of its first rows. */
const BELOW_NAME = 6;

/**
 * A merge of these runs into a new one, after so many rows. Between two whole numbers, a row is on
 * its way. `dropped`: this row and its marker do not go to the new run.
 */
export function mergeLook(
  before: Look,
  runs: readonly Run[],
  out: number,
  dropped: number | null = null,
): Look {
  const all = runs.flatMap(({ rows }) => rows).toSorted((a, b) => a - b);
  const kept = all.filter((number) => number !== dropped);
  const falls = (number: number): number => fallOf(out, all.indexOf(number));
  const line = lineOf("new");
  /** On a phone, the first rows fall over the place of the name, so the name comes after them. */
  const named = unit(out - BELOW_NAME);
  const goes = (number: number): boolean => all.includes(number);
  const stays = (number: number): boolean => kept.includes(number);
  /** The first row of each run that is left is bright: the merge compares only these. */
  const front = (number: number): number => {
    const rows = runs.find((run) => run.rows.includes(number))?.rows ?? [];
    const last = rows[rows.indexOf(number) - 1];
    return last === undefined ? 1 : nextOf(out, all.indexOf(last));
  };
  const bars = Object.fromEntries(
    runs.map(({ id, rows }) => {
      const bar = before.bars[id];
      // The bar begins at the first row that is still there.
      const from = rows.reduce(
        (sum, row, i) => sum + falls(row) * ((rows[i + 1] ?? row) - row),
        bar.from,
      );
      return [id, { ...bar, from, strength: 1 - falls(rows.at(-1) ?? 0) }];
    }),
  );
  const first = kept[0] ?? 1;
  const to = kept.reduce(
    (sum, row, i) => sum + (i === 0 ? 0 : falls(row) * (row - (kept[i - 1] ?? row))),
    first,
  );
  const band = all[Math.min(all.length, Math.max(1, Math.floor(bandOf(out)))) - 1] ?? 1;
  const next = all[Math.min(all.length, Math.max(1, Math.ceil(bandOf(out)))) - 1] ?? 1;
  return {
    ...before,
    y: before.y.map((y, i) => (stays(i + 1) ? mix(y, line, falls(i + 1)) : y)),
    there: before.there.map((k, i) => (goes(i + 1) && !stays(i + 1) ? k * (1 - falls(i + 1)) : k)),
    marker:
      dropped === null
        ? before.marker
        : { ...before.marker, shows: before.marker.shows * (1 - falls(dropped)) },
    light: before.light.map((k, i) => (goes(i + 1) ? front(i + 1) : k)),
    done: before.done.map((k, i) => (stays(i + 1) ? falls(i + 1) : k)),
    left: before.left.map((k, i) => (goes(i + 1) ? falls(i + 1) : k)),
    bars: {
      ...before.bars,
      ...bars,
      new: { ...NO_BAR, from: first, to, y: line, done: 1, strength: unit(to - first) },
    },
    names: { ...before.names, new: named },
    band: {
      at: mix(band, next, bandOf(out) - Math.floor(bandOf(out))),
      end: line,
      shows: unit(4 * out),
    },
    merging: kept.reduce((sum, row) => sum + falls(row), 0),
  };
}

/** Only the result of the merge of all runs is on the disk. */
export function mergedLook(): Look {
  const [run] = runsWith(LOADS.length);
  const rows = run?.rows ?? [];
  const y = each(() => lineOf("new"));
  return {
    ...NOTHING,
    y,
    home: y,
    there: isIn(rows),
    bars: { ...NOTHING.bars, new: barOf(rows, "new", 0) },
    names: { ...NOTHING.names, memory: 1, new: 1 },
    written: WRITTEN_ONCE + rows.length,
  };
}

/** The merge has just written all rows of the new run. */
const allNew = (look: Look): Pick<Look, "done" | "bars"> => ({
  done: look.there,
  bars: { ...look.bars, new: { ...look.bars.new, done: 1 } },
});

/** All rows that were written until now: with the four new runs, and with the merge. */
export function writtenLook(): Look {
  const look = mergedLook();
  const runs = runsAfter(LOADS.length).filter(({ id }) => id !== "old");
  return {
    ...look,
    ...allNew(look),
    first: LINES.map((line) => isIn(runs.find(({ id }) => id === line)?.rows ?? [])),
    names: { ...look.names, ...Object.fromEntries(runs.map(({ id }) => [id, 1])) },
  };
}

/** All rows that are written if each load is merged with the old rows at once. */
export function atOnceLook(): Look {
  const look = mergedLook();
  const merges = LOADS.map((_, i) => [...OLD, ...LOADS.slice(0, i + 1).flat()]);
  return {
    ...look,
    ...allNew(look),
    again: LINES.map((line) => isIn(line === "new" ? [] : (merges[MERGES.indexOf(line)] ?? []))),
    names: {
      ...look.names,
      new: 0,
      ...Object.fromEntries(merges.map((_, i) => [`merge ${i + 1}`, 1])),
    },
    written: AT_ONCE.reduce((a, b) => a + b, 0),
  };
}

/** Only the table with the three ways to merge. */
export const WAYS_LOOK: Look = { ...NOTHING, memory: 0, ways: 1 };

/** The row that somebody deletes. */
export const DELETED = 9;
/** All rows are in one old run again. The marker for the deleted row is on this line above it. */
export const OLD_AGAIN: Run = {
  id: "old",
  rows: runsWith(LOADS.length).flatMap(({ rows }) => rows),
};
export function markerLook(line: LineId): Look {
  const { rows, id } = OLD_AGAIN;
  const y = each(() => lineOf(id));
  return {
    ...NOTHING,
    y,
    home: y,
    there: isIn(rows),
    bars: { ...NOTHING.bars, [id]: barOf(rows, id, 0) },
    names: { ...NOTHING.names, memory: 1, [id]: 1, [line]: 1 },
    marker: { y: lineOf(line), shows: 1 },
  };
}

/** The picture of the person: the oldest runs are merged, and a search for one number. */
export function ownLook(merged: number, number: number): Look {
  const before = runsLook(LOADS.length, false);
  const runs = runsWith(merged);
  const go = runsAfter(LOADS.length).slice(LOADS.length - merged);
  const look = merged === 0 ? before : mergeLook(before, go, writtenBy(merged));
  return searchLook(look, runs, number);
}
