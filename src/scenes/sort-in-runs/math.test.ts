import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Label, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, OWN, type SortParams, shotOf, type Tone } from "./math";
import { FILM, NOTES, PLACES } from "./math/film";
import { WAITS } from "./math/look";
import { frontOf, NUMBERS, PAGES, passesOf, readsOf, SIMPLE } from "./math/rows";
import { scene } from "./scene";

const START: SortParams = { shot: 0, guess: 0, ...OWN };
const at = (shot: string): SortParams => ({ ...START, shot: shotOf(shot) });
type Picture = Drawing<Tone>;
const formsOf = (p: SortParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => (strength ?? 1) > 0.02);
const wordsIn = (picture: Picture, key: RegExp): readonly string[] =>
  shown(picture)
    .filter((text) => key.test(text.key))
    .map(wordsOf);

const SIZES = Array.from({ length: PAGES.length - 2 }, (_, i) => i + 3);
const OWNS = SIZES.flatMap((places) => NUMBERS.map((out) => ({ places, out })));
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<SortParams> = fc.oneof(
  film,
  fc.constantFrom(...OWNS).map((own) => ({ ...at("try"), ...own })),
);

const smallest = (rows: readonly number[]): number => Math.min(...rows);

type Pages = readonly (readonly number[])[];
/** What the memory holds in a merge when so many rows are out: for each run, the rest of its page. */
interface State {
  readonly memory: Pages;
  readonly disk: readonly Pages[];
  readonly reads: number;
  readonly out: readonly number[];
}
/**
 * A merge as a machine does it: it sees only the rows in the memory, takes the smallest one, and
 * reads the next page of a run when a page is empty. A second way, without the finished result.
 */
function mergeByHand(runs: readonly Pages[]): readonly State[] {
  let state: State = {
    memory: runs.map((run) => run[0] ?? []),
    disk: runs.map((run) => run.slice(1)),
    reads: runs.length,
    out: [],
  };
  const states = [state];
  while (state.memory.some((page) => page.length > 0)) {
    const row = smallest(state.memory.flat());
    const rest = state.memory.map((page) => page.filter((one) => one !== row));
    const empty = rest.map((page, i) => page.length === 0 && (state.disk[i]?.length ?? 0) > 0);
    state = {
      memory: rest.map((page, i) => (empty[i] ? (state.disk[i]?.[0] ?? []) : page)),
      disk: state.disk.map((run, i) => (empty[i] ? run.slice(1) : run)),
      reads: state.reads + empty.filter(Boolean).length,
      out: [...state.out, row],
    };
    states.push(state);
  }
  return states;
}

const inPages = (rows: readonly number[]): Pages =>
  rows.flatMap((_, i) => (i % 2 === 0 ? [rows.slice(i, i + 2)] : []));
/** The whole sort as a machine does it. `last`: the runs before the last merge. */
function sortByHand(places: number) {
  let runs: Pages[] = [];
  let reads = 0;
  for (let i = 0; i < PAGES.length; i += places) {
    const left = new Set(PAGES.slice(i, i + places).flat());
    reads += Math.min(places, PAGES.length - i);
    const rows: number[] = [];
    while (left.size > 0) {
      const row = smallest([...left]);
      rows.push(row);
      left.delete(row);
    }
    runs.push(inPages(rows));
  }
  const first = runs.length;
  let [last, merges, passes] = [runs, 0, 0];
  while (runs.length > 1) {
    last = runs;
    const next: Pages[] = [];
    for (let i = 0; i < runs.length; i += places - 1) {
      const states = mergeByHand(runs.slice(i, i + places - 1));
      reads += states.at(-1)?.reads ?? 0;
      next.push(inPages(states.at(-1)?.out ?? []));
      merges += 1;
    }
    runs = next;
    passes += 1;
  }
  return { first, last, merges, passes, reads, rows: runs.flat(2) };
}

describe("the table", () => {
  it("has the numbers from 1 to 24 in no order", () => {
    expect(NUMBERS).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    expect(PAGES).toHaveLength(12);
    expect(PAGES.every((page) => page.length === 2)).toBe(true);
    expect(PAGES.flat()).not.toEqual(NUMBERS);
  });
});

describe("the sort", () => {
  it("is the one of a machine that sees only its memory", () => {
    for (const places of SIZES) {
      const hand = sortByHand(places);
      const passes = passesOf(places);
      expect(hand.rows, `${places} places`).toEqual(NUMBERS);
      expect(passes.at(-1)?.flat(2)).toEqual(NUMBERS);
      expect(passes[0]).toHaveLength(hand.first);
      expect(passes).toHaveLength(hand.passes + 1);
      expect(readsOf(places)).toBe(hand.reads);
      expect(passes.at(-2) ?? passes.at(-1)).toEqual(hand.last);
    }
  });

  it("reads as many pages as the rule says", () => {
    // One pass for the runs, and then each pass makes the number of runs smaller by the factor M - 1.
    for (const places of SIZES) {
      let [runs, passes] = [PAGES.length / places, 1];
      while (runs > 1) {
        runs /= places - 1;
        passes += 1;
      }
      expect(readsOf(places), `${places} places`).toBe(passes * PAGES.length);
    }
    expect(SIZES.map(readsOf)).toEqual([36, 24, 24, 24, 24, 24, 24, 24, 24, 12]);
  });

  test.prop([
    fc.uniqueArray(fc.integer({ min: 0, max: 999 }), { minLength: 2, maxLength: 60 }),
    fc.integer({ min: 2, max: 8 }),
  ])("has the smallest row that is left in front of a run, for each table", (rows, runs) => {
    const size = Math.ceil(rows.length / runs);
    const lists = Array.from({ length: runs }, (_, i) => rows.slice(i * size, (i + 1) * size))
      .filter((list) => list.length > 0)
      .map((list) => inPages(list.toSorted((a, b) => a - b)));
    for (const last of [-1, ...rows]) {
      const left = rows.filter((row) => row > last);
      const fronts = lists.flatMap((run) => frontOf(run, last) ?? []).filter((row) => row > last);
      expect(left.length === 0 || fronts.includes(smallest(left))).toBe(true);
      // One page of each run is enough, so there are never more pages than runs.
      expect(lists.filter((run) => frontOf(run, last) !== undefined)).toHaveLength(
        lists.filter((run) => run.flat().some((row) => row > last)).length,
      );
    }
  });

  it("costs one reading of the whole table for each row in the simplest way", () => {
    let reads = 0;
    const out: number[] = [];
    while (out.length < 24) {
      let best = Number.POSITIVE_INFINITY;
      for (const page of PAGES) {
        reads += 1;
        for (const row of page) {
          best = !out.includes(row) && row < best ? row : best;
        }
      }
      out.push(best);
    }
    expect(out).toEqual(NUMBERS);
    expect(SIMPLE).toBe(reads);
  });
});

/** The middle of each row that a person sees, from its number. */
const rowsIn = (picture: Picture) =>
  shown(picture)
    .filter(({ key }) => key.startsWith("number"))
    .map((text) => {
      const [[left, top], [right, bottom]] = lettersOf(text);
      return { number: Number(wordsOf(text)), x: (left + right) / 2, y: (top + bottom) / 2 };
    });
/** The rows with a surface of this kind that shows completely. */
const bright = (picture: Picture, kind: "memory" | "output"): readonly number[] =>
  NUMBERS.filter((number) => {
    const out = strengthOf(picture, `row ${number} out`) > 0.99;
    const row = picture.surfaces.find(({ key }) => key === `row ${number}`);
    return kind === "output" ? out : !out && (row?.light ?? 0) > 0.99;
  });
/** The rows of each line from top to bottom, and in a line from left to right. */
function linesIn(picture: Picture): readonly (readonly number[])[] {
  const lines: { y: number; rows: number[] }[] = [];
  for (const { number, y } of rowsIn(picture).toSorted((a, b) => a.y - b.y || a.x - b.x)) {
    const line = lines.at(-1);
    if (line !== undefined && Math.abs(line.y - y) < 0.5) {
      line.rows.push(number);
    } else {
      lines.push({ y, rows: [number] });
    }
  }
  return lines.map(({ rows }) => rows);
}
/** The pages that have a bar. The bar goes from the first row to the last one. */
const barsIn = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ key, strength }) => /^bar [\d-]+( out)?$/.test(key) && strength > 0.5)
    .map(({ key }) => key.replace(/^bar | out$/g, ""))
    .filter((key, i, all) => all.indexOf(key) === i)
    .toSorted();
const barsOf = (pages: Pages): readonly string[] =>
  pages.map((page) => page.toSorted((a, b) => a - b).join("-")).toSorted();
const boxesIn = (picture: Picture, kind: "full" | "output"): readonly number[] =>
  picture.surfaces
    .filter(({ key, strength }) => key.startsWith(kind) && strength > 0.99)
    .map(({ key }) => Number(key.split(" ")[1]));
const countIn = (picture: Picture): string => wordsIn(picture, /^(count|total)/).join(" ");
/** The place in the memory for the output, and how bright it is. */
const outputIn = (picture: Picture): readonly (readonly [place: number, strength: number])[] =>
  picture.surfaces
    .filter(({ key }) => key.startsWith("output"))
    .map(({ key, strength }) => [Number(key.split(" ")[1]), strength]);

/** The picture shows the last merge of this memory after so many rows. */
function expectMerge(picture: Picture, places: number, out: number, name: string): void {
  const { last } = sortByHand(places);
  const state = mergeByHand(last)[out];
  if (state === undefined) {
    throw new Error("There are not so many rows.");
  }
  const { memory, disk } = state;
  const left = memory.map((page, i) => [...page, ...(disk[i]?.flat() ?? [])]);
  expect(linesIn(picture), name).toEqual([...left, state.out].filter((line) => line.length > 0));
  expect(bright(picture, "output"), name).toEqual(state.out);
  expect(bright(picture, "memory"), name).toEqual(memory.flat().toSorted((a, b) => a - b));
  const used = memory.flatMap((page, i) => (page.length > 0 ? [i + 1] : []));
  expect(boxesIn(picture, "full"), name).toEqual(used);
  expect(used.length).toBeLessThan(places);
  // The place for the output is quiet before the first row and after the last one.
  expect(outputIn(picture), name).toEqual([[places, out === 0 || out === 24 ? WAITS : 1]]);
  // The band is on the row that went last.
  if (out > 0) {
    const band = boxOf(picture, "band");
    const { x = 0 } = rowsIn(picture).find(({ number }) => number === out) ?? {};
    expectClose((band.left + band.right) / 2, x, 0.02);
  }
  // Each row that is out has left an empty place in its run, on the line of its run.
  const homes = picture.surfaces.filter(({ key }) => key.startsWith("home"));
  expect(homes.map(({ key }) => Number(key.split(" ")[1])).toSorted((a, b) => a - b)).toEqual(
    state.out,
  );
  for (const [i, run] of last.entries()) {
    const label = shown(picture).filter(({ key }) => /^(new )?run/.test(key))[i];
    const middle = (key: string): number =>
      (boxOf(picture, key).top + boxOf(picture, key).bottom) / 2;
    const heights = run
      .flat()
      .map((row) => middle(state.out.includes(row) ? `home ${row}` : `row ${row}`));
    expect(new Set(heights.map((y) => y.toFixed(3))).size, name).toBe(1);
    // Its name is beside this line, or a little above it.
    const [[, top], [, bottom]] = lettersOf(label as Label<Tone>);
    const away = (heights[0] ?? 0) - (top + bottom) / 2;
    expect(away).toBeGreaterThan(-1);
    expect(away).toBeLessThan(6);
  }
  // A page has its bar while both rows are there. In the output, each two rows are one page.
  const whole = [...memory.filter((page) => page.length === 2), ...disk.flat()];
  expect(barsIn(picture), name).toEqual(
    barsOf([...whole, ...inPages(state.out).filter((page) => page.length === 2)]),
  );
}

describe("the film", () => {
  it("shows the pages of the table first", () => {
    for (const picture of formsOf(at("table"))) {
      const lines = PAGES.map((page) => page.toSorted((a, b) => a - b));
      expect(linesIn(picture)).toEqual(lines);
      expect(barsIn(picture)).toEqual(barsOf(PAGES));
      expect([...bright(picture, "memory"), ...bright(picture, "output")]).toEqual([]);
      expect(countIn(picture)).toBe("");
    }
  });

  it("reads all pages for one row in the simplest way, 4 at a time", () => {
    for (const [round, shots] of [
      ["1 a", "1 b", "1 c"],
      ["2 a", "2 b", "2 c"],
    ].entries()) {
      for (const [part, shot] of shots.entries()) {
        for (const picture of formsOf(at(shot))) {
          const pages = PAGES.slice(4 * part, 4 * part + 4).flat();
          const found = NUMBERS.slice(0, round);
          expect(bright(picture, "memory")).toEqual(
            pages.filter((row) => !found.includes(row)).toSorted((a, b) => a - b),
          );
          expect(bright(picture, "output")).toEqual(found);
          expect(boxesIn(picture, "full")).toEqual([1, 2, 3, 4]);
          expect(countIn(picture)).toBe(`${12 * round + 4 * (part + 1)} pages read`);
        }
      }
    }
    for (const [shot, rows, reads] of [
      ["1 found", 1, 12],
      ["2 found", 2, 24],
      ["all", 24, 288],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        expect(bright(picture, "output")).toEqual(NUMBERS.slice(0, rows));
        expect(countIn(picture)).toBe(`${reads} pages read`);
        // The rows are found where they are. They do not move.
        expect(linesIn(picture)).toEqual(linesIn(model(at("table")).drawing));
      }
    }
  });

  it("makes a run of each load", () => {
    const { last } = sortByHand(PLACES);
    const sorted = (page: readonly number[]) => page.toSorted((a, b) => a - b);
    const table = PAGES.map(sorted);
    const [one = [], two = [], three = []] = last;
    const rest = (from: number): Pages => table.slice(from);
    const states: readonly (readonly [shot: string, lines: Pages, load: number, reads: number])[] =
      [
        ["fill", table, 0, 4],
        ["sort", [...one, ...rest(4)], 0, 4],
        ["line", [one.flat(), ...rest(4)], 0, 4],
        ["disk", [one.flat(), ...rest(4)], -1, 4],
        ["2 fill", [one.flat(), ...rest(4)], 1, 8],
        ["2 sort", [one.flat(), ...two, ...rest(8)], 1, 8],
        ["2 disk", [one.flat(), two.flat(), ...rest(8)], -1, 8],
        ["3 fill", [one.flat(), two.flat(), ...rest(8)], 2, 12],
        ["3 sort", [one.flat(), two.flat(), ...three], 2, 12],
        ["3 disk", [one.flat(), two.flat(), three.flat()], -1, 12],
        ["runs", [one.flat(), two.flat(), three.flat()], -1, 12],
      ];
    for (const [shot, lines, load, reads] of states) {
      for (const picture of formsOf(at(shot))) {
        expect(linesIn(picture), shot).toEqual(lines);
        const memory = load < 0 ? [] : PAGES.slice(4 * load, 4 * load + 4).flat();
        expect(bright(picture, "memory"), shot).toEqual(sorted(memory));
        expect(boxesIn(picture, "full"), shot).toEqual(load < 0 ? [] : [1, 2, 3, 4]);
        expect(countIn(picture), shot).toBe(`${reads} pages read`);
      }
    }
    const runs = formsOf(at("runs")).map((picture) => wordsIn(picture, /^run/));
    expect(runs).toEqual([
      ["run 1", "run 2", "run 3"],
      ["run 1", "run 2", "run 3"],
    ]);
  });

  it("merges the runs as a machine does it", () => {
    for (const [shot, out] of [
      ["output", 0],
      ["out 1", 1],
      ["next", 4],
      ["out", 24],
    ] as const) {
      for (const picture of formsOf(at(shot))) {
        expectMerge(picture, PLACES, out, shot);
        const reads = 12 + (mergeByHand(sortByHand(PLACES).last)[out]?.reads ?? 0);
        expect(countIn(picture)).toBe(`${reads} pages read`);
      }
    }
    // Before the merge, the free place is not for the output yet.
    for (const picture of formsOf(at("fronts"))) {
      expect(bright(picture, "memory")).toEqual([1, 2, 3, 4, 5, 9]);
      expect(boxesIn(picture, "full")).toEqual([1, 2, 3]);
      expect(outputIn(picture)).toEqual([]);
    }
  });

  it("shows the empty page before the next one comes", () => {
    for (const picture of formsOf(at("out 4"))) {
      expect(bright(picture, "output")).toEqual([1, 2, 3, 4]);
      expect(bright(picture, "memory")).toEqual([5, 9]);
      expect(boxesIn(picture, "full")).toEqual([1, 2]);
      expect(countIn(picture)).toBe("15 pages read");
    }
  });

  it("needs two passes with 3 places", () => {
    const { last } = sortByHand(3);
    const [one, two] = last.map((run) => run.flat());
    const runs = passesOf(3)[0]?.map((run) => run.flat()) ?? [];
    const states: readonly (readonly [string, Pages, number])[] = [
      ["3 places", runs, 12],
      ["pair", runs, 14],
      ["pair 1", [one ?? [], ...runs.slice(2)], 18],
      ["pair 2 start", [one ?? [], ...runs.slice(2)], 20],
      ["pair 2", [one ?? [], two ?? []], 24],
      ["2 runs", [one ?? [], two ?? []], 24],
      ["last start", [one ?? [], two ?? []], 26],
      ["last", [NUMBERS], 36],
      ["3 times", [NUMBERS], 36],
    ];
    for (const [shot, lines, reads] of states) {
      for (const picture of formsOf(at(shot))) {
        expect(linesIn(picture), shot).toEqual(lines);
        expect(countIn(picture), shot).toBe(`${reads} pages read`);
        expect(textOf(picture, "places")).toBe("memory: 3 places");
        // Two runs and the output.
        expect(boxesIn(picture, "full").every((place) => place <= 2)).toBe(true);
        const places = outputIn(picture).map(([place]) => place);
        expect(places).toEqual(/^(3 places|2 runs)$/.test(shot) ? [] : [3]);
      }
    }
    const names = formsOf(at("2 runs")).map((picture) => wordsIn(picture, /run/));
    expect(names).toEqual([
      ["new run 1", "new run 2"],
      ["new run 1", "new run 2"],
    ]);
  });

  it("counts each page that comes, and no page two times", () => {
    let before = 0;
    for (let shot = shotOf("fill"); shot <= shotOf("writes"); shot += 0.05) {
      const reads = Number(textOf(model({ ...START, shot }).drawing, "count") ?? 0);
      expect(reads).toBeGreaterThanOrEqual(before);
      before = reads;
    }
    expect(before).toBe(24);
  });

  it("never lights more pages than the memory has places", () => {
    for (let shot = 0; shot <= shotOf("writes"); shot += 0.05) {
      const { light, done } = FILM.at(shot).look;
      const bright = light.filter((k, i) => k * (1 - (done[i] ?? 0)) > 0.02);
      expect(bright.length, `${shot}`).toBeLessThanOrEqual(PLACES * 2);
    }
  });
});

describe("the picture", () => {
  test.prop([params])("has each row one time, at the place of its number", (p) => {
    for (const picture of formsOf(p)) {
      const rows = rowsIn(picture).toSorted((a, b) => a.number - b.number);
      expect(rows.map(({ number }) => number)).toEqual(NUMBERS);
      const [first, second] = [rows[0]?.x ?? 0, rows[1]?.x ?? 0];
      for (const { number, x } of rows) {
        expectClose(x, first + (number - 1) * (second - first), 0.02);
        // The number is on the surface of its row.
        const out = strengthOf(picture, `row ${number} out`);
        const box = boxOf(picture, out > 0.5 ? `row ${number} out` : `row ${number}`);
        expectClose((box.left + box.right) / 2, x, 0.02);
        expect(box.right - box.left).toBeLessThan(second - first);
      }
    }
  });

  test.prop([params])("is in the window, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p) as [Picture, Picture];
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect([wide, tall].flatMap(doubleKeys)).toEqual([]);
  });

  it("has no text on another one at a stop", () => {
    for (const shot of FILM.names) {
      for (const picture of formsOf(at(shot))) {
        expect(textsOnTexts(picture), shot).toEqual([]);
      }
    }
  });

  test.prop([params])("has no text on another one while a row falls", (p) => {
    const [wide, tall] = formsOf(p) as [Picture, Picture];
    expect(textsOnTexts(wide)).toEqual([]);
    // On a phone, the names are above the lines, so a row that falls goes over a name.
    const isName = /run \d( |$)|output/;
    expect(
      textsOnTexts(tall).filter((pair) => !(pair.includes("number") && isName.test(pair))),
    ).toEqual([]);
  });

  test.prop([between(0, shotOf("try"))])(
    "has names that do not move when they come or go",
    (shot) => {
      const names = (at: number, form: "drawing" | "tall") =>
        shown(model({ ...START, shot: at })[form]).filter(({ key }) =>
          /^(page|run|new|output)/.test(key),
        );
      for (const form of ["drawing", "tall"] as const) {
        const ends = [Math.floor(shot), Math.ceil(shot)].map((end) => names(end, form));
        for (const { key, at: place } of names(shot, form)) {
          const there = ends.flatMap((end) => end.filter((name) => name.key === key));
          if (there.length === 1) {
            expect(place).toEqual(there[0]?.at);
          }
        }
      }
    },
  );

  it("has no row on a name that comes or goes when all rows move at once", () => {
    const passes = [
      ["3 places", /output|run 4/],
      ["try", /new run|run 3/],
    ] as const;
    for (const [to, names] of passes) {
      for (let k = 0; k <= 1; k += 0.02) {
        for (const picture of formsOf({ ...START, shot: shotOf(to) - 1 + k })) {
          expect(
            textsOnTexts(picture).filter((pair) => names.test(pair)),
            `${to}: ${k}`,
          ).toEqual([]);
        }
      }
    }
  });

  it.each(["drawing", "tall"] as const)(
    "has no part that comes or goes at once: %s",
    (form) => {
      const all = jumpsOf((shot) => model({ ...START, shot })[form], shotOf("try"));
      expect(all).toEqual([]);
    },
    60_000,
  );

  it("moves a row only down in the merge, and never past its line", () => {
    for (const place of ["drawing", "tall"] as const) {
      const yAt = (shot: number) => rowsIn(model({ ...START, shot })[place]);
      let before = yAt(shotOf("output"));
      for (let shot = shotOf("output"); shot <= shotOf("out"); shot += 0.02) {
        const now = yAt(shot);
        for (const [i, { y }] of now.entries()) {
          expect(y).toBeGreaterThanOrEqual((before[i]?.y ?? 0) - 1e-6);
        }
        before = now;
      }
    }
  });
});

describe("the words", () => {
  it("are true for the data", () => {
    const [table = [], runs = []] = [PAGES, sortByHand(PLACES).last];
    const apart = (pages: Pages): boolean =>
      pages.every((a, i) =>
        pages.every(
          (b, j) => i === j || Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a),
        ),
      );
    // "Now the pages do not overlap."
    expect(apart(table.slice(0, PLACES))).toBe(false);
    expect(runs.every(apart)).toBe(true);
    expect(captionsOf(scene, "runs")).toEqual([
      "So first fill the memory.",
      "Sort the rows that are there.",
      "Now the pages do not overlap.",
      "So they fit on one line: a run.",
      "The same for the other pages.",
      `${table.length} lines are now ${runs.length} sorted runs.`,
    ]);
    const states = mergeByHand(runs);
    const fronts = (out: number): readonly number[] =>
      states[out]?.memory.map((page) => page[0] ?? 0) ?? [];
    const list = ([a, b, c]: readonly number[]): string => `${a}, ${b} and ${c}`;
    expect(captionsOf(scene, "merge")).toEqual([
      "The free place is for the output.",
      `In front: ${list(fronts(0))}. So ${smallest(fronts(0))} goes.`,
      `Then ${list(states[4]?.out.slice(1) ?? [])}.`,
      "Page empty? Read the next one.",
      `In front: ${list(fronts(4))}. ${smallest(fronts(4))} is next.`,
      "And so on, up to row 24.",
      `${sortByHand(PLACES).reads} pages read, and not ${24 * 12}.`,
    ]);
    // The page of 3 and 4 is empty after row 4, and not before it.
    const reads = states.slice(0, 5).map((state) => state.reads);
    expect(reads).toEqual([3, 3, 3, 3, 4]);
    expect(captionsOf(scene, "smaller")).toEqual([
      `Only 3 places? Then ${sortByHand(3).first} runs.`,
      `A merge can take only ${3 - 1} runs now.`,
      `4 runs become ${sortByHand(3).last.length}.`,
      "And 2 runs become 1.",
      `3 places: ${sortByHand(3).reads} pages read, not ${sortByHand(PLACES).reads}.`,
      "1000 places can merge 999 runs.",
    ]);
    expect(NOTES.many).toBe(
      `999 runs with 1000 pages each: ${(999 * 1000).toLocaleString("en-US")} pages.`,
    );
    expect(NOTES.pass).toBe(`Each page is read 3 times: 3 times 12 is ${3 * 12}.`);
  });

  it("have the first caption of a shot at this shot", () => {
    const rests = restsOf(scene);
    const nameAt = (caption: string): string | undefined => FILM.names[rests.get(caption) ?? -1];
    expect(nameAt("Page empty? Read the next one.")).toBe("next");
    expect(nameAt("In front: 5, 9 and 6. 5 is next.")).toBe("next");
    expect(nameAt("Now the pages do not overlap.")).toBe("sort");
    expect(nameAt("12 lines are now 3 sorted runs.")).toBe("runs");
    expect(nameAt("The memory holds only 4 pages.")).toBe("memory");
  });

  it("shows the number of the pages in cream only at the end of a sort", () => {
    const cream = FILM.names.filter((shot) => {
      const tone = shown(model(at(shot)).drawing).find(({ key }) => /^(count|total)$/.test(key))
        ?.parts[0]?.tone;
      return typeof tone === "object" && tone.k > 0;
    });
    expect(cream).toEqual(["reads", "writes", "3 times", "many", "less jumps", "try"]);
  });

  it("say that a page is empty while its place in the memory is empty", () => {
    const starts = Array.from({ length: Math.floor(scene.duration / 0.05) }, (_, i) => i * 0.05);
    const t = starts.find((time) => scene.frame(time, {}).caption.startsWith("Page empty")) ?? 0;
    const { params: now } = scene.frame(t, {});
    expect("shot" in now ? now.shot : undefined).toBe(shotOf("out 4"));
  });

  it("answer each number of the person", () => {
    const last = (guess: number) => captionsOf(scene, "front", { guess }).at(-1);
    expect(captionsOf(scene, "front").at(-1)).toBe("Only 3 pages: one of each run.");
    for (let guess = 1; guess <= 12; guess++) {
      expect(last(guess)).toBe(
        guess === 3 ? "Yes, only 3: one of each run." : `Not ${guess}, but 3: one of each run.`,
      );
    }
  });
});

describe("the last step", () => {
  const t = scene.duration - 0.01;

  it("shows the last merge for each memory and each row", () => {
    for (const { places, out } of OWNS) {
      const name = `${places} places, row ${out}`;
      const { first, last, reads } = sortByHand(places);
      for (const picture of formsOf({ ...at("try"), places, out })) {
        expect(textOf(picture, "places")).toBe(`memory: ${places} places`);
        expect(countIn(picture), name).toBe(`${reads} pages read at the end`);
        expect(picture.surfaces.filter(({ key }) => key.startsWith("place"))).toHaveLength(12);
        if (last.length > 1) {
          expectMerge(picture, places, out, name);
        } else {
          expect(linesIn(picture)).toEqual([NUMBERS]);
          expect(boxesIn(picture, "full")).toHaveLength(12);
          expect(outputIn(picture)).toEqual([]);
          expect(strengthOf(picture, "band")).toBe(0);
          // Nothing changes with another row, so there is nothing to click.
          expect(picture.areas.filter(({ set }) => "out" in set)).toEqual([]);
        }
      }
      if (places !== OWN.places || out !== OWN.out) {
        const runs = `${first} ${first === 1 ? "run" : "runs"}`;
        const words = `${places} places: ${runs}, ${reads} pages read.`;
        expect(scene.frame(t, { places, out }).caption).toBe(words);
      }
    }
  });

  it("says where the next row is", () => {
    for (const { places, out } of OWNS) {
      const name = `${places} places, row ${out}`;
      const { last } = sortByHand(places);
      const note = textOf(model({ ...at("try"), places, out }).drawing, "note own");
      if (places === OWN.places && out === OWN.out) {
        expect(note).toBe("Click a place of the memory, or a row.");
      } else if (last.length === 1) {
        expect(note, name).toBe("All 12 pages fit in the memory, so there is no merge.");
      } else if (out === 24) {
        expect(note, name).toBe("All rows are out, in order.");
      } else {
        const at = mergeByHand(last)[out]?.memory.findIndex((page) => page[0] === out + 1) ?? -1;
        const names = places === 3 ? ["new run 1", "new run 2"] : ["run 1", "run 2", "run 3"];
        const start = places === 3 ? "4 runs became 2." : `Row ${out} is out.`;
        expect(note, name).toBe(`${start} Row ${out + 1} is at the front of ${names[at]}.`);
      }
    }
  });

  it("has a click area for each place and for each row, and only there", () => {
    const [wide, tall] = formsOf(at("try")) as [Picture, Picture];
    const sets = ({ areas }: Picture, key: string) =>
      areas.flatMap(({ set }) => (set[key] === undefined ? [] : [set[key]]));
    expect(sets(wide, "places")).toEqual(SIZES);
    expect(sets(tall, "places")).toEqual(SIZES);
    expect(sets(wide, "out")).toEqual(NUMBERS);
    // On a phone, one area has the two rows of an output page.
    expect(sets(tall, "out")).toEqual(NUMBERS.filter((number) => number % 2 === 0));
    for (const picture of [wide, tall]) {
      for (const { corners, set } of picture.areas) {
        const xs = corners.map(([x]) => x);
        const x = rowsIn(picture).find(({ number }) => number === set.out)?.x;
        if (x !== undefined) {
          expect(Math.min(...xs)).toBeLessThan(x);
          expect(Math.max(...xs)).toBeGreaterThan(x);
        }
      }
    }
    expect(model(at("many")).drawing.areas).toEqual([]);
  });
});
