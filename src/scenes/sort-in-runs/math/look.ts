/**
 * How the rows look at a moment: the line of each row, the rows in memory, the rows in the output,
 * and the places of the memory. The heights are parts of the room of all lines, so both forms of
 * the picture use the same looks.
 */
import { forAll } from "../../../math/film";
import { fallOf, nextOf } from "../../../math/lanes";
import { mix, unit, within } from "../../../math/motion";
import {
  FEWEST,
  loadsOf,
  type Merge,
  mergesOf,
  NUMBERS,
  PAGES,
  type Page,
  passesOf,
  type Run,
} from "./rows";

/** The names of the lines: the pages of the table, the runs, the runs after a first merge, and the output. */
export type NameId = `${"page" | "run" | "new run"} ${number}` | "output";
export const NAME_IDS: readonly NameId[] = [
  ...PAGES.map((_, i): NameId => `page ${i + 1}`),
  ...[1, 2, 3, 4].map((i): NameId => `run ${i}`),
  ...[1, 2].map((i): NameId => `new run ${i}`),
  "output",
];

/** The largest memory of the person: it has a place for each page. */
export const MOST = PAGES.length;
const ALL_PLACES = Array.from({ length: MOST }, (_, i) => i);

export const keyOf = (page: Page): string => [...page].sort((a, b) => a - b).join("-");
/** The pages of the table, and the pages of all runs for each memory from 3 places on. */
const BAR_PAGES = new Map<string, Page>(
  [
    ...PAGES,
    ...Array.from({ length: MOST - 2 }, (_, i) => passesOf(i + 3))
      .flat(2)
      .flat(),
  ].map((page) => [keyOf(page), page]),
);
export const BARS: readonly (readonly [key: string, page: Page])[] = [...BAR_PAGES];

/** For each row, from the row with the number 1: a value. */
type Each = readonly number[];
const each = (value: (number: number) => number): Each => NUMBERS.map(value);

export interface Look {
  /** The line of each row. */
  readonly y: Each;
  /** 1: the row is in memory. */
  readonly light: Each;
  /** 1: the row is in the output, or the simplest way has found it. */
  readonly done: Each;
  /** The place that a row has left in its run, and how much of it shows. */
  readonly home: Each;
  readonly left: Each;
  /** 1: the bar of this page is there. A page has a bar while all its rows are on one line. */
  readonly bars: Readonly<Record<string, number>>;
  readonly names: Readonly<Record<NameId, { readonly y: number; readonly strength: number }>>;
  /** 1: a page is in this place of the memory. */
  readonly full: Each;
  /** For how many pages the memory has a place, and 1: a page of the output is in the last place. */
  readonly places: number;
  readonly output: number;
  /** How many pages were read until now. */
  readonly read: number;
  /** 0: twelve thin lines. 1: a few thick ones. */
  readonly few: number;
}

export const nameIn = ({ names }: Look, id: NameId) => names[id] ?? { y: 0, strength: 0 };

/** The middle of a line of the table. The first page is 0. */
const lineOf = (page: number): number => (page + 0.5) / PAGES.length;
/** The line of the output, and the line of a run above it. */
export const OUTPUT_LINE = 0.875;
export const runLine = (run: number, runs: number): number => ((run + 0.5) / runs) * 0.75;

const namesOf = (shown: readonly (readonly [id: NameId, y: number])[]): Look["names"] => {
  const here = new Map(shown);
  return forAll(NAME_IDS, (id) => ({ y: here.get(id) ?? 0, strength: here.has(id) ? 1 : 0 }));
};
const barsOf = (pages: readonly Page[]): Look["bars"] => {
  const keys = new Set(pages.map(keyOf));
  return forAll([...BAR_PAGES.keys()], (key) => (keys.has(key) ? 1 : 0));
};
const fullOf = (pages: number): Each => ALL_PLACES.map((i) => (i < pages ? 1 : 0));

const pageOfRow = (number: number): number => PAGES.findIndex((page) => page.includes(number));

/** The table on the disk. Nothing is in memory. */
export const tableLook = (places: number): Look => ({
  y: each((number) => lineOf(pageOfRow(number))),
  light: each(() => 0),
  done: each(() => 0),
  home: each((number) => lineOf(pageOfRow(number))),
  left: each(() => 0),
  bars: barsOf(PAGES),
  names: namesOf(PAGES.map((_, i) => [`page ${i + 1}`, lineOf(i)])),
  full: fullOf(0),
  places,
  output: 0,
  read: 0,
  few: 0,
});

/** The pages of one load are in memory. */
export const loaded = (look: Look, load: number, read: number): Look => {
  const pages = loadsOf(look.places)[load] ?? [];
  const rows = pages.flat();
  return {
    ...look,
    light: each((number) => (rows.includes(number) ? 1 : 0)),
    full: fullOf(pages.length),
    read,
  };
};

/** How far a load is: in memory without order, sorted, on one line, and on the disk as a run. */
type Phase = "read" | "sorted" | "line" | "written";

/** The loads before `load` are runs on the disk. This load is in one of its phases. */
export function loadLook(places: number, load: number, phase: Phase): Look {
  const table = tableLook(places);
  const loads = loadsOf(places);
  const runs = passesOf(places)[0] ?? [];
  const first = (i: number): number => i * places;
  const isLine = (i: number): boolean => i < load || (i === load && phase !== "sorted");
  /** The loads that are sorted now. */
  const isSorted = (i: number): boolean => i < load || (i === load && phase !== "read");
  const middle = (i: number): number => first(i) / MOST + (loads[i]?.length ?? 0) / MOST / 2;
  const lines = new Map<number, number>();
  for (const [i, run] of runs.entries()) {
    for (const [j, page] of (isSorted(i) ? run : (loads[i] ?? [])).entries()) {
      for (const number of page) {
        lines.set(number, isSorted(i) && isLine(i) ? middle(i) : lineOf(first(i) + j));
      }
    }
  }
  const y = each((number) => lines.get(number) ?? 0);
  const names = runs.flatMap((_, i): readonly (readonly [NameId, number])[] =>
    isSorted(i)
      ? isLine(i)
        ? [[`run ${i + 1}`, middle(i)]]
        : []
      : (loads[i] ?? []).map((_page, j) => [`page ${first(i) + j + 1}`, lineOf(first(i) + j)]),
  );
  const look: Look = {
    ...table,
    y,
    home: y,
    bars: barsOf(runs.flatMap((run, i) => (isSorted(i) ? run : (loads[i] ?? [])))),
    names: namesOf(names),
  };
  const read = loads.slice(0, load + 1).flat().length;
  return phase === "written" ? { ...look, read } : loaded(look, load, read);
}

interface Lines {
  /** The runs on the disk, each with its name and its line. */
  readonly runs: readonly { readonly run: Run; readonly id: NameId; readonly y: number }[];
  readonly places: number;
  readonly read: number;
}
/** Some runs on the disk, each one on its line. Nothing is in memory. */
export function runsLook({ runs, places, read }: Lines): Look {
  const lines = new Map(runs.flatMap(({ run, y }) => run.flat().map((number) => [number, y])));
  const y = each((number) => lines.get(number) ?? 0);
  return {
    ...tableLook(places),
    y,
    home: y,
    bars: barsOf(runs.flatMap(({ run }) => run)),
    names: namesOf(runs.map(({ id, y: line }) => [id, line])),
    read,
    few: 1,
  };
}

/** A merge in the picture: the runs that go in, and the line and the name of what comes out. */
export interface Going {
  /** All runs before the merge. */
  readonly before: Look;
  readonly merge: Merge;
  readonly y: number;
  readonly id: NameId;
}

/** How bright the place for the output is while it waits for its first row, and after the last one. */
export const WAITS = 0.4;

/** A merge after so many rows. Between two whole numbers, a row is on its way. */
export function mergeLook({ before, merge, y, id }: Going, out: number): Look {
  const rows = merge.to.flat();
  const falls = (number: number): number => fallOf(out, rows.indexOf(number));
  /** 1: this page is in memory, or was there. The next page of a run comes when its page is empty. */
  const comes = (run: Run, i: number): number => {
    const last = run[i - 1]?.at(-1);
    return last === undefined ? 1 : nextOf(out, rows.indexOf(last));
  };
  const pages = merge.from.flatMap((run) => run.map((page, i) => ({ page, k: comes(run, i) })));
  const pageOf = (number: number) => pages.find(({ page }) => page.includes(number));
  const isIn = (number: number): boolean => rows.includes(number);
  const shown = (page: Page): number => Math.max(...page.map(falls));
  const output = new Set(merge.to.map(keyOf));
  return {
    ...before,
    y: before.y.map((line, i) => (isIn(i + 1) ? mix(line, y, falls(i + 1)) : line)),
    light: before.light.map((k, i) => (isIn(i + 1) ? (pageOf(i + 1)?.k ?? 0) : k)),
    done: before.done.map((k, i) => (isIn(i + 1) ? falls(i + 1) : k)),
    left: before.left.map((k, i) => (isIn(i + 1) ? falls(i + 1) : k)),
    // The bar of a page goes with its first row. The bar of an output page comes with its last row.
    bars: Object.fromEntries(
      BARS.map(([key, page]) => {
        const own = pages.some((one) => keyOf(one.page) === key) ? 1 - unit(3 * shown(page)) : 0;
        const made = output.has(key) ? Math.min(...page.map(falls)) : 0;
        return [key, page.every(isIn) ? Math.max(own, made) : (before.bars[key] ?? 0)];
      }),
    ),
    names: { ...before.names, [id]: { y, strength: 1 } },
    full: ALL_PLACES.map((i) => {
      const run = merge.from[i];
      return run === undefined
        ? 0
        : run.reduce((sum, page, j) => sum + comes(run, j) * (1 - Math.min(...page.map(falls))), 0);
    }),
    output: mix(WAITS, 1, falls(rows[0] ?? 0) * (1 - within(out, rows.length - 0.25, rows.length))),
    read: before.read + pages.reduce((sum, { k }) => sum + k, 0),
  };
}

/** The runs before the last merge, for a memory of this size, and this merge. Null: there is no merge. */
export function lastMerge(places: number): Going | null {
  const merge = mergesOf(places).at(-1);
  const passes = passesOf(places);
  if (merge === undefined) {
    return null;
  }
  const count = merge.from.length;
  const runs = merge.from.map((run, i) => {
    const id: NameId = passes.length > 2 ? `new run ${i + 1}` : `run ${i + 1}`;
    return { run, id, y: runLine(i, count) };
  });
  const read = PAGES.length * (passes.length - 1);
  return { before: runsLook({ runs, places, read }), merge, y: OUTPUT_LINE, id: "output" };
}

/** A memory that holds the whole table: the rows go from the memory to the output. */
export function allInMemory(places: number): Look {
  const run = passesOf(places)[0]?.[0] ?? [];
  const look = runsLook({ runs: [{ run, id: "output", y: OUTPUT_LINE }], places, read: MOST });
  return { ...look, done: each(() => 1), light: each(() => 1), full: fullOf(MOST) };
}

/** The picture of the person: the last merge for this memory, after so many rows. */
export const ownLook = (places: number, out: number): Look => {
  const going = lastMerge(places);
  return going === null ? allInMemory(places) : mergeLook(going, out);
};

/**
 * The first merges with 3 places. Each merge has three lines: two runs, and below them what comes
 * out. In the second merge, the result of the first one is already there.
 */
export function pairMerges(): readonly [first: Going, second: Going] {
  const places = FEWEST;
  const runs = passesOf(places)[0] ?? [];
  const [one, two] = mergesOf(places);
  if (one === undefined || two === undefined) {
    throw new Error("With 3 places, there are two first merges.");
  }
  // The third line of each group of three stays free for the output.
  const line = (i: number): number => (i + Math.floor(i / 2) + 0.5) / 6;
  const before = runsLook({
    runs: runs.map((run, i) => ({ run, id: `run ${i + 1}` as const, y: line(i) })),
    places,
    read: MOST,
  });
  const first: Going = { before, merge: one, y: 2.5 / 6, id: "new run 1" };
  const after = mergeLook(first, one.to.flat().length);
  return [
    first,
    { before: { ...after, full: fullOf(0) }, merge: two, y: 5.5 / 6, id: "new run 2" },
  ];
}
