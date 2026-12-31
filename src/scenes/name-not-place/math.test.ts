import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Label, Paint } from "../../math/drawing";
import { wordsOf } from "../../math/drawing";
import { between } from "../../test/arbitraries";
import { areasOnAreas, boundsOf } from "../../test/area";
import { captionsOf } from "../../test/film";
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
import { ANSWERS, model, START as OWN, type PointerParams, shotOf, type Tone } from "./math";
import { FILM, SIDES, type Side } from "./math/film";
import {
  BEFORE,
  changeAt,
  insert,
  NEWS,
  PILOTS,
  pageByTree,
  pageOf,
  ROOM,
  slotOf,
  type Table,
} from "./math/table";
import { scene } from "./scene";

const START: PointerParams = { shot: 0, says: 0, ...OWN };
const at = (shot: string): PointerParams => ({ ...START, shot: shotOf(shot) });
const own = (news: number, name: number): PointerParams => ({ ...at("try"), news, name });
type Picture = Drawing<Tone>;
const formsOf = (p: PointerParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

/** The table a second time: for each new row, what must be in each page after it, written by hand. */
const OLD = [
  [1, [10, 20, 30, 40]],
  [2, [50, 60, 70]],
] as const;
const NEW = [
  {
    id: 15,
    name: "Max",
    pages: [
      [1, [10, 15, 20]],
      [2, [50, 60, 70]],
      [3, [30, 40]],
    ],
  },
  {
    id: 35,
    name: "Hana",
    pages: [
      [1, [10, 20, 30]],
      [2, [50, 60, 70]],
      [3, [35, 40]],
    ],
  },
  {
    id: 80,
    name: "Ivo",
    pages: [
      [1, [10, 20, 30, 40]],
      [2, [50, 60, 70, 80]],
    ],
  },
] as const;
const NAMES = ["Ada", "Bo", "Chen", "Dara", "Eli", "Finn", "Gus"] as const;
type PagesBy = readonly (readonly [page: number, ids: readonly number[]])[];
/** The page of a row: go over all pages, and look for it. */
const findIn = (pages: PagesBy, id: number): number =>
  pages.find(([, ids]) => ids.includes(id))?.[0] ?? 0;
const nameOf = (id: number): string =>
  NAMES[id / 10 - 1] ?? NEW.find((one) => one.id === id)?.name ?? "?";
/** The entries of an index by name: the id, the page when the entry was made, and the page now. */
function entriesAfter(news: number) {
  const { id, pages } = NEW[news] ?? NEW[0];
  const old = NAMES.map((_, i) => (i + 1) * 10).map((one) => ({
    id: one,
    stored: findIn(OLD, one),
    now: findIn(pages, one),
  }));
  return [...old, { id, stored: findIn(pages, id), now: findIn(pages, id) }];
}
const wrongAfter = (news: number): readonly number[] =>
  entriesAfter(news)
    .filter(({ stored, now }) => stored !== now)
    .map(({ id }) => id);

const everyState = NEW.flatMap((_, news) => [...NAMES, ""].map((__, name) => ({ news, name })));

const ids = fc.uniqueArray(fc.integer({ min: 1, max: 999 }), { maxLength: 40 });
/** The rows of a table in the order in which the tree has them. */
const inOrder = ({ pages, ways }: Table): readonly number[] =>
  ways.flatMap((page) => pages[page - 1] ?? []);

describe("the table", () => {
  it("has the rows of the scene about the B-tree, and the new rows", () => {
    expect(PILOTS.map(({ id, name }) => [id, name])).toEqual(
      NAMES.map((name, i) => [(i + 1) * 10, name]),
    );
    expect(NEWS.map(({ id, name }) => [id, name])).toEqual(NEW.map(({ id, name }) => [id, name]));
    // By name, each new row comes after all others, so no entry changes its place.
    for (const { name } of NEW) {
      expect(NAMES.every((other) => other < name)).toBe(true);
    }
    expect(BEFORE.pages).toEqual(OLD.map(([, rows]) => rows));
  });

  it("has the pages of the example after each new row", () => {
    for (const [i, { pages }] of NEW.entries()) {
      const { after, entries, wrong } = changeAt(i);
      expect(after.pages).toEqual(pages.map(([, rows]) => rows));
      expect(entries.map(({ pilot, page }) => [pilot.id, page])).toEqual(
        entriesAfter(i).map(({ id, stored }) => [id, stored]),
      );
      expect(wrong).toEqual(wrongAfter(i));
    }
    expect([0, 1, 2].map(wrongAfter)).toEqual([[30, 40], [40], []]);
  });

  test.prop([ids])("keeps each row, and the tree finds it", (news) => {
    let now = BEFORE;
    const all = new Set(PILOTS.map(({ id }) => id));
    for (const id of news.filter((one) => !all.has(one))) {
      const before = now;
      now = insert(now, id);
      all.add(id);
      expect(inOrder(now)).toEqual([...all].toSorted((a, b) => a - b));
      expect(now.signs).toEqual(now.signs.toSorted((a, b) => a - b));
      expect(now.ways.toSorted((a, b) => a - b)).toEqual(now.pages.map((_, i) => i + 1));
      expect(Math.max(...now.pages.map((rows) => rows.length))).toBeLessThanOrEqual(ROOM);
      for (const row of all) {
        expect(pageByTree(now, row)).toBe(pageOf(now, row));
        expect(now.pages[pageOf(now, row) - 1]?.[slotOf(now, row)]).toBe(row);
      }
      // Rows move only if the page was full, and then only to the new page at the end.
      const moved = [...all].filter(
        (row) => row !== id && pageOf(before, row) !== pageOf(now, row),
      );
      const wasFull = (before.pages[pageByTree(before, id) - 1] ?? []).length === ROOM;
      expect(moved.length > 0).toBe(wasFull);
      expect(now.pages.length).toBe(before.pages.length + (wasFull ? 1 : 0));
      expect(moved.every((row) => pageOf(now, row) === now.pages.length)).toBe(true);
    }
  });
});

const lightOf = (picture: Picture, key: string): number =>
  picture.surfaces.find((surface) => surface.key === key)?.light ?? Number.NaN;
const isBright = (picture: Picture, key: string): boolean =>
  lightOf(picture, key) === 1 && strengthOf(picture, key) === 1;
/** The color of a text: a tone, or "mixed" while it changes. */
const inkOf = (tone: Paint<Tone> | undefined): string =>
  typeof tone !== "object" ? (tone ?? "?") : ([tone.from, tone.to][tone.k] ?? "mixed");
const toneOf = (picture: Picture, key: string): string =>
  inkOf(labelsOf(picture).find((label) => label.key === key)?.parts[0]?.tone);
function boundsIn(picture: Picture, key: string) {
  const text = labelsOf(picture).find((one) => one.key === key);
  if (text === undefined) {
    throw new Error(`The picture has no text "${key}".`);
  }
  return boundsOf(lettersOf(text));
}
const lineOf = (picture: Picture, key: string) => picture.lines.find((line) => line.key === key);
type Sides = ReturnType<typeof boxOf>;
const isInside = (inner: Sides, outer: Sides): boolean =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;
const middle = ({ top, bottom }: Sides): number => (top + bottom) / 2;

/** The rows in each page of the picture, from top to bottom. */
function pagesIn(picture: Picture): PagesBy {
  const pages = [1, 2, 3].filter((page) => strengthOf(picture, `page ${page}`) > 0);
  const rows = picture.surfaces
    .filter(({ key, strength }) => /^row \d+$/.test(key) && strength > 0)
    .map(({ key }) => ({ id: Number(key.slice(4)), box: boxOf(picture, key) }));
  return pages.map((page) => {
    const place = boxOf(picture, `page ${page}`);
    const inside = rows.filter(({ box }) => isInside(box, place));
    return [page, inside.toSorted((a, b) => a.box.top - b.box.top).map(({ id }) => id)];
  });
}

/** What a picture must show: the table, the two indexes, and the lines between them. */
function expectPicture(
  picture: Picture,
  now: { readonly pages: PagesBy; readonly news: number | null; readonly right: boolean },
  about: string,
): void {
  const { pages, news, right } = now;
  expect(pagesIn(picture), about).toEqual(pages);
  for (const [page, rows] of pages) {
    const place = boxOf(picture, `page ${page}`);
    const [number, tile] = [boundsIn(picture, `number ${page}`), boxOf(picture, `row ${rows[0]}`)];
    expect(textOf(picture, `number ${page}`)).toBe(`${page}`);
    expect(number.left).toBeGreaterThan(place.left);
    expect(number.right).toBeLessThan(tile.left);
    for (const id of rows) {
      const box = boxOf(picture, `row ${id}`);
      expect([textOf(picture, `row ${id} id`), textOf(picture, `row ${id} name`)]).toEqual([
        `${id}`,
        nameOf(id),
      ]);
      for (const part of ["id", "name"]) {
        expect(isInside(boundsIn(picture, `row ${id} ${part}`), box), `${id} ${part}`).toBe(true);
      }
    }
  }
  const entries = entriesAfter(news ?? 0).slice(0, news === null ? 7 : 8);
  const signs = pages.length === 3 ? [pages[2]?.[1][0] ?? 0, 50] : [50];
  const ways = pages.length === 3 ? [1, 3, 2] : [1, 2];
  // The ways of the tree are at the same heights as the pages, but in the order of the ids.
  const wayAt = (page: number): number => middle(boxOf(picture, `page ${ways.indexOf(page) + 1}`));
  for (const side of SIDES.slice(0, right ? 2 : 1)) {
    const boxes = entries.map((_, i) => boxOf(picture, `entry ${side} ${i}`));
    expect(boxes.map(({ top }) => top)).toEqual(
      boxes.map(({ top }) => top).toSorted((a, b) => a - b),
    );
    expect(textOf(picture, `name ${side} 7`) === undefined).toBe(news === null);
    for (const [i, { id, stored }] of entries.entries()) {
      const page = findIn(pages, id);
      const box = boxes[i] as Sides;
      const texts = [textOf(picture, `name ${side} ${i}`), textOf(picture, `value ${side} ${i}`)];
      expect(texts).toEqual([nameOf(id), `${side === "page" ? stored : id}`]);
      for (const part of ["name", "value"]) {
        expect(isInside(boundsIn(picture, `${part} ${side} ${i}`), box)).toBe(true);
      }
      // The quiet line of an entry, or the bright line of a look-up in its place.
      const line = picture.lines.find(
        ({ key, points, strength }) =>
          strength > 0 &&
          (key === `line ${side} ${i}` || key.startsWith("look ")) &&
          Math.abs((points[0]?.[1] ?? 99) - middle(box)) < 1e-9 &&
          points[0]?.[0] === (side === "page" ? box.right : box.left),
      );
      const [x, y] = line?.points.at(-1) ?? [];
      if (side === "page") {
        const place = boxOf(picture, `page ${stored}`);
        expect([x, y]).toEqual([place.left, expect.closeTo(middle(place), 9)]);
      } else {
        expect(x).toBeCloseTo(boxOf(picture, "tree").right, 9);
        expect(y, `${id}`).toBeCloseTo(wayAt(page), 9);
      }
    }
  }
  if (!right) {
    expect(picture.surfaces.some(({ key }) => /^(tree|way|sign|entry id)/.test(key))).toBe(false);
    return;
  }
  // The tree: page numbers and signs, one after the other. The rows between two signs are in this page.
  const tree = boxOf(picture, "tree");
  expect(tree.top).toBeCloseTo(boxOf(picture, "page 1").top, 9);
  expect(tree.bottom).toBeCloseTo(boxOf(picture, `page ${ways.length}`).bottom, 9);
  const words = shown(picture)
    .filter(({ key }) => /^(way|sign) \d+$/.test(key))
    .toSorted((a, b) => a.at[1] - b.at[1])
    .map(wordsOf);
  expect(words).toEqual(
    ways.flatMap((page, i) => [`page ${page}`, ...signs.slice(i, i + 1).map(String)]),
  );
  for (const [i, page] of ways.entries()) {
    const [from, to] = [signs[i - 1] ?? 0, signs[i] ?? 999];
    const rows = pages.find(([one]) => one === page)?.[1] ?? [];
    expect(rows.every((id) => id >= from && id < to)).toBe(true);
    const line = ["line tree", "onward two", "onward still", "onward through", "onward own id"]
      .map((key) => lineOf(picture, key === "line tree" ? `${key} ${page}` : key))
      .find(
        (one) => one !== undefined && Math.abs((one.points[0]?.[1] ?? 99) - wayAt(page)) < 1e-9,
      );
    const text = boundsIn(picture, `way ${page}`);
    expect(isInside(text, tree)).toBe(true);
    expect(Math.abs(middle(text) - wayAt(page))).toBeLessThan(1);
    const place = boxOf(picture, `page ${page}`);
    expect(line?.points).toEqual([
      [expect.closeTo(tree.left, 9), expect.closeTo(wayAt(page), 9)],
      [expect.closeTo(place.right, 9), expect.closeTo(middle(place), 9)],
    ]);
  }
}

/** What a look-up must show: the way of one entry in one index. */
function expectLookUp(
  picture: Picture,
  side: Side,
  key: string,
  {
    i,
    id,
    reads,
    now,
  }: { readonly i: number; readonly id: number; readonly reads: number; readonly now: number },
): void {
  expect(isBright(picture, `entry ${side} ${i}`)).toBe(true);
  const [line, onward] = [lineOf(picture, `look ${key}`), lineOf(picture, `onward ${key}`)];
  expect([line?.strength, line?.tone]).toEqual([1, "entry"]);
  expect(onward === undefined).toBe(side === "page");
  // The look-up reads the page at the end of its line, and finds the row only if it is there.
  expect(lineOf(picture, `read ${reads}`)?.strength).toBe(1);
  const box = boxOf(picture, `page ${reads}`);
  expect((onward ?? line)?.points.at(-1)?.[1]).toBeCloseTo(middle(box), 9);
  if (side === "id") {
    expect(isBright(picture, `way ${reads}`)).toBe(true);
  }
  if (reads === now) {
    expect(isBright(picture, `row ${id}`)).toBe(true);
    expect(isInside(boxOf(picture, `row ${id}`), box)).toBe(true);
  }
}

/** The film at each rest: the new row, the right side, the bright rows, the marks, and the look-ups. */
const rests: Readonly<
  Record<
    string,
    {
      readonly cut?: true;
      readonly right?: true;
      readonly rows?: readonly number[];
      readonly wrong?: readonly Side[];
      readonly looks?: readonly (readonly [key: string, side: Side, id: number, reads: number])[];
      readonly asks?: readonly [side: Side, id: number];
      readonly reads?: true;
    }
  >
> = {
  start: { asks: ["page", 30] },
  look: { rows: [30], looks: [["first", "page", 30, 1]] },
  comes: { rows: [15] },
  cut: { cut: true, rows: [15, 30, 40] },
  when: { cut: true },
  said: { cut: true, rows: [30, 40], wrong: ["page"] },
  miss: { cut: true, wrong: ["page"], looks: [["again", "page", 30, 1]] },
  each: { cut: true, rows: [30, 40], wrong: ["page"] },
  ids: { right: true, asks: ["id", 30] },
  through: { right: true, rows: [30], looks: [["through", "id", 30, 1]] },
  sign: { cut: true, right: true, rows: [30, 40], wrong: ["page"] },
  still: {
    cut: true,
    right: true,
    rows: [30],
    wrong: ["page", "id"],
    looks: [["still", "id", 30, 3]],
  },
  price: {
    cut: true,
    right: true,
    rows: [50],
    wrong: ["page", "id"],
    looks: [
      ["one", "page", 50, 2],
      ["two", "id", 50, 2],
    ],
    reads: true,
  },
  many: {
    cut: true,
    right: true,
    rows: [50],
    wrong: ["page", "id"],
    looks: [
      ["one", "page", 50, 2],
      ["two", "id", 50, 2],
    ],
    reads: true,
  },
  stay: {
    right: true,
    rows: [50],
    looks: [
      ["one", "page", 50, 2],
      ["two", "id", 50, 2],
    ],
    reads: true,
  },
};
const ON_THE_WAY = ["back", "recut", "again"];

describe("the picture", () => {
  it("has the right table, marks, look-ups and numbers at each rest of the film", () => {
    expect([...Object.keys(rests), ...ON_THE_WAY, "try"].toSorted()).toEqual(FILM.names.toSorted());
    for (const [name, now] of Object.entries(rests)) {
      const isCut = now.cut === true;
      for (const picture of formsOf(at(name))) {
        const { pages } = isCut ? NEW[0] : { pages: OLD };
        expectPicture(picture, { pages, news: isCut ? 0 : null, right: now.right === true }, name);
        const bright = picture.surfaces.filter(({ key }) => isBright(picture, key));
        const rows = bright.filter(({ key }) => key.startsWith("row ")).map(({ key }) => key);
        expect(rows.toSorted(), name).toEqual((now.rows ?? []).map((id) => `row ${id}`).toSorted());
        expect(strengthOf(picture, "row 15"), name).toBe(isCut || name === "comes" ? 1 : 0);
        const marks = bright.filter(({ tone }) => tone === "answer").map(({ key }) => key);
        expect(marks.toSorted(), name).toEqual(
          now.wrong === undefined ? [] : ["wrong 30", "wrong 40"],
        );
        for (const side of SIDES) {
          const isThere = now.wrong?.includes(side) === true;
          expect(textOf(picture, `wrong ${side}`), name).toBe(
            isThere ? (side === "page" ? "2" : "0") : undefined,
          );
          const reads = [`reads ${side}`, `reads ${side} words`].map((key) => textOf(picture, key));
          expect(reads, name).toEqual(
            now.reads === true
              ? side === "page"
                ? ["1", "page read"]
                : ["2", "pages read"]
              : [undefined, undefined],
          );
        }
        const entries = entriesAfter(0);
        for (const [key, side, id, reads] of now.looks ?? []) {
          const i = entries.findIndex((one) => one.id === id);
          const page = findIn(pages, id);
          expectLookUp(picture, side, key, { i, id, reads, now: page });
        }
        const asked = bright.filter(({ key }) => key.startsWith("entry ")).map(({ key }) => key);
        const all = [...(now.looks ?? []).map(([, side, id]) => [side, id] as const)];
        expect(asked, name).toEqual(
          [...all, ...(now.asks === undefined ? [] : [now.asks])].map(
            ([side, id]) => `entry ${side} ${entries.findIndex((one) => one.id === id)}`,
          ),
        );
        // No other line is bright, and no other page is read.
        const lines = picture.lines.filter(
          ({ tone, strength }) => tone === "entry" && strength > 0,
        );
        expect(
          lines.map(({ key }) => key.split(" ")[0]).filter((word) => word === "read"),
        ).toHaveLength(new Set((now.looks ?? []).map(([, , , reads]) => reads)).size);
        expect(lines.filter(({ key }) => key.startsWith("look "))).toHaveLength(
          (now.looks ?? []).length,
        );
      }
    }
    // The new row waits outside of all pages first.
    for (const picture of formsOf(at("comes"))) {
      const [row, last] = [boxOf(picture, "row 15"), boxOf(picture, "page 2")];
      expect(row.top).toBeGreaterThan(last.bottom);
    }
    // The new sign is the bright one.
    for (const picture of formsOf(at("sign"))) {
      expect([30, 50].map((sign) => isBright(picture, `sign ${sign}`))).toEqual([true, false]);
    }
  });

  it("has the right table, marks, look-ups and numbers for each choice of the person", () => {
    for (const { news, name } of everyState) {
      const entries = entriesAfter(news);
      const { id, stored, now } = entries[name] ?? { id: 0, stored: 0, now: 0 };
      const wrong = wrongAfter(news);
      for (const picture of formsOf(own(news, name))) {
        const about = `${news} ${name}`;
        expectPicture(picture, { pages: (NEW[news] ?? NEW[0]).pages, news, right: true }, about);
        expectLookUp(picture, "page", "own page", { i: name, id, reads: stored, now });
        expectLookUp(picture, "id", "own id", { i: name, id, reads: now, now });
        const bright = picture.surfaces.filter(({ key }) => isBright(picture, key));
        expect(bright.map(({ key }) => key).filter((key) => key.startsWith("row "))).toEqual([
          `row ${id}`,
        ]);
        const marks = bright.filter(({ tone }) => tone === "answer").map(({ key }) => key);
        expect(marks).toEqual(wrong.map((one) => `wrong ${one}`));
        const words = ["wrong page", "wrong id", "reads page", "reads id"].map(
          (key) => `${textOf(picture, key)} ${textOf(picture, `${key} words`)}`,
        );
        expect(words).toEqual([
          wrong.length === 1 ? "1 wrong entry" : `${wrong.length} wrong entries`,
          "0 wrong entries",
          stored === now ? "1 page read" : "1 page read, not found",
          "2 pages read",
        ]);
        // The numbers are below their index.
        for (const side of SIDES) {
          const [last, mark] = [
            boxOf(picture, `entry ${side} 7`),
            boundsIn(picture, `wrong ${side}`),
          ];
          expect(mark.top).toBeGreaterThan(last.bottom);
          expect(Math.abs(mark.left - last.left)).toBeLessThan(1);
        }
      }
    }
  });

  it("reads as many pages as it says", () => {
    // By the page: the page of the row. By the id: first the page of the signs.
    for (const { news, name } of everyState) {
      for (const picture of formsOf(own(news, name))) {
        const ways = picture.surfaces.filter(
          ({ key }) => key.startsWith("way ") && isBright(picture, key),
        );
        expect(ways).toHaveLength(1);
        const parts = (side: Side) =>
          picture.lines.filter(
            ({ key }) => key === `look own ${side}` || key === `onward own ${side}`,
          );
        expect(SIDES.map((side) => `${parts(side).length}`)).toEqual(
          SIDES.map((side) => textOf(picture, `reads ${side}`)),
        );
      }
    }
  });

  it("names the lists and their columns", () => {
    for (const [i, picture] of formsOf(at("still")).entries()) {
      const heads = ["page", "table", "tree", "id"].map((key) => textOf(picture, `head ${key}`));
      expect(heads).toEqual(
        [
          ["index with pages", "table by id", "tree by id", "index with ids"],
          ["index: pages", "table by id", "tree by id", "index: ids"],
        ][i],
      );
      for (const side of SIDES) {
        const box = boxOf(picture, `entry ${side} 0`);
        for (const [part, words] of [
          ["name", "name"],
          ["value", side],
        ] as const) {
          const column = boundsIn(picture, `column ${side} ${part}`);
          const cell = boundsIn(picture, `${part} ${side} 0`);
          expect(textOf(picture, `column ${side} ${part}`)).toBe(words);
          const [a, b] = part === "name" ? [column.left, cell.left] : [column.right, cell.right];
          expect(Math.abs(a - b)).toBeLessThan(1);
          expect(column.bottom).toBeLessThan(box.top);
        }
      }
      for (const part of ["id", "name"]) {
        const [column, cell] = [`column row ${part}`, `row 10 ${part}`].map((key) =>
          boundsIn(picture, key),
        );
        expect(textOf(picture, `column row ${part}`)).toBe(part);
        expect(Math.abs((column?.left ?? 99) - (cell?.left ?? 0))).toBeLessThan(1);
      }
    }
    // The words speak about one index, or about both.
    for (const name of FILM.names) {
      const isOne = ["ids", "through", "recut", "sign"].includes(name);
      for (const picture of formsOf(at(name))) {
        expect(toneOf(picture, "head page"), name).toBe(isOne ? "muted" : "text");
        expect(toneOf(picture, "column page value"), name).toBe(isOne ? "muted" : "text");
      }
    }
  });

  it("moves the rows 30 and 40 together, then makes room, and then the new row comes", () => {
    for (const [from, to] of [
      ["comes", "cut"],
      ["through", "recut"],
      ["stay", "again"],
    ] as const) {
      const both = [formsOf(at(from)), formsOf(at(to))];
      for (const k of [0, 1] as const) {
        const [start, end] = both.map((forms) => forms[k]) as [Picture, Picture];
        for (let shot = shotOf(from); shot <= shotOf(to); shot += 0.02) {
          const picture = formsOf({ ...START, shot })[k];
          const top = (one: Picture, id: number) => boxOf(one, `row ${id}`).top;
          const way = (id: number) =>
            (top(picture, id) - top(start, id)) / (top(end, id) - top(start, id));
          const isThere = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])].some(
            ({ key }) => key === "row 15",
          );
          expect(way(30)).toBeCloseTo(way(40), 6);
          if (way(20) > 0) {
            expect(way(30)).toBeGreaterThan(0.99);
          }
          // The new row goes over the row 20 only when this row has made room for it.
          if (isThere) {
            const [mine, below] = [boxOf(picture, "row 15"), boxOf(picture, "row 20")];
            if (mine.top < below.bottom && mine.bottom > below.top) {
              expect(way(20)).toBeGreaterThan(0.99);
            }
          }
          // A row on its way is over the others.
          const moving = picture.moving?.surfaces.map(({ key }) => key) ?? [];
          expect(moving.includes("row 30")).toBe(way(30) > 0 && way(30) < 1);
          expect(moving.includes("row 10")).toBe(false);
        }
      }
    }
  });

  it("draws a look-up from the entry to the page, and then shows the row", () => {
    for (const [name, key, id, page] of [
      ["look", "first", 30, 1],
      ["miss", "again", 30, 1],
      ["through", "through", 30, 1],
      ["still", "still", 30, 3],
      ["price", "two", 50, 2],
    ] as const) {
      const start = shotOf(name) - 1;
      let before = 0;
      for (let shot = start + 0.02; shot <= start + 1; shot += 0.02) {
        const { drawing } = model({ ...START, shot });
        const lines = [`look ${key}`, `onward ${key}`].flatMap((one) => lineOf(drawing, one) ?? []);
        const length = lines.reduce((sum, { points: [a, b] }) => {
          return sum + Math.hypot((a?.[0] ?? 0) - (b?.[0] ?? 0), (a?.[1] ?? 0) - (b?.[1] ?? 0));
        }, 0);
        expect(length).toBeGreaterThanOrEqual(before - 1e-9);
        before = length;
        const isThere = lines.at(-1)?.points[1]?.[1];
        const reads = [1, 2, 3].find(
          (page) => (lineOf(drawing, `read ${page}`)?.strength ?? 0) > 0.05,
        );
        // No other page is read, when the old look-up is away.
        if (shot > start + 0.3) {
          expect([undefined, page]).toContain(reads);
        }
        // The two look-ups of "price" read the same page, and the short way is there first.
        if (name !== "price" && reads === page) {
          expect(isThere).toBeCloseTo(middle(boxOf(drawing, `page ${page}`)), 9);
        }
        if (["look", "through", "price"].includes(name) && lightOf(drawing, `row ${id}`) > 0) {
          expect(reads, `${name} ${shot}`).toBeDefined();
        }
      }
      expect(before).toBeGreaterThan(5);
    }
    // An old look-up is away before the next thing is there.
    for (const picture of formsOf({ ...START, shot: shotOf("each") - 0.5 })) {
      expect(picture.lines.filter(({ key }) => key.startsWith("look "))).toEqual([]);
    }
  });

  it("has cream only for the wrong entries and their number, and coral only for the rows", () => {
    for (const p of [
      ...FILM.names.map(at),
      ...everyState.map(({ news, name }) => own(news, name)),
    ]) {
      for (const picture of formsOf(p)) {
        for (const { key, tone } of picture.surfaces) {
          expect(tone === "answer", key).toBe(key.startsWith("wrong "));
          expect(tone === "row", key).toBe(key.startsWith("row "));
        }
        for (const { key, parts } of shown(picture)) {
          expect(
            parts.some(({ tone }) => tone === "answer"),
            key,
          ).toBe(/^wrong (page|id)$/.test(key));
        }
        // A mark lies on the page number of its entry, and not on the name.
        const entries = entriesAfter(p.news);
        for (const { key } of picture.surfaces.filter(({ tone }) => tone === "answer")) {
          const i = entries.findIndex(({ id }) => key === `wrong ${id}`);
          const [mark, entry] = [boxOf(picture, key), boxOf(picture, `entry page ${i}`)];
          expect(isInside(mark, { ...entry, right: entry.right + 1e-9 })).toBe(true);
          expect(isInside(boundsIn(picture, `value page ${i}`), mark)).toBe(true);
          expect(boundsIn(picture, `name page ${i}`).right).toBeLessThan(mark.left);
        }
      }
    }
  });

  it("has dark words on bright parts, and light words on quiet parts", () => {
    for (const p of [
      ...Object.keys(rests).map(at),
      ...everyState.map(({ news, name }) => own(news, name)),
    ]) {
      for (const picture of formsOf(p)) {
        const inkFor = (key: string) => (isBright(picture, key) ? "dark" : "text");
        for (const { key } of picture.surfaces.filter((one) => one.key.startsWith("row "))) {
          expect([toneOf(picture, `${key} id`), toneOf(picture, `${key} name`)]).toEqual([
            inkFor(key),
            inkFor(key),
          ]);
        }
        for (const [i, { id }] of entriesAfter(p.news).entries()) {
          for (const side of SIDES) {
            if (strengthOf(picture, `entry ${side} ${i}`) === 0) {
              continue;
            }
            const ink = inkFor(`entry ${side} ${i}`);
            expect(toneOf(picture, `name ${side} ${i}`)).toBe(ink);
            const isMarked = side === "page" && isBright(picture, `wrong ${id}`);
            expect(toneOf(picture, `value ${side} ${i}`)).toBe(isMarked ? "dark" : ink);
          }
        }
      }
    }
  });

  const shots = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
  const params: fc.Arbitrary<PointerParams> = fc.oneof(
    shots,
    fc.constantFrom(...everyState).map(({ news, name }) => own(news, name)),
  );
  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p);
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  it("has no text on another text at any moment", () => {
    const moments = Array.from({ length: shotOf("try") * 25 + 1 }, (_, i) => ({
      ...START,
      shot: i / 25,
    }));
    const states = everyState.map(({ news, name }) => own(news, name));
    for (const p of [...moments, ...states]) {
      for (const picture of formsOf(p)) {
        expect(textsOnTexts(picture), `shot ${p.shot}`).toEqual([]);
      }
    }
  });

  it.each([0, 1] as const)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  it("take another new row, or look for a name in one of the indexes", () => {
    for (const { news, name } of everyState) {
      for (const { areas } of formsOf(own(news, name))) {
        const names = entriesAfter(news).map(({ id }) => nameOf(id));
        const entries = (side: Side) =>
          names.map((one, i) => [`Look for ${one}: the entry with the ${side}`, { name: i }]);
        expect(areas.map(({ label, set }) => [label, set])).toEqual([
          ...entries("page"),
          ["15 Max", { news: 0 }],
          ["35 Hana", { news: 1 }],
          ["80 Ivo", { news: 2 }],
          ...entries("id"),
        ]);
        // What the picture shows already is pressed, but not the first choice.
        const pressed = areas.filter((area) => area.pressed).map(({ set }) => set);
        const isMine = [name !== OWN.name, news !== OWN.news, name !== OWN.name];
        expect(pressed).toEqual([{ name }, { news }, { name }].filter((_, i) => isMine[i]));
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
        for (const [key, value] of areas.flatMap(({ set }) => Object.entries(set ?? {}))) {
          const control = scene.controls.find((one) => one.key === key);
          const [min, max] =
            control !== undefined && "min" in control ? [control.min, control.max] : [];
          expect(value >= (min ?? 99) && value <= (max ?? -1), `${key} ${value}`).toBe(true);
        }
        expect(areasOnAreas(areas)).toEqual([]);
      }
    }
  });

  it("lie on the entries and on the new rows, and only in the last step", () => {
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        expect(picture.areas.length > 0).toBe(name === "try");
      }
    }
    for (const picture of formsOf(own(1, 2))) {
      for (const { key, corners } of picture.areas) {
        const [area, part] = [boundsOf(corners), boxOf(picture, key)];
        const wide = 1e-9;
        expect(area.left).toBeLessThanOrEqual(part.left + wide);
        expect(area.right).toBeGreaterThanOrEqual(part.right - wide);
        expect(area.top).toBeLessThanOrEqual(part.top + wide);
        expect(area.bottom).toBeGreaterThanOrEqual(part.bottom - wide);
      }
      const chips = [0, 1, 2].map((i) => picture.surfaces.find(({ key }) => key === `news ${i}`));
      expect(chips.map((chip) => chip?.tone)).toEqual(["place", "choice", "place"]);
    }
  });
});

describe("the words", () => {
  const says: Readonly<Record<string, readonly [caption: string, note?: string]>> = {
    start: ["Which page has the row of Chen?", "The rows are in pages, in the order of the id."],
    look: ["The index says: page 1.", "An entry has the name and the page of its row."],
    comes: ["Max comes, with the id 15.", "It goes between 10 and 20, but page 1 is full."],
    cut: ["So the page is cut in two.", "30 and 40 move to the new page 3."],
    when: ["How many entries are wrong now?", "Nobody has changed the old entries."],
    said: ["Two entries are wrong.", "Chen and Dara are in page 3 now."],
    miss: ["The index leads to the old page.", "Chen is not there."],
    each: ["A table can have many indexes.", "Each one that stores the page needs this repair."],
    back: ["Another way: store the id."],
    ids: ["Another way: store the id.", "Back to the start. The entry of Chen stores the id 30."],
    through: ["The tree by id knows the page.", "30 is less than 50, so it is in page 1."],
    recut: ["Max comes again, with the id 15.", "The same cut: 30 and 40 move to page 3."],
    sign: ["The tree gets one new sign: 30.", "The ids from 30 to 49 are in page 3 now."],
    still: ["No entry with an id is wrong.", "The id of Chen is still 30. It leads to page 3 now."],
    price: [
      "But to get a row, you read more.",
      "After the index: one tree page and one table page.",
    ],
    many: [
      "100 rows: 200 reads, not 100.",
      "Each row needs its way. A large tree has more floors.",
    ],
    stay: ["If no row moves, store the page.", "In a table without an order, no cut moves a row."],
    again: ["Take a new row, or click a name."],
    try: [
      "Take a new row, or click a name.",
      "Dara is in page 3. Only the way by the id finds it.",
    ],
  };

  it("stand at the right picture, also while it is on its way", () => {
    expect(Object.keys(says)).toEqual(FILM.names);
    for (const [name, [, note]] of Object.entries(says)) {
      for (const picture of formsOf(at(name))) {
        const texts = shown(picture).filter(({ key }) => key.startsWith("note "));
        expect(texts.map(wordsOf), name).toEqual(note === undefined ? [] : [note]);
      }
    }
    // The words of a shot start with the motion to it, and stay until the next motion.
    const heard = new Map<string, Set<string>>();
    for (let t = 0; t < scene.duration; t += 0.05) {
      const { params, caption } = scene.frame(t, {});
      const name = FILM.names[Math.ceil((params as PointerParams).shot)] ?? "?";
      heard.set(name, (heard.get(name) ?? new Set()).add(caption));
    }
    expect([...heard].map(([name, captions]) => [name, ...captions])).toEqual(
      Object.entries(says).map(([name, [caption]]) => [name, caption]),
    );
  });

  it("have the numbers and the names of the model", () => {
    const { news, after, entries, wrong } = changeAt(0);
    const [chen, dara] = wrong.map((id) => PILOTS.find((pilot) => pilot.id === id)?.name);
    const [ids, page] = [wrong.join(" and "), pageByTree(after, wrong[0] ?? 0)];
    const old = entries.find(({ pilot }) => pilot.name === chen)?.page ?? 0;
    const rows = BEFORE.pages[old - 1] ?? [];
    const [sign, next] = after.signs;
    const [before, behind] = [
      rows.filter((id) => id < news.id).at(-1),
      rows.find((id) => id > news.id),
    ];
    expect(rows).toHaveLength(ROOM);
    const reads = SIDES.map((side) => {
      const { drawing } = model(at("many"));
      return 100 * Number(textOf(drawing, `reads ${side}`));
    });
    const words = Object.fromEntries(
      Object.entries(says).map(([name, all]) => [name, all.join(" ")]),
    );
    expect(words).toMatchObject({
      start: expect.stringContaining(`the row of ${chen}?`),
      look: expect.stringContaining(`page ${old}.`),
      comes: `${news.name} comes, with the id ${news.id}. It goes between ${before} and ${behind}, but page ${old} is full.`,
      cut: `So the page is cut in two. ${ids} move to the new page ${page}.`,
      said: `Two entries are wrong. ${chen} and ${dara} are in page ${page} now.`,
      miss: expect.stringContaining(`${chen} is not there.`),
      ids: expect.stringContaining(`The entry of ${chen} stores the id ${wrong[0]}.`),
      through: expect.stringContaining(
        `${wrong[0]} is less than ${BEFORE.signs[0]}, so it is in page ${old}.`,
      ),
      recut: `${news.name} comes again, with the id ${news.id}. The same cut: ${ids} move to page ${page}.`,
      sign: `The tree gets one new sign: ${sign}. The ids from ${sign} to ${(next ?? 0) - 1} are in page ${page} now.`,
      still: expect.stringContaining(
        `The id of ${chen} is still ${wrong[0]}. It leads to page ${page} now.`,
      ),
      many: expect.stringContaining(`100 rows: ${reads[1]} reads, not ${reads[0]}.`),
    });
    expect(wrong).toHaveLength(2);
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["none", "1", "2", "4"]);
    const control = scene.controls.find(({ key }) => key === "says");
    expect(control).toMatchObject({ label: "How many entries have a wrong page now?" });
    const answers = [0, 1, 2, 3, 4].map((says) =>
      captionsOf(scene, "cut", says === 0 ? {} : { says }).filter((words) =>
        /are wrong\.$/.test(words),
      ),
    );
    const right = ANSWERS.map((words) => words === `${wrongAfter(0).length}`);
    expect(right.filter(Boolean)).toHaveLength(1);
    expect(answers).toEqual([
      ["Two entries are wrong."],
      ...right.map((isRight) => [`${isRight ? "Right" : "No"}: two are wrong.`]),
    ]);
  });

  it("say what the picture of the person shows", () => {
    for (const { news, name } of everyState) {
      const { caption } = scene.frame(scene.duration, { news, name });
      const count = wrongAfter(news).length;
      const isFirst = news === OWN.news && name === OWN.name;
      expect(caption).toBe(
        isFirst
          ? "Take a new row, or click a name."
          : [
              "No cut, so no entry is wrong.",
              "1 entry has a wrong page.",
              "2 entries have a wrong page.",
            ][count],
      );
      const { id, stored, now } = entriesAfter(news)[name] ?? { id: 0, stored: 0, now: 0 };
      for (const picture of formsOf(own(news, name))) {
        expect(textOf(picture, "note own")).toBe(
          stored === now
            ? `${nameOf(id)} is in page ${now}. Both ways find the row.`
            : `${nameOf(id)} is in page ${now}. Only the way by the id finds it.`,
        );
      }
    }
  });
});

describe("the film", () => {
  it("rests at each shot, but not on its way", () => {
    const all = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.05) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as PointerParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(now);
      }
    }
    expect([...all].toSorted((a, b) => a - b)).toEqual(
      FILM.names.filter((name) => !ON_THE_WAY.includes(name)).map(shotOf),
    );
  });
});
