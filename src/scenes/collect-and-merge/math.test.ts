import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Label, wordsOf } from "../../math/drawing";
import { between } from "../../test/arbitraries";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type CollectParams, model, OWN, shotOf, type Tone } from "./math";
import { FILM, NOTES, SOUGHT } from "./math/film";
import { DELETED } from "./math/look";
import {
  AT_ONCE,
  LOADS,
  NUMBERS,
  OLD,
  PAGES,
  runsAfter,
  runsWith,
  searchFor,
  writtenBy,
} from "./math/rows";
import { scene } from "./scene";

const START: CollectParams = { shot: 0, guess: 0, ...OWN };
const at = (shot: string): CollectParams => ({ ...START, shot: shotOf(shot) });
type Picture = Drawing<Tone>;
const formsOf = (p: CollectParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => (strength ?? 1) > 0.02);

const MERGES = [0, 1, 2, 3, 4];
const OWNS = MERGES.flatMap((merged) => NUMBERS.map((find) => ({ merged, find })));
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<CollectParams> = fc.oneof(
  film,
  fc.constantFrom(...OWNS).map((own) => ({ ...at("try"), ...own })),
);

/** The memory of the scene has room for so many rows. */
const ROOM = 4;
/**
 * A small store that does the work: rows go into a memory, a full memory goes to the disk as one run,
 * and a search opens one run after the other. A second way, without the lists of the scene.
 */
class Store {
  memory: number[] = [];
  runs: number[][] = [[...OLD]];
  jumps = 0;
  written = 0;
  add(row: number): void {
    this.memory.push(row);
    if (this.memory.length === ROOM) {
      const run = this.memory.toSorted((a, b) => a - b);
      this.runs.unshift(run);
      this.jumps += 1;
      this.written += run.length;
      this.memory = [];
    }
  }
  /** Takes the smallest front again and again, from so many of the oldest runs before the old one. */
  merge(count: number): void {
    const from = this.runs.splice(this.runs.length - count - 1);
    const out: number[] = [];
    while (from.some((run) => run.length > 0)) {
      const best = Math.min(...from.map((run) => run[0] ?? Number.POSITIVE_INFINITY));
      out.push(best);
      from.find((run) => run[0] === best)?.shift();
    }
    this.written += out.length;
    this.runs.push(out);
  }
  /** How many runs a search opens, and the place of the run with the row. */
  find(row: number): readonly [looks: number, place: number | null] {
    let looks = 0;
    for (const [place, run] of this.runs.entries()) {
      looks += 1;
      if (run.includes(row)) {
        return [looks, place];
      }
    }
    return [looks, null];
  }
}
const storeAfter = (loads: number, merged = 0): Store => {
  const store = new Store();
  for (const row of LOADS.slice(0, loads).flat()) {
    store.add(row);
  }
  if (merged > 0) {
    store.merge(merged);
  }
  return store;
};

describe("the rows", () => {
  it("have each number one time, but 10 has no row", () => {
    const all = [...OLD, ...LOADS.flat()];
    expect(all.toSorted((a, b) => a - b)).toEqual(NUMBERS.filter((number) => number !== 10));
    expect(LOADS.every((load) => load.length === ROOM)).toBe(true);
    // The rows come in no order. The memory puts them in order.
    for (const load of LOADS) {
      expect(load).not.toEqual(load.toSorted((a, b) => a - b));
    }
  });

  it("go one by one to four pages, and each row to another page than the one before", () => {
    const rows = LOADS.flat();
    const pages = rows.map((row) => Math.ceil(row / 6));
    // The memory has one page. So it reads a page when the next row is on another one.
    const reads = pages.filter((page, i) => page !== pages[i - 1]);
    expect(reads).toHaveLength(rows.length);
    for (const [i, page] of pages.entries()) {
      expect(PAGES[page - 1]).toContain(rows[i]);
    }
    const last = PAGES.map((page) => page.at(-1));
    expect(NOTES.pages).toBe(
      `4 pages: 1 to ${last[0]}, 7 to ${last[1]}, 13 to ${last[2]} and 19 to ${last[3]}.`,
    );
  });
});

describe("the runs", () => {
  it("are the ones of a store that works row by row", () => {
    for (let loads = 0; loads <= LOADS.length; loads++) {
      expect(runsAfter(loads).map(({ rows }) => rows)).toEqual(storeAfter(loads).runs);
    }
    for (const merged of MERGES) {
      const store = storeAfter(LOADS.length, merged);
      expect(
        runsWith(merged).map(({ rows }) => rows),
        `${merged}`,
      ).toEqual(store.runs);
      expect(LOADS.flat().length + writtenBy(merged)).toBe(store.written);
    }
  });

  test.prop([fc.constantFrom(...MERGES), fc.integer({ min: -3, max: 30 })])(
    "are searched from the newest one until the row is there",
    (merged, row) => {
      const runs = runsWith(merged);
      const [looks, place] = storeAfter(LOADS.length, merged).find(row);
      const search = searchFor(runs, row);
      expect(search.looks).toEqual(runs.slice(0, looks).map(({ id }) => id));
      expect(search.found).toBe(place === null ? null : runs[place]?.id);
    },
  );

  it("cost fewer looks and more writes, the more runs are merged", () => {
    const costs = MERGES.map((merged) => {
      const { own } = model({ ...at("try"), merged, find: SOUGHT.far });
      const store = storeAfter(LOADS.length, merged);
      expect([own.looks, own.written]).toEqual([store.find(SOUGHT.far)[0], store.written]);
      return [own.looks, own.written];
    });
    expect(costs).toEqual([
      [5, 16],
      [4, 27],
      [3, 31],
      [2, 35],
      [1, 39],
    ]);
  });

  it("cost the most writes if each load is merged at once", () => {
    const rows = [...OLD];
    const written = LOADS.map((load) => {
      rows.push(...load);
      return rows.length;
    });
    expect(AT_ONCE).toEqual(written);
  });
});

/** The rows that a person sees, with the middle of each one. */
const rowsIn = (picture: Picture) =>
  shown(picture)
    .filter(({ key }) => key.startsWith("number"))
    .map(({ key, at: [x, y] }) => ({ number: Number(key.split(" ")[1]), x, y }));
/** The rows of each line, from the top line to the bottom line. */
const linesIn = (picture: Picture): readonly (readonly number[])[] => {
  const rows = rowsIn(picture);
  const ys = [...new Set(rows.map(({ y }) => y.toFixed(3)))].sort((a, b) => Number(a) - Number(b));
  return ys.map((y) => rows.filter((row) => row.y.toFixed(3) === y).map(({ number }) => number));
};
const inOrder = (rows: readonly number[]): readonly number[] => rows.toSorted((a, b) => a - b);
const surfacesIn = (picture: Picture, key: RegExp, least = 0.02) =>
  picture.surfaces.filter((one) => key.test(one.key) && (one.strength ?? 1) > least);
const numbersOf = (surfaces: readonly { readonly key: string }[]): readonly number[] =>
  inOrder(surfaces.map(({ key }) => Number(key.match(/\d+( out| found)?$/)?.[0].split(" ")[0])));
const brightIn = (picture: Picture): readonly number[] =>
  numbersOf(picture.surfaces.filter(({ key, light }) => /^row \d+$/.test(key) && light === 1));
const countIn = (picture: Picture): string | undefined => {
  const large = shown(picture).find(({ key }) => key.endsWith(" count"));
  const words = shown(picture).find(({ key }) => key.endsWith(" unit"));
  return large && words && `${wordsOf(large)} ${wordsOf(words)}`;
};
const namesIn = (picture: Picture): readonly string[] =>
  shown(picture)
    .filter(({ key }) => key.startsWith("name"))
    .toSorted((a, b) => a.at[1] - b.at[1])
    .map(wordsOf);

describe("the film", () => {
  it("puts the first rows into their pages, one jump for each one", () => {
    const first = LOADS[0] ?? [];
    for (const [i, row] of first.entries()) {
      for (const picture of formsOf(at(`fall ${i + 1}`))) {
        const rows = [...OLD, ...first.slice(0, i + 1)];
        expect(inOrder(linesIn(picture).at(-1) ?? [])).toEqual(inOrder(rows));
        expect(countIn(picture)).toBe(
          i === 0 ? "1 jump for 1 new row" : `${i + 1} jumps for ${i + 1} new rows`,
        );
        // The page that the disk has just read is bright, and so are the rows that wait.
        const read = rows.filter((one) => Math.ceil(one / 6) === Math.ceil(row / 6));
        expect(brightIn(picture)).toEqual(inOrder([...read, ...first.slice(i + 1)]));
        // Each page has a ground, from its first number to its last one.
        const grounds = surfacesIn(picture, /^page ground/).map(({ key }) => boxOf(picture, key));
        const on = grounds.map(({ left, right, top, bottom }) =>
          inOrder(
            rowsIn(picture)
              .filter(({ x, y }) => x > left && x < right && y > top && y < bottom)
              .map(({ number }) => number),
          ),
        );
        expect(on).toEqual(PAGES.map((page) => page.filter((one) => rows.includes(one))));
      }
    }
  });

  it("collects each load in memory and writes it as one run", () => {
    for (let load = 1; load <= LOADS.length; load++) {
      const [before, after] = [storeAfter(load - 1), storeAfter(load)];
      const rows = LOADS[load - 1] ?? [];
      for (const picture of formsOf(at(`load ${load}`))) {
        expect(linesIn(picture)).toEqual([inOrder(rows), ...before.runs]);
        expect(brightIn(picture)).toEqual(inOrder(rows));
      }
      for (const picture of formsOf(at(`run ${load}`))) {
        expect(linesIn(picture)).toEqual(after.runs);
        const jumps = `${after.jumps} ${after.jumps === 1 ? "jump" : "jumps"}`;
        expect(countIn(picture)).toBe(`${jumps} for ${after.written} new rows`);
      }
    }
  });

  it("lets the rows of a load come in the order of the load", () => {
    const [first = []] = LOADS;
    const seen: number[] = [];
    for (let shot = shotOf("load 1") - 1; shot <= shotOf("load 1"); shot += 0.01) {
      for (const { number } of rowsIn(model({ ...START, shot }).drawing)) {
        if (!OLD.includes(number) && !seen.includes(number)) {
          seen.push(number);
        }
      }
    }
    expect(seen).toEqual(first);
  });

  it("searches from the top line down to the line of the row", () => {
    const store = storeAfter(LOADS.length);
    const searches = [
      ["look 1", SOUGHT.near, 1],
      ["look 2", SOUGHT.near, store.find(SOUGHT.near)[0]],
      ["looks", SOUGHT.far, store.find(SOUGHT.far)[0]],
    ] as const;
    for (const [shot, row, looks] of searches) {
      for (const picture of formsOf(at(shot))) {
        expect(countIn(picture)).toBe(`${looks} ${looks === 1 ? "run" : "runs"} looked at`);
        const band = boxOf(picture, "band");
        const ys = rowsIn(picture).map(({ y }) => y);
        const lines = [...new Set(ys)].sort((a, b) => a - b);
        expect(lines.filter((y) => y < band.bottom)).toHaveLength(looks);
        const found = rowsIn(picture).find(({ number }) => number === row);
        expect(band.left).toBeLessThan(found?.x ?? 0);
        expect(band.right).toBeGreaterThan(found?.x ?? 0);
        const isThere = store.runs[looks - 1]?.includes(row);
        expect(numbersOf(surfacesIn(picture, /found$/))).toEqual(isThere ? [row] : []);
      }
    }
  });

  it("merges the smallest front of all runs, row by row", () => {
    const store = storeAfter(LOADS.length);
    const all = inOrder(store.runs.flat());
    const [from, to] = [shotOf("merge"), shotOf("merged")];
    // The time of the motion is not even, so look for the moment when so many rows are out.
    const seen = new Set<number>();
    for (let shot = from; shot <= to; shot += 0.004) {
      const picture = model({ ...START, shot }).drawing;
      const count = Number(countIn(picture)?.split(" ")[0]);
      const out = numbersOf(
        surfacesIn(picture, / out$/, 0.98).filter(({ key }) => /^row/.test(key)),
      );
      expect(out).toEqual(all.slice(0, out.length));
      expect(Math.abs(count - out.length)).toBeLessThanOrEqual(1);
      const left = store.runs.map((run) => run.filter((row) => !out.includes(row)));
      const fronts = left.flatMap((run) => run.slice(0, 1));
      for (const row of brightIn(picture)) {
        expect([...out, ...fronts, ...left.flatMap((run) => run.slice(1, 2))]).toContain(row);
      }
      seen.add(out.length);
    }
    expect([...seen]).toEqual([0, ...all.map((_, i) => i + 1)]);
    for (const picture of formsOf(at("merged"))) {
      expect(linesIn(picture)).toEqual([all]);
      expect(countIn(picture)).toBe(`${all.length} rows written by the merge`);
    }
  });

  it("has the band on the row that came out last, and each front is bright", () => {
    const { runs } = storeAfter(LOADS.length);
    const all = inOrder(runs.flat());
    for (let n = 1; n < all.length; n++) {
      // The moment when so many rows are out and no row is on its way.
      let [from, to] = [shotOf("merge"), shotOf("merged")];
      for (let i = 0; i < 40; i++) {
        const middle = (from + to) / 2;
        [from, to] = FILM.at(middle).out < n ? [middle, to] : [from, middle];
      }
      const out = all.slice(0, n);
      const left = runs.map((run) => run.filter((row) => !out.includes(row)));
      for (const picture of formsOf({ ...START, shot: to })) {
        expect(countIn(picture)).toBe(`${n} ${n === 1 ? "row" : "rows"} written by the merge`);
        expect(linesIn(picture)).toEqual([...left.filter((run) => run.length > 0), out]);
        const fronts = left.flatMap((run) => run.slice(0, 1));
        expect(brightIn(picture).filter((row) => !out.includes(row))).toEqual(inOrder(fronts));
        const { left: start, right: end } = boxOf(picture, "band");
        const last = rowsIn(picture).find(({ number }) => number === out.at(-1));
        expect((start + end) / 2).toBeCloseTo(last?.x ?? 0, 0);
        // Each row has left an empty place in the line of its run.
        const homes = surfacesIn(picture, /^home/);
        expect(numbersOf(homes)).toEqual(out);
        for (const { key } of homes) {
          const { top, bottom } = boxOf(picture, key);
          const run = runs.findIndex((rows) => rows.includes(Number(key.split(" ")[1])));
          const pile = formsOf(at("pile")).map((one) => rowsIn(one));
          const lines = pile.map((rows) =>
            [...new Set(rows.map(({ y }) => y))].sort((a, b) => a - b),
          );
          expect(lines.some((ys) => (ys[run] ?? 0) > top && (ys[run] ?? 0) < bottom)).toBe(true);
        }
      }
    }
  });

  it("shows one cell for each row that was written", () => {
    const merged = storeAfter(LOADS.length, LOADS.length);
    for (const picture of formsOf(at("again"))) {
      const cells = surfacesIn(picture, /^first/);
      const news = surfacesIn(picture, /^row \d+ out$/);
      expect(cells.length + news.length).toBe(merged.written);
      expect(countIn(picture)).toBe(`${merged.written} rows written`);
      expect(namesIn(picture)).toEqual([
        "memory",
        "run 4",
        "run 3",
        "run 2",
        "run 1",
        "merged run",
      ]);
    }
    const written = [1, 2, 3, 4].map((loads) => storeAfter(loads).runs.flat().length);
    for (const picture of formsOf(at("once"))) {
      const cells = surfacesIn(picture, /^again/);
      const ys = [...new Set(cells.map(({ outline }) => outline[0]?.[1]))];
      const lines = ys.map((y) => cells.filter(({ outline }) => outline[0]?.[1] === y).length);
      expect([...lines, surfacesIn(picture, /^row \d+ out$/).length]).toEqual(written);
      expect(countIn(picture)).toBe(`${written.reduce((a, b) => a + b, 0)} rows written`);
      expect(namesIn(picture)).toEqual(["memory", "merge 1", "merge 2", "merge 3", "merge 4"]);
    }
  });

  it("shows the most looks and all writes of three ways to merge", () => {
    const most = (store: Store): number => Math.max(...NUMBERS.map((row) => store.find(row)[0]));
    const [no, one] = [storeAfter(LOADS.length), storeAfter(LOADS.length, LOADS.length)];
    const each = [1, 2, 3, 4].map((loads) => storeAfter(loads).runs.flat().length);
    const ways = [
      ["no merge", most(no), no.written],
      ["one merge", `${most(no)}, then ${most(one)}`, one.written],
      ["merge each time", 1, each.reduce((a, b) => a + b, 0)],
    ];
    for (const picture of formsOf(at("choose"))) {
      const texts = shown(picture).filter(({ key }) => key.startsWith("ways"));
      const [head, ...lines] = [
        "ways (looks|written)",
        ...ways.map(([name]) => `ways ${name}`),
      ].map((key) => texts.filter((text) => new RegExp(`^${key}`).test(text.key)));
      expect(head?.map(wordsOf)).toEqual(["looks at most", "rows written"]);
      expect(lines.map((line) => line.map(wordsOf))).toEqual(
        ways.map((way) => way.map((value) => `${value}`)),
      );
      // Each number is below the head of its column, and beside the name of its line.
      for (const [name, ...numbers] of lines) {
        for (const [column, number] of numbers.entries()) {
          expect(Math.abs(number.at[0] - (head?.[column]?.at[0] ?? 0))).toBeLessThan(1);
          expect(Math.abs(number.at[1] - (name?.at[1] ?? 0))).toBeLessThan(1);
        }
      }
      expect(rowsIn(picture)).toEqual([]);
    }
  });

  it("writes a marker for a deleted row, and a merge drops both", () => {
    const old = NUMBERS.filter((number) => number !== 10);
    const kept = old.filter((number) => number !== DELETED);
    const marker = (picture: Picture): number | undefined =>
      shown(picture).find(({ key }) => key === "marker number")?.at[1];
    for (const shot of ["marker", "hides", "down", "meets"]) {
      for (const picture of formsOf(at(shot))) {
        // The run on the disk does not change, and the marker is above it: it is newer.
        expect(linesIn(picture), shot).toEqual([old]);
        expect(strengthOf(picture, `row ${DELETED}`)).toBe(1);
        expect(marker(picture)).toBeLessThan(rowsIn(picture)[0]?.y ?? 0);
      }
    }
    // First it is in memory, on the line of a new load. Then it is on the line of the newest run.
    for (const [shot, same] of [
      ["hides", "load 1"],
      ["down", "run 1"],
      ["meets", "run 1"],
    ] as const) {
      const others = formsOf(at(same));
      for (const [i, picture] of formsOf(at(shot)).entries()) {
        const row = rowsIn(others[i] as Picture).find(({ number }) => number === DELETED);
        expect(marker(picture)).toBeCloseTo(row?.y ?? 0, 6);
      }
    }
    for (const picture of formsOf(at("hides"))) {
      const { top, bottom } = boxOf(picture, "band");
      expect(top).toBeLessThan(marker(picture) ?? 0);
      expect(bottom).toBeGreaterThan(marker(picture) ?? 0);
      expect(bottom).toBeLessThan(rowsIn(picture)[0]?.y ?? 0);
    }
    for (const picture of formsOf(at("drops"))) {
      expect(marker(picture)).toBeUndefined();
      expect(linesIn(picture)).toEqual([kept]);
      expect(countIn(picture)).toBe(`${kept.length} rows written by the merge`);
      expect(numbersOf(surfacesIn(picture, /^row \d+ out$/))).toEqual(kept);
    }
  });

  it("has a marker until the merge is at its number, and not longer", () => {
    for (let shot = shotOf("meets"); shot <= shotOf("drops"); shot += 0.02) {
      const picture = model({ ...START, shot }).drawing;
      const out = numbersOf(surfacesIn(picture, /^row \d+ out$/, 0.98));
      const isThere = surfacesIn(picture, /^marker$/).length > 0;
      if (out.length > 0) {
        const passed = (out.at(-1) ?? 0) > DELETED;
        expect(isThere && passed, `${shot}`).toBe(false);
        expect(!isThere && (out.at(-1) ?? 0) < DELETED - 1, `${shot}`).toBe(false);
      }
    }
  });

  it("never shows a number that is false", () => {
    const counts = new Set<string>();
    for (let shot = 0; shot <= shotOf("try"); shot += 0.02) {
      const count = countIn(model({ ...START, shot }).drawing);
      if (count !== undefined && !count.endsWith("by the merge") && !count.includes("new row")) {
        counts.add(count);
      }
    }
    expect([...counts]).toEqual([
      ...[1, 2].map((n) => `${n} ${n === 1 ? "run" : "runs"} looked at`),
      ...[3, 4, 5].map((n) => `${n} runs looked at`),
      "39 rows written",
      "68 rows written",
      "5 looks for row 13. Written: 16 rows.",
    ]);
  });

  it("lets the number of a merge only grow", () => {
    for (const [from, to] of [
      ["looks", "again"],
      ["down", "try"],
    ] as const) {
      const seen: number[] = [];
      for (let shot = shotOf(from); shot <= shotOf(to); shot += 0.02) {
        const count = countIn(model({ ...START, shot }).drawing);
        if (count?.endsWith("by the merge")) {
          seen.push(Number(count.split(" ")[0]));
        }
      }
      expect(seen).toEqual(inOrder(seen));
      expect(seen[0]).toBe(0);
    }
  });

  it("moves the band only when it was there before, and stays there", () => {
    let last: { readonly x: number; readonly bottom: number; readonly shows: number } | null = null;
    for (let shot = 0; shot <= shotOf("try"); shot += 0.01) {
      const picture = model({ ...START, shot }).drawing;
      const shows = strengthOf(picture, "band");
      const { left, bottom } = shows > 0.02 ? boxOf(picture, "band") : { left: 0, bottom: 0 };
      const now = shows > 0.02 ? { x: left, bottom, shows } : null;
      // A band that comes or goes stands still.
      if (last !== null && now !== null && now.shows < 0.98 && last.shows < 0.98) {
        const merging = countIn(picture)?.endsWith("by the merge");
        if (!merging) {
          expect(now.x, `${shot}`).toBeCloseTo(last.x, 6);
          expect(now.bottom, `${shot}`).toBeCloseTo(last.bottom, 6);
        }
      }
      last = now;
    }
  });
});

describe("the picture", () => {
  test.prop([params])("has each row at the place of its number, and on its surface", (p) => {
    for (const picture of formsOf(p)) {
      const rows = rowsIn(picture).toSorted((a, b) => a.number - b.number);
      const [first, last] = [rows[0], rows.at(-1)];
      const step =
        ((last?.x ?? 0) - (first?.x ?? 0)) / ((last?.number ?? 1) - (first?.number ?? 0));
      expect(new Set(rows.map(({ number }) => number)).size).toBe(rows.length);
      for (const { number, x, y } of rows) {
        const place = (first?.x ?? 0) + (number - (first?.number ?? 0)) * step;
        expect(Math.abs(x - place)).toBeLessThan(0.05 * step);
        // The number is on the surface of its row, or on the one that lies over it.
        const over = [`row ${number} found`, `row ${number} out`].find(
          (key) => strengthOf(picture, key) > 0.5,
        );
        const { left, right, top, bottom } = boxOf(picture, over ?? `row ${number}`);
        expect(Math.abs((left + right) / 2 - x)).toBeLessThan(0.2);
        expect(y).toBeGreaterThan(top);
        expect(y).toBeLessThan(bottom);
        expect(right - left).toBeLessThan(step);
      }
    }
  });

  it("has a bar from the first row to the last row of each run", () => {
    const shots = FILM.names.filter((name) => !/^(again|once)$/.test(name));
    for (const shot of shots) {
      for (const picture of formsOf(at(shot))) {
        const rows = rowsIn(picture);
        for (const { key } of surfacesIn(picture, /^bar/)) {
          const { left, right, top, bottom } = boxOf(picture, key);
          const own = rows
            .filter(({ x, y }) => y > top && y < bottom && x > left - 0.2 && x < right + 0.2)
            .map(({ x }) => x);
          expect(Math.min(...own), `${shot}: ${key}`).toBeCloseTo(left, 0);
          expect(Math.max(...own), `${shot}: ${key}`).toBeCloseTo(right, 0);
        }
      }
    }
  });

  it("joins the rows of a run only when they are at the line of the run", () => {
    for (let shot = shotOf("load 1"); shot < shotOf("pile"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const { key } of surfacesIn(picture, /^bar run/)) {
          const { top, bottom } = boxOf(picture, key);
          const rows = LOADS[Number(key.split(" ")[2]) - 1] ?? [];
          const near = rowsIn(picture).filter(({ y }) => y > top && y < bottom);
          expect(inOrder(near.map(({ number }) => number)), `${shot}`).toEqual(inOrder(rows));
        }
      }
    }
  });

  it("counts the four rows of a run at the moment of its jump", () => {
    const seen = new Set<string | undefined>();
    for (let shot = shotOf("run 1"); shot <= shotOf("pile"); shot += 0.02) {
      seen.add(countIn(model({ ...START, shot }).drawing));
    }
    expect([...seen]).toEqual([
      "1 jump for 4 new rows",
      "2 jumps for 8 new rows",
      "3 jumps for 12 new rows",
      "4 jumps for 16 new rows",
    ]);
  });

  test.prop([params])("is in the window, and has no key two times", (p) => {
    const [wide, tall] = formsOf(p) as [Picture, Picture];
    expect(outsideOf(wide, 800 / 9)).toEqual([]);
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

  it("has no row on the table with the ways to merge, also when it comes or goes", () => {
    for (let shot = shotOf("once"); shot <= shotOf("marker"); shot += 0.01) {
      for (const picture of formsOf({ ...START, shot })) {
        expect(textsOnTexts(picture), `${shot}`).toEqual([]);
      }
    }
  });

  test.prop([params])("has no text on another one while a row falls", (p) => {
    const [wide, tall] = formsOf(p) as [Picture, Picture];
    expect(textsOnTexts(wide)).toEqual([]);
    // On a phone, the names are above the lines, so a row that falls goes over a name.
    expect(
      textsOnTexts(tall).filter((pair) => !(pair.includes("number") && pair.includes("name"))),
    ).toEqual([]);
  });

  it.each(["drawing", "tall"] as const)(
    "has no part that comes or goes at once: %s",
    (form) => {
      const all = jumpsOf((shot) => model({ ...START, shot })[form], shotOf("try"));
      expect(all).toEqual([]);
    },
    60_000,
  );

  it("shows cream only for a row that a search has found", () => {
    const found = FILM.names.filter((shot) =>
      model(at(shot)).drawing.surfaces.some(({ tone }) => tone === "answer"),
    );
    expect(found).toEqual(["look 2", "looks", "one", "try"]);
  });
});

describe("the words", () => {
  it("are true for the data", () => {
    const [first = []] = LOADS;
    const [store, merged] = [storeAfter(4), storeAfter(4, 4)];
    const [a, b, c, d] = first;
    expect(captionsOf(scene, "jumps")).toEqual([
      "An index on the disk, in order.",
      "New rows come in any order.",
      `Row ${a} needs its page: one jump.`,
      `${b}, ${c} and ${d}: three more jumps.`,
      `${first.length} new rows: ${new Set(first.map((row) => Math.ceil(row / 6))).size} jumps.`,
    ]);
    expect(NOTES.order).toBe(`First ${a}, then ${b}, then ${c}, then ${d}.`);
    expect(captionsOf(scene, "collect")).toEqual([
      "Start again: collect them first.",
      "In memory, order costs no jump.",
      "Full? Write them in one piece.",
      `${first.length} new rows: only ${storeAfter(1).jumps} jump.`,
      "The next rows make new runs.",
      `${store.written} new rows: ${store.jumps} jumps, not ${store.written}.`,
    ]);
    expect(store.find(SOUGHT.near)).toEqual([2, 1]);
    expect(store.find(SOUGHT.far)).toEqual([5, 4]);
    expect(captionsOf(scene, "search")).toEqual([
      `But where is row ${SOUGHT.near} now?`,
      "The newest run does not have it.",
      "The next one has it. Stop here.",
      `Find row ${SOUGHT.far}. How many runs?`,
      "All 5: it is in the oldest one.",
    ]);
    const again = merged.written - store.written;
    const once = [1, 2, 3, 4].map((loads) => storeAfter(loads).runs.flat().length);
    expect(captionsOf(scene, "merge")).toEqual([
      "So from time to time, merge them.",
      "Now one look is enough.",
      `But ${again} rows are written again.`,
      "Merge each time?",
      `Merge each time? ${once.reduce((x, y) => x + y, 0)} rows written.`,
      "Few looks or few writes: choose.",
    ]);
    expect(NOTES.sum).toBe(`${store.written} rows for the 4 runs, and ${again} for the merge.`);
    const [one = 0, ...others] = once;
    expect(NOTES.once).toBe(
      `First ${OLD.length} old and ${first.length} new rows: ${one}. Then ${others[0]}, ${others[1]} and ${others[2]}.`,
    );
    expect([OLD.length + first.length, others.length]).toEqual([one, 3]);
    expect(merged.find(10)).toEqual([1, null]);
    expect(NOTES.gap).toBe("No row has the number 10, so there is a gap.");
    expect(NOTES.room).toBe(`The memory has room for ${ROOM} rows here.`);
    expect(captionsOf(scene, "delete")).toEqual([
      `Delete ${DELETED}? Write a marker.`,
      `It is newer, so it hides row ${DELETED}.`,
      "The next run takes it to disk.",
      "A later merge drops both.",
    ]);
  });

  it("have the first caption of a shot at this shot", () => {
    const rests = restsOf(scene);
    const nameAt = (caption: string): string | undefined => FILM.names[rests.get(caption) ?? -1];
    expect(nameAt("In memory, order costs no jump.")).toBe("load 1");
    expect(nameAt("16 new rows: 4 jumps, not 16.")).toBe("pile");
    expect(nameAt("The newest run does not have it.")).toBe("look 1");
    expect(nameAt("The next one has it. Stop here.")).toBe("look 2");
    expect(nameAt("Now one look is enough.")).toBe("one");
    expect(nameAt("Merge each time? 68 rows written.")).toBe("once");
    expect(nameAt("A later merge drops both.")).toBe("drops");
  });

  it("answer each number of the person", () => {
    for (let guess = 1; guess <= 5; guess++) {
      expect(captionsOf(scene, "search", { guess }).at(-1)).toBe(
        guess === 5 ? "Yes, all 5: it is in the oldest." : `Not ${guess}, but all 5: it is old.`,
      );
    }
  });
});

describe("the last step", () => {
  const t = scene.duration - 0.01;

  it("shows the runs and the search for each merge and each number", () => {
    for (const { merged, find } of OWNS) {
      const name = `${merged} merged, row ${find}`;
      const store = storeAfter(LOADS.length, merged);
      const [looks, place] = store.find(find);
      const counted = `${looks} ${looks === 1 ? "look" : "looks"}`;
      for (const picture of formsOf({ ...at("try"), merged, find })) {
        expect(linesIn(picture).map(inOrder), name).toEqual(store.runs);
        expect(countIn(picture), name).toBe(
          `${counted} for row ${find}. Written: ${merged === 0 ? 16 : `16 + ${store.written - 16}`} rows.`,
        );
        expect(numbersOf(surfacesIn(picture, /found$/)), name).toEqual(
          place === null ? [] : [find],
        );
        const { bottom } = boxOf(picture, "band");
        const ys = [...new Set(rowsIn(picture).map(({ y }) => y.toFixed(3)))].map(Number);
        expect(
          ys.filter((y) => y < bottom),
          name,
        ).toHaveLength(looks);
        // The names of the runs that are there are bright. A run that is merged now has a quiet name.
        const bright = shown(picture).filter(
          ({ key, parts: [{ tone } = {}] }) =>
            key.startsWith("name") &&
            (tone === "text" || (typeof tone === "object" && tone.to === "text")),
        );
        const names = [4, 3, 2, 1].filter((run) => run > merged).map((run) => `run ${run}`);
        const oldest = merged === 0 ? "old run" : "merged run";
        expect(bright.map(wordsOf).toSorted(), name).toEqual(
          ["memory", ...names, oldest].toSorted(),
        );
        // The rows that a merge has written have the other color.
        expect(numbersOf(surfacesIn(picture, /^row \d+ out$/)), name).toEqual(
          merged === 0 ? [] : store.runs.at(-1),
        );
      }
      if (merged !== OWN.merged || find !== OWN.find) {
        const words = `${counted}, ${store.written} rows written.`;
        expect(scene.frame(t, { merged, find }).caption).toBe(words);
      }
    }
  });

  it("says where the row is", () => {
    for (const { merged, find } of OWNS) {
      const note = textOf(model({ ...at("try"), merged, find }).drawing, "note own");
      const store = storeAfter(LOADS.length, merged);
      const [, place] = store.find(find);
      if (merged === OWN.merged && find === OWN.find) {
        expect(note).toBe("Click a number, or the name of a run to merge it.");
      } else if (place === null && merged === 4) {
        expect(note).toBe(`The one run does not have row ${find}.`);
      } else if (place === null) {
        expect(note).toBe(`No run has row ${find}, so the search looks at all.`);
      } else {
        const last = merged === 0 ? "the old run" : "the merged run";
        const run = place === store.runs.length - 1 ? last : `run ${4 - place}`;
        expect(note).toBe(`Row ${find} is in ${run}. The search stops there.`);
      }
    }
  });

  it("has a click area for each number and for each run, and only there", () => {
    const [wide, tall] = formsOf(at("try")) as [Picture, Picture];
    const sets = ({ areas }: Picture, key: string) =>
      areas.flatMap(({ set }) => (set[key] === undefined ? [] : [set[key]]));
    expect(sets(wide, "find")).toEqual(NUMBERS);
    // On a phone, one area has two numbers.
    const even = NUMBERS.filter((number) => number % 2 === 0);
    expect(sets(tall, "find")).toEqual(even);
    // A line below a name says that a person can click it.
    for (const { lines } of [wide, tall]) {
      expect(lines.filter(({ strength }) => (strength ?? 1) > 0)).toHaveLength(LOADS.length);
    }
    expect(model(at("pile")).drawing.lines).toEqual([]);
    for (const picture of [wide, tall]) {
      expect(sets(picture, "merged").toSorted()).toEqual(MERGES.slice(1));
      for (const { corners, set } of picture.areas) {
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        const row = rowsIn(picture).find(({ number }) => number === set.find);
        const line = shown(picture).find(({ key }) => key === `name run ${set.merged}`);
        const [x, y] = row === undefined ? (line?.at ?? []) : [row.x, row.y];
        if (x !== undefined && y !== undefined) {
          expect(Math.min(...xs)).toBeLessThan(x);
          expect(Math.max(...xs)).toBeGreaterThan(x);
          expect(Math.min(...ys)).toBeLessThan(y);
          expect(Math.max(...ys)).toBeGreaterThan(y);
        }
      }
    }

    // A click on a name does not take the place of a click on a row.
    for (const picture of [wide, tall]) {
      const cells = surfacesIn(picture, /^row \d+( out| found)?$/).map(({ key }) =>
        boxOf(picture, key),
      );
      for (const { corners, set } of picture.areas) {
        if (set.merged !== undefined) {
          const [right, bottom] = [
            Math.max(...corners.map(([x]) => x)),
            Math.max(...corners.map(([, y]) => y)),
          ];
          const top = Math.min(...corners.map(([, y]) => y));
          const covered = cells.filter(
            (cell) => cell.left < right && cell.top < bottom - 1e-6 && cell.bottom > top + 1e-6,
          );
          expect(covered).toEqual([]);
        }
      }
    }
    expect(model(at("drops")).drawing.areas).toEqual([]);
  });

  it("says what a click does, and which choices are there now", () => {
    for (const own of [
      { merged: 0, find: 13 },
      { merged: 2, find: 5 },
      { merged: 4, find: 24 },
    ]) {
      const [wide, tall] = formsOf({ ...at("try"), ...own }) as [Picture, Picture];
      for (const picture of [wide, tall]) {
        for (const { label, set } of picture.areas) {
          expect(label).toBe(
            set.merged === undefined
              ? `Find row ${set.find}`
              : `Merge run ${set.merged} with all older runs`,
          );
        }
      }
      const pressed = wide.areas.filter((area) => area.pressed).map(({ set }) => set);
      expect(pressed).toEqual([
        ...(own.find === OWN.find ? [] : [{ find: own.find }]),
        ...(own.merged === 0 ? [] : [{ merged: own.merged }]),
      ]);
      // On a phone, a second click on the same place takes the other number.
      const number = own.find % 2 === 0 ? own.find - 1 : own.find + 1;
      expect(tall.areas.map(({ set }) => set.find)).toContain(number);
      expect(tall.areas.map(({ set }) => set.find)).not.toContain(own.find);
    }
  });
});
