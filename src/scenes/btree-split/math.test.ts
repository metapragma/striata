import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Label, type Line, type Surface, wordsOf } from "../../math/drawing";
import { expectClose, isClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { lettersOf, outsideOf } from "../../test/picture";
import { model, type SplitParams, shotOf, type Tone } from "./math";
import { FINAL, FIRST, LAST, MIDDLE, PILOTS, pilotWith, START, STORY } from "./math/pilots";
import { floorsOf, insert, type Page, pagesOfRows, pathTo, ROOM, type RowPage } from "./math/tree";
import { scene } from "./scene";

// ---------- the tree

/**
 * A tree without names: a page of rows is a list of ids. A page of signs is a
 * list with a page, a sign, a page, a sign, and so on.
 */
type Bare = readonly (number | Bare)[];

const bare = (page: Page): Bare =>
  page.kind === "rows"
    ? page.rows
    : page.pages.flatMap((below, i) =>
        i === 0 ? [bare(below)] : [page.signs[i - 1] ?? 0, bare(below)],
      );

const isRows = (page: Bare): boolean => typeof page[0] === "number";

/**
 * The rule of the book for five pointers in a node, made in another way than the
 * scene: the page goes back up alone, or as two pages with a sign between them.
 */
function putIn(page: Bare, id: number): Bare {
  if (isRows(page)) {
    const rows = [...(page as readonly number[]), id].sort((a, b) => a - b);
    // Three of five rows stay. The first row on the right gives its number and stays, too.
    return rows.length <= 4 ? [rows] : [rows.slice(0, 3), rows[3] ?? 0, rows.slice(3)];
  }
  let way = 0;
  while (way + 1 < page.length && (page[way + 1] as number) <= id) {
    way += 2;
  }
  const next = [...page.slice(0, way), ...putIn(page[way] as Bare, id), ...page.slice(way + 1)];
  // Three of six pointers stay. The sign after them goes up, and it is in none of the two pages.
  return next.length <= 9 ? [next] : [next.slice(0, 5), next[5] ?? 0, next.slice(6)];
}

function insertBare(page: Bare, id: number): Bare {
  const parts = putIn(page, id);
  return parts.length === 1 ? (parts[0] as Bare) : parts;
}

const last = (tree: Page, id: number): Page => insert(tree, id).at(-1)?.tree ?? tree;
const EMPTY: RowPage = { kind: "rows", key: "first", rows: [] };

/** Without `size`, the generator stops at a length of 12, and then no page of signs is cut. */
const listOf = (minLength: number, maxLength: number): fc.Arbitrary<number[]> =>
  fc.uniqueArray(fc.integer({ min: 1, max: 999 }), { minLength, maxLength, size: "max" });
const MANY = 45;
/** Rows that come in any order. Each second list needs more than one floor of signs. */
const ids = fc.oneof(listOf(1, 20), listOf(MANY, 90));
/** The search for a shorter list takes minutes, so a test stops at the first list that fails. */
const FIRST_FAULT = { endOnFailure: true } as const;

const all = (tree: Page): Page[] => [
  tree,
  ...(tree.kind === "rows" ? [] : tree.pages.flatMap(all)),
];
const rowsOf = (tree: Page): number[] => pagesOfRows(tree).flatMap(({ rows }) => rows);
const allSigns = (tree: Page): number[] =>
  floorsOf(tree).flatMap((pages) => pages.flatMap(({ signs }) => signs));

describe("the tree", () => {
  test.prop([ids], FIRST_FAULT)("is the tree that the rule of the book gives", (order) => {
    let tree: Page = EMPTY;
    let right: Bare = [];
    for (const id of order) {
      tree = last(tree, id);
      right = right.length === 0 ? [id] : insertBare(right, id);
      expect(bare(tree)).toEqual(right);
    }
  });

  test.prop([ids], FIRST_FAULT)(
    "has all rows in order, and each row is the same number of pages away",
    (order) => {
      const tree = order.reduce<Page>(last, EMPTY);
      expect(rowsOf(tree)).toEqual([...order].sort((a, b) => a - b));
      if (order.length >= MANY) {
        expect(floorsOf(tree).length).toBeGreaterThan(1);
      }
      for (const id of order) {
        const way = pathTo(tree, id);
        expect(way).toHaveLength(floorsOf(tree).length + 1);
        expect(way[0]).toBe(tree);
        expect(way.at(-1)).toMatchObject({ kind: "rows", rows: expect.arrayContaining([id]) });
      }
    },
  );

  test.prop([ids], FIRST_FAULT)(
    "has no page that is too full, and no page that is less than half full",
    (order) => {
      const tree = order.reduce<Page>(last, EMPTY);
      for (const page of all(tree).filter((page) => page !== tree)) {
        const count = page.kind === "rows" ? page.rows.length : page.pages.length;
        expect(count).toBeGreaterThanOrEqual(page.kind === "rows" ? ROOM / 2 : ROOM / 2 + 1);
        expect(count).toBeLessThanOrEqual(page.kind === "rows" ? ROOM : ROOM + 1);
      }
    },
  );

  test.prop([ids], FIRST_FAULT)(
    "has each sign one time, and it is the smallest id on its right side",
    (order) => {
      const tree = order.reduce<Page>(last, EMPTY);
      expect(new Set(allSigns(tree)).size).toBe(allSigns(tree).length);
      for (const page of all(tree)) {
        if (page.kind === "signs") {
          page.signs.forEach((sign, i) => {
            expect(Math.max(...rowsOf(page.pages[i] ?? EMPTY))).toBeLessThan(sign);
            expect(Math.min(...rowsOf(page.pages[i + 1] ?? EMPTY))).toBe(sign);
          });
        }
      }
    },
  );

  test.prop([ids], FIRST_FAULT)(
    "changes one thing at each moment, and each page has its own name",
    (order) => {
      let tree: Page = EMPTY;
      for (const id of order) {
        let before: Page = tree;
        insert(tree, id).forEach(({ change, number, tree: now }, i) => {
          const names = all(now).map(({ key }) => key);
          expect(new Set(names).size).toBe(names.length);
          // Only the first moment brings a row, and a cut never loses one.
          expect(change === "row").toBe(i === 0);
          expect(rowsOf(now)).toHaveLength(rowsOf(before).length + (i === 0 ? 1 : 0));
          // A cut of rows makes one sign more. A cut of signs only moves one.
          expect(allSigns(now)).toHaveLength(
            allSigns(before).length + (change === "cut rows" ? 1 : 0),
          );
          expect(change === "row" ? rowsOf(now) : allSigns(now)).toContain(number);
          before = now;
        });
        tree = before;
      }
    },
  );
});

describe("the story", () => {
  it("ends in this tree", () => {
    const left = [[5, 10, 15], 20, [20, 25], 30, [30, 35]];
    const right = [[40, 45, 50], 55, [55, 60], 70, [70, 80]];
    expect(bare(FINAL)).toEqual([left, 40, right]);
  });

  it("starts with a full page, and only its last row needs a cut of the signs", () => {
    expect(START).toMatchObject({ rows: { length: ROOM } });
    const cuts = STORY.map(({ moments }) => moments.map(({ change }) => change));
    expect(cuts[0]).toEqual(["row", "cut rows"]);
    expect(cuts.at(-1)).toEqual(["row", "cut rows", "cut signs"]);
    expect(cuts.slice(0, -1).flat()).not.toContain("cut signs");
  });

  it("has a name for each row", () => {
    expect(PILOTS.map(({ id }) => id)).toEqual(rowsOf(FINAL));
    expect(new Set(PILOTS.map(({ name }) => name)).size).toBe(PILOTS.length);
  });
});

// ---------- the picture

type Picture = Drawing<Tone>;

const END = shotOf("look");
const SHOTS = Array.from({ length: END + 1 }, (_, i) => i);
const BOOK = shotOf("book");
/** The shots in which each sign stands over a cut. */
const STANDING = SHOTS.slice(0, BOOK);

const at = (shot: number, more: Partial<SplitParams> = {}): SplitParams => ({
  shot,
  guess: 0,
  pick: 0,
  ...more,
});
const formsOf = (p: SplitParams): readonly Picture[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};

const pick = fc.integer({ min: 1, max: PILOTS.length });
const shot = fc.oneof(fc.constantFrom(...SHOTS), between(0, END));
const params: fc.Arbitrary<SplitParams> = fc.record({
  shot,
  guess: fc.nat(99),
  pick: fc.oneof({ weight: 3, arbitrary: fc.constant(0) }, { weight: 1, arbitrary: pick }),
});

/** Each motion in small steps, from a shot to the next one. One step is about one frame of the screen. */
const PARTS = 60;
const MOTIONS = SHOTS.slice(0, -1).map((i) =>
  Array.from({ length: PARTS + 1 }, (_, part) => formsOf(at(i + part / PARTS))),
);

const surfacesOf = ({ surfaces, moving }: Picture) => [...surfaces, ...(moving?.surfaces ?? [])];
const labelsOf = ({ labels, moving }: Picture) => [...labels, ...(moving?.labels ?? [])];

const sorted = (numbers: readonly number[]): number[] => [...numbers].sort((a, b) => a - b);

interface Sides {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

function sidesOfPlaces(places: readonly (readonly [number, number])[]): Sides {
  const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}
const SIDES = new WeakMap<Surface<Tone>, Sides>();
/** Many tests ask for the sides of the same surface, so each surface is measured one time. */
function sidesOf(surface: Surface<Tone>): Sides {
  const sides = SIDES.get(surface) ?? sidesOfPlaces(surface.outline);
  SIDES.set(surface, sides);
  return sides;
}
const sidesOfText = (text: Label<Tone>): Sides => sidesOfPlaces(lettersOf(text));
const middleOf = ({ left, right }: Sides): number => (left + right) / 2;

/** True: the two boxes have a common part that a person can see. */
const meet = (a: Sides, b: Sides): boolean =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.05 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.05;
const isIn = (a: Sides, b: Sides): boolean =>
  a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;

/** The rows or the signs that show: "row 40" has the number 40. */
const kindOf = (kind: "row" | "sign", surfaces: readonly Surface<Tone>[]) =>
  surfaces
    .filter(({ key }) => key.startsWith(`${kind} `))
    .map((surface) => ({
      number: Number(surface.key.split(" ")[1]),
      light: surface.light,
      ...sidesOf(surface),
    }));
type Part = ReturnType<typeof kindOf>[number];

const numbersOf = (parts: readonly Part[]): number[] => sorted(parts.map(({ number }) => number));
const brightIn = (kind: "row" | "sign", picture: Picture): number[] =>
  numbersOf(kindOf(kind, surfacesOf(picture)).filter(({ light }) => light === 1));

function found<Item>(item: Item | undefined, what: string): Item {
  if (item === undefined) {
    throw new Error(`The picture has no ${what}.`);
  }
  return item;
}
const named = <Item extends { readonly key: string }>(items: readonly Item[], key: string): Item =>
  found(
    items.find((item) => item.key === key),
    `"${key}"`,
  );
const textOf = (picture: Picture, key: string): string => wordsOf(named(labelsOf(picture), key));

/** The empty places that lie in a page: for each page of rows, from the first place to the last one. */
function placesOf(picture: Picture): Map<string, Sides[]> {
  const places = new Map<string, Sides[]>();
  for (const surface of picture.surfaces.filter(({ key }) => key.startsWith("place "))) {
    const page = surface.key.slice("place ".length, -2);
    places.set(page, [...(places.get(page) ?? []), sidesOf(surface)]);
  }
  return places;
}

/** The rows and the signs that the story has brought until this shot. */
const rowsAt = (i: number): number[] =>
  sorted([
    ...rowsOf(START),
    ...STORY.filter(({ id }) => shotOf(`${id} comes`) <= i).map(({ id }) => id),
  ]);
const signsAt = (i: number): number[] =>
  sorted(
    STORY.filter(({ id, moments }) => moments.length > 1 && shotOf(`${id} is done`) <= i).map(
      ({ moments }) => moments[1]?.number ?? Number.NaN,
    ),
  );

describe("the rows", () => {
  it("are all in the picture, in each shot, and so are the signs", () => {
    for (const i of SHOTS) {
      for (const picture of formsOf(at(i))) {
        expect(numbersOf(kindOf("row", surfacesOf(picture))), `shot ${i}`).toEqual(rowsAt(i));
        expect(numbersOf(kindOf("sign", surfacesOf(picture))), `shot ${i}`).toEqual(signsAt(i));
      }
    }
    expect(rowsAt(END)).toEqual(rowsOf(FINAL));
    expect(signsAt(END)).toEqual(sorted(allSigns(FINAL)));
  });

  test.prop([params])("show one time, with their own names", (p) => {
    for (const picture of formsOf(p)) {
      const numbers = numbersOf(kindOf("row", surfacesOf(picture)));
      expect(new Set(numbers).size).toBe(numbers.length);
      expect(numbers).toEqual(
        expect.arrayContaining(rowsAt(p.pick > 0 ? END : Math.floor(p.shot))),
      );
      for (const id of numbers) {
        expect(textOf(picture, `row ${id}-id`)).toBe(`${id}`);
        expect(textOf(picture, `row ${id}-name`)).toBe(pilotWith(id).name);
      }
    }
  });

  it("lie on the places of their page, in order, and each page has four places", () => {
    for (const i of SHOTS) {
      const coming = STORY.find(({ id }) => shotOf(`${id} comes`) === i)?.id;
      for (const picture of formsOf(at(i))) {
        const places = placesOf(picture);
        const rows = kindOf("row", surfacesOf(picture)).filter(({ number }) => number !== coming);
        const pages = [...places.values()].sort((a, b) => (a[0]?.left ?? 0) - (b[0]?.left ?? 0));
        const read: number[] = [];
        for (const page of pages) {
          expect(page).toHaveLength(ROOM);
          page.slice(1).forEach((place, n) => {
            const above = found(page[n], "place above");
            expectClose(place.left, above.left);
            expectClose(place.bottom - place.top, above.bottom - above.top);
            expect(place.top).toBeGreaterThan(above.bottom);
          });
          const [first, lowest] = [found(page[0], "place"), found(page.at(-1), "place")];
          const own = rows
            .filter((row) => isClose(row.left, first.left) && isClose(row.right, first.right))
            .sort((a, b) => a.top - b.top);
          own.forEach((row, n) => {
            const place = page[n];
            if (place === undefined) {
              // One row too many: there is a clear space between it and its page.
              expect(n).toBe(ROOM);
              expect(row.top - lowest.bottom).toBeGreaterThan(0.8);
            } else {
              expectClose(row.top, place.top);
              expectClose(row.bottom, place.bottom);
            }
          });
          read.push(...own.map(({ number }) => number));
        }
        // From the first page to the last one, the rows are in order, and no row is in no page.
        expect(read, `shot ${i}`).toEqual(numbersOf(rows));
      }
    }
  });

  it("never go over another row, but the row that comes", () => {
    for (const [i, motion] of MOTIONS.entries()) {
      for (const { surfaces } of motion.flat()) {
        const rows = kindOf("row", surfaces);
        rows.forEach((row, n) => {
          for (const other of rows.slice(n + 1)) {
            if (meet(row, other)) {
              expect.fail(`Row ${row.number} goes over row ${other.number} after shot ${i}.`);
            }
          }
        });
      }
    }
  });

  it("that come cover no number of another row, and in the wide form no number of a sign", () => {
    let count = 0;
    for (const { id } of STORY) {
      for (const [form, picture] of (MOTIONS[shotOf(`${id} comes`)] ?? []).flatMap((forms) => [
        ...forms.entries(),
      ])) {
        const kinds = form === 0 ? /^(row \d+-id|sign \d+)$/ : /^row \d+-id$/;
        for (const own of (picture.moving?.surfaces ?? []).map(sidesOf)) {
          count += 1;
          const covered = picture.labels
            .filter(({ key }) => kinds.test(key))
            .filter((label) => meet(own, sidesOfText(label)))
            .map(({ key }) => key);
          expect(covered, `row ${id}`).toEqual([]);
        }
      }
    }
    expect(count).toBeGreaterThan(STORY.length * PARTS);
  });

  it("have room for their words, and a sign has room for its number, in each shot", () => {
    for (const picture of SHOTS.flatMap((i) => formsOf(at(i)))) {
      const surfaces = surfacesOf(picture);
      const inside = (key: string, words: string): Sides => {
        const [own, text] = [
          sidesOf(named(surfaces, key)),
          sidesOfText(named(labelsOf(picture), words)),
        ];
        expect(Math.min(text.left - own.left, own.right - text.right), words).toBeGreaterThan(0.25);
        expect(Math.min(text.top - own.top, own.bottom - text.bottom), words).toBeGreaterThan(0.25);
        return text;
      };
      for (const { number } of kindOf("row", surfaces)) {
        const [id, name] = [
          inside(`row ${number}`, `row ${number}-id`),
          inside(`row ${number}`, `row ${number}-name`),
        ];
        expect(name.left - id.right).toBeGreaterThan(0.4);
      }
      for (const { number } of kindOf("sign", surfaces)) {
        inside(`sign ${number}`, `sign ${number}`);
      }
    }
  });
});

describe("a sign", () => {
  it("stands on a line between the smaller rows and the others, in each shot", () => {
    for (const i of STANDING) {
      for (const picture of formsOf(at(i))) {
        const signs = kindOf("sign", picture.surfaces);
        expect(picture.lines.map(({ key }) => key).sort()).toEqual(
          signs.map(({ number }) => `post ${number}`).sort(),
        );
        const [rows, places] = [kindOf("row", picture.surfaces), placesOf(picture)];
        const lowest = Math.max(...[...places.values()].flat().map(({ bottom }) => bottom));
        for (const sign of signs) {
          const post = sidesOfPlaces(named(picture.lines, `post ${sign.number}`).points);
          expectClose(post.left, middleOf(sign));
          expectClose(post.right, middleOf(sign));
          expectClose(post.top, sign.bottom);
          expectClose(post.bottom, lowest);
          for (const { number, left, right } of rows) {
            const isLess = number < sign.number;
            const space = isLess ? post.left - right : left - post.left;
            expect(space, `row ${number}, sign ${sign.number}`).toBeGreaterThan(0.4);
          }
        }
      }
    }
  });

  it("starts exactly on the number of its row", () => {
    for (const { id, moments } of STORY) {
      for (const { number } of moments.filter(({ change }) => change === "cut rows")) {
        for (const picture of formsOf(at(shotOf(`${id} is done`) - 1 + 1e-4))) {
          const [sign, row] = [`sign ${number}`, `row ${number}-id`].map((key) =>
            sidesOfText(named(labelsOf(picture), key)),
          );
          for (const side of ["left", "right", "top", "bottom"] as const) {
            expectClose(sign?.[side] ?? Number.NaN, row?.[side] ?? Number.NaN, 1e-6);
          }
        }
      }
    }
  });

  it("lies in a page with room for four signs", () => {
    // Before the page of signs is cut, it is too full.
    const tooFull = ["question", "middle sign"].map(shotOf);
    const above = shotOf(`${LAST.id} is done`);
    for (const i of SHOTS.filter((n) => n > shotOf(`${FIRST.id} cuts`))) {
      for (const picture of formsOf(at(i))) {
        const parts = (kind: string): Sides[] =>
          picture.surfaces.filter(({ key }) => key.startsWith(`${kind} `)).map(sidesOf);
        const [pages, holes] = [parts("page"), parts("hole")];
        const signs = kindOf("sign", picture.surfaces);
        // The new sign has no place in its page, so it stands above the page.
        const inPages = signs.filter(({ number }) => i !== above || number !== LAST.id);
        expect(pages).toHaveLength(i < shotOf("cut signs") ? 1 : floorsOf(FINAL).flat().length);
        for (const page of pages) {
          const [taken, free] = [
            inPages.filter((sign) => isIn(sign, page)),
            holes.filter((hole) => isIn(hole, page)),
          ];
          expect(taken.length + free.length).toBe(tooFull.includes(i) ? ROOM + 1 : ROOM);
          free.forEach((hole, n) => {
            const others: readonly Sides[] = [...taken, ...free.slice(n + 1)];
            expect(others.some((other) => meet(other, hole))).toBe(false);
          });
        }
        const count = pages.map((page) => inPages.filter((sign) => isIn(sign, page)).length);
        expect(count.reduce((sum, n) => sum + n, 0)).toBe(inPages.length);
      }
    }
  });
});

describe("the usual picture", () => {
  const POINTS = ["book", "way", "look"].map(shotOf);
  /** The box of a page of signs, or the box of the first place of a page of rows. */
  const boxOf = (picture: Picture, page: Page): Sides =>
    page.kind === "signs"
      ? sidesOf(named(picture.surfaces, `page ${page.key}`))
      : found(placesOf(picture).get(page.key)?.[0], page.key);

  test.prop([fc.constantFrom(...POINTS), fc.nat(PILOTS.length)])(
    "has a line from each space beside a sign to the page below it",
    (i, person) => {
      for (const picture of formsOf(at(i, { pick: person }))) {
        const pages = all(FINAL).flatMap((page) => (page.kind === "signs" ? [page] : []));
        expect(picture.lines).toHaveLength(all(FINAL).length - 1);
        for (const page of pages) {
          const card = boxOf(picture, page);
          const signs = page.signs.map((sign) => sidesOf(named(picture.surfaces, `sign ${sign}`)));
          signs.forEach((sign, n) => {
            expect(isIn(sign, card)).toBe(true);
            expect(sign.left).toBeGreaterThan(signs[n - 1]?.right ?? card.left);
          });
          page.pages.forEach((below, n) => {
            const { points }: Line<Tone> = named(picture.lines, `link ${below.key}`);
            const [start, end] = [found(points[0], "start"), found(points.at(-1), "end")];
            // Page `n` is between sign `n - 1` and sign `n`.
            expect(start[0]).toBeGreaterThan(signs[n - 1]?.right ?? card.left);
            expect(start[0]).toBeLessThan(signs[n]?.left ?? card.right);
            expectClose(start[1], card.bottom);
            const box = boxOf(picture, below);
            expectClose(end[0], middleOf(box));
            expectClose(end[1], box.top);
          });
        }
      }
    },
  );
});

describe("the light", () => {
  it("is on the row that comes and on the signs beside it", () => {
    for (const { id, before } of STORY.slice(1)) {
      const signs = allSigns(before);
      const right = signs.filter((sign) => sign <= id).length;
      for (const picture of formsOf(at(shotOf(`${id} comes`)))) {
        expect(brightIn("row", picture)).toEqual([id]);
        expect(brightIn("sign", picture)).toEqual(signs.slice(Math.max(0, right - 1), right + 1));
      }
    }
  });

  it("is on the full page before a cut, and on both halves and the new sign after it", () => {
    for (const { id, moments } of STORY.filter(({ moments }) => moments.length > 1)) {
      const full = pagesOfRows(moments[0]?.tree ?? START).find(({ rows }) => rows.includes(id));
      expect(full?.rows).toHaveLength(ROOM + 1);
      for (const name of [`${id} is in`, `${id} cuts`, `${id} is done`]) {
        for (const picture of formsOf(at(shotOf(name)))) {
          expect(brightIn("row", picture), name).toEqual(full?.rows);
        }
      }
      for (const picture of formsOf(at(shotOf(`${id} is done`)))) {
        expect(brightIn("sign", picture)).toEqual([moments[1]?.number]);
      }
    }
  });

  it("is on all signs of the full page, and then only on the sign that goes up", () => {
    const signs = sorted(allSigns(LAST.before));
    const cases: readonly (readonly [shot: string, bright: readonly number[]])[] = [
      ["signs are full", signs],
      ["question", sorted([...signs, LAST.moments[1]?.number ?? Number.NaN])],
      ["middle sign", [40]],
      ["cut signs", [40]],
      ["higher", [40]],
    ];
    for (const [name, bright] of cases) {
      for (const picture of formsOf(at(shotOf(name)))) {
        expect(brightIn("sign", picture), name).toEqual(bright);
        expect(brightIn("row", picture), name).toEqual([]);
      }
    }
  });

  it("is on no part when the person can pick a row, also if the step does not play", () => {
    const start = found(scene.steps.at(-1), "last step").start;
    const { params: values } = scene.frame(start, {});
    for (const picture of formsOf(values as SplitParams)) {
      expect([...brightIn("row", picture), ...brightIn("sign", picture)]).toEqual([]);
    }
  });

  test.prop([params, pick])("is on the way to the row that the person picked", (p, person) => {
    const { picked, read } = model({ ...p, pick: person });
    const { id } = found(PILOTS[person - 1], "pilot");
    expect(picked).toEqual(pilotWith(id));
    const way = pathTo(FINAL, id);
    expect(way).toHaveLength(read);
    for (const picture of formsOf({ ...p, pick: person })) {
      expect(brightIn("row", picture)).toEqual([id]);
      const signs = way.flatMap((page) => (page.kind === "signs" ? page.signs : []));
      expect(brightIn("sign", picture)).toEqual(sorted(signs));
      // One line for each step down.
      const own = picture.lines.filter(({ tone }) => typeof tone === "object" && tone.k === 1);
      expect(own.map(({ key }) => key).sort()).toEqual(
        way
          .slice(1)
          .map(({ key }) => `link ${key}`)
          .sort(),
      );
    }
  });
});

describe("a click area", () => {
  test.prop([params])("lies on each row, and a second click takes the mark away", (p) => {
    for (const picture of formsOf(p)) {
      const rows = kindOf("row", surfacesOf(picture));
      const ids = picture.areas.map(({ label }) => Number(/\d+/.exec(label)?.[0]));
      expect(sorted(ids)).toEqual(expect.arrayContaining(numbersOf(rows)));
      for (const { number, left, right, top, bottom } of rows) {
        const { name } = pilotWith(number);
        const own = found(
          picture.areas.find(({ label }) => label === `Look for pilot ${number}, ${name}`),
          `area for ${number}`,
        );
        expect(sidesOfPlaces(own.corners)).toEqual({ left, right, top, bottom });
        const place = PILOTS.findIndex(({ id }) => id === number) + 1;
        expect(own.pressed).toBe(place === p.pick);
        expect(own.set).toEqual({ pick: own.pressed ? 0 : place });
      }
    }
  });

  test.prop([pick])("changes the picture", (person) => {
    const [before, after] = [at(END), at(END, { pick: person })].map(formsOf);
    before?.forEach((picture, form) => {
      expect(after?.[form]?.surfaces).not.toEqual(picture.surfaces);
    });
  });
});

describe("the picture", () => {
  test.prop([params])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  it("shows the same in both forms, in each shot", () => {
    for (const i of SHOTS) {
      const [wide, tall] = formsOf(at(i)).map((picture) => ({
        surfaces: surfacesOf(picture).map(({ key, light, strength }) => [key, light, strength]),
        lines: picture.lines.map(({ key, tone }) => [key, tone]),
        areas: picture.areas.map(({ key, label, pressed, set }) => [key, label, pressed, set]),
        // A note has one line in the wide form, and a line for each sentence in the tall form.
        text: labelsOf(picture).map(wordsOf).join(" "),
      }));
      expect(tall).toEqual(wide);
    }
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = JSON.stringify(model(p));
    model(other);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });

  test.prop([params])("has one name for each part", (p) => {
    for (const { surfaces, lines, dots, labels, moving } of formsOf(p)) {
      for (const list of [surfaces, lines, dots, labels, moving?.surfaces, moving?.labels]) {
        const keys = (list ?? []).map(({ key }) => key);
        expect(new Set(keys).size).toBe(keys.length);
      }
    }
  });

  it("never jumps: in one step, no part goes more than a small part of its way", () => {
    /** The numbers of each part. The first one is the strength: 0 if the part does not show. */
    const numbersIn = (picture: Picture): Map<string, readonly number[]> =>
      new Map([
        ...surfacesOf(picture).map((surface): [string, number[]] => {
          const { left, right, top, bottom } = sidesOf(surface);
          return [surface.key, [surface.strength, surface.light, left, right, top, bottom]];
        }),
        ...labelsOf(picture).map(({ key, at: [x, y], size, strength }): [string, number[]] => [
          `text ${key}`,
          [strength, size, x, y],
        ]),
        ...picture.lines.map(({ key, points, strength }): [string, number[]] => [
          key,
          [strength, ...(points[0] ?? []), ...(points.at(-1) ?? [])],
        ]),
      ]);
    /** The new part starts on another one of the same color, so nobody sees its first moment. */
    const isHidden = (key: string, before: Picture, after: Picture): boolean => {
      const own = after.surfaces.find((surface) => surface.key === key);
      return before.surfaces.some(
        (other) => other.tone === own?.tone && isIn(sidesOf(own), roomIn(sidesOf(other))),
      );
    };
    const roomIn = ({ left, right, top, bottom }: Sides): Sides => ({
      left: left - 0.1,
      right: right + 0.1,
      top: top - 0.1,
      bottom: bottom + 0.1,
    });
    for (const [i, motion] of MOTIONS.entries()) {
      for (const form of [0, 1]) {
        const pictures = motion.map((forms) => found(forms[form], "form"));
        const steps = pictures.map(numbersIn);
        const [first, second] = [found(pictures[0], "start"), found(pictures[1], "step")];
        for (const key of new Set(steps.flatMap((step) => [...step.keys()]))) {
          // One page of signs changes into two halves. The test about the two halves looks at this moment.
          const isCut = i + 1 === shotOf("cut signs") && key.startsWith("page ");
          const shown = steps
            .slice(isCut ? 1 : 0)
            .filter((step) => step.has(key))
            .map((step) => step.get(key) ?? []);
          const isNew = !steps[0]?.has(key);
          const strengths = steps.map((step) => step.get(key)?.[0] ?? 0);
          const tracks = [
            isNew && isHidden(key, first, second) ? strengths.slice(1) : strengths,
            ...(shown[0] ?? []).slice(1).map((_, n) => shown.map((own) => own[n + 1] ?? 0)),
          ];
          for (const track of tracks) {
            const way = Math.max(...track) - Math.min(...track);
            const most = Math.max(
              0,
              ...track.slice(1).map((value, n) => Math.abs(value - (track[n] ?? 0))),
            );
            // The ink on a surface changes from light to dark in one moment, and it is a little stronger then.
            if (most > 0.13 * way + 0.061) {
              expect.fail(`"${key}" jumps after shot ${i}: ${most} of ${way}.`);
            }
          }
        }
      }
    }
  });

  it("has no page of signs that lies on another one, so a cut does not change their light", () => {
    let count = 0;
    for (const { surfaces } of MOTIONS.flat(2)) {
      const pages = surfaces.filter(({ key }) => key.startsWith("page ")).map(sidesOf);
      count = Math.max(count, pages.length);
      expect(pages.some((page, n) => pages.slice(n + 1).some((other) => meet(page, other)))).toBe(
        false,
      );
    }
    expect(count).toBe(floorsOf(FINAL).flat().length);
  });

  it("cuts a page of signs into two halves that look like the whole page at first", () => {
    const start = shotOf("cut signs") - 1;
    const pagesIn = (picture: Picture) =>
      picture.surfaces.filter(({ key }) => key.startsWith("page "));
    formsOf(at(start)).forEach((before, form) => {
      const after = found(formsOf(at(start + 1e-6))[form], "form");
      const whole = sidesOf(found(pagesIn(before)[0], "page"));
      const cut = middleOf(sidesOf(named(before.surfaces, `sign ${MIDDLE}`)));
      const halves = pagesIn(after)
        .filter((page) => meet(sidesOf(page), whole))
        .sort((a, b) => sidesOf(a).left - sidesOf(b).left);
      expect(halves).toHaveLength(2);
      const [left, right] = halves.map(sidesOf);
      expectClose(left?.left ?? Number.NaN, whole.left, 1e-6);
      expectClose(left?.right ?? Number.NaN, cut, 1e-6);
      expectClose(right?.left ?? Number.NaN, cut, 1e-6);
      expectClose(right?.right ?? Number.NaN, whole.right, 1e-6);
      // At the cut, both halves have straight corners.
      for (const { outline } of halves) {
        const edge = outline.filter(([x]) => Math.abs(x - cut) < 1e-3).map(([, y]) => y);
        expectClose(Math.min(...edge), whole.top, 1e-6);
        expectClose(Math.max(...edge), whole.bottom, 1e-6);
      }
    });
  });

  test.prop([params])("has the color of the answer only on the number of pages", (p) => {
    for (const picture of formsOf(p)) {
      const others = { ...picture, labels: picture.labels.filter(({ key }) => key !== "answer") };
      expect(JSON.stringify(others)).not.toContain('"answer"');
    }
  });

  it("has the answer from the shot with the way on, and it is the number of pages to read", () => {
    for (const i of SHOTS) {
      for (const { labels } of formsOf(at(i))) {
        const answer = labels.filter(({ key }) => key === "answer");
        expect(answer).toHaveLength(i >= shotOf("way") ? 1 : 0);
        for (const text of answer) {
          expect(wordsOf(text)).toBe(`${pathTo(FINAL, LAST.id).length}`);
          expect(text.parts.map(({ tone }) => tone)).toEqual(["answer"]);
        }
      }
    }
  });
});

describe("the words", () => {
  const noteIn = (name: string): string =>
    formsOf(at(shotOf(name)))
      .map((picture) =>
        picture.labels
          .filter(({ key }) => key.startsWith("note "))
          .map(wordsOf)
          .join(" "),
      )
      .filter((text, i, texts) => texts.indexOf(text) === i)
      .join(" / ");

  it("in the notes have the true numbers", () => {
    const [sign] = allSigns(FIRST.moments.at(-1)?.tree ?? START);
    expect(noteIn(`${FIRST.id} is done`)).toBe(
      `Row ${sign} stays below. The sign only repeats its number.`,
    );
    const pages = [LAST.before, FINAL].map((tree) => pathTo(tree, LAST.id).length);
    expect(noteIn("higher")).toContain(`you now read ${pages[1]} pages, not ${pages[0]}.`);
    expect(noteIn("60 comes")).toBe("60 is more than 40, so it goes right.");
    expect(noteIn("25 is in")).toBe("The rows stay in the order of their numbers.");
    expect(noteIn("signs have a page")).toBe(`It has room for ${ROOM} signs.`);
    expect(allSigns(LAST.before)).toHaveLength(ROOM);
    expect(noteIn("signs are full")).toBe(`It has ${ROOM} signs and no free place.`);
    expect(noteIn(`${LAST.id} comes`)).toBe("55 is between 40 and 70.");
    expect(noteIn("cut signs")).toBe("Row 40 is still in its page. So no data is lost.");
    expect(MIDDLE).toBe(40);
  });

  it("are never covered by a row or a page", () => {
    let count = 0;
    for (const [i, motion] of MOTIONS.entries()) {
      for (const picture of motion.flat()) {
        const notes = picture.labels.filter(({ key }) => /^(note|answer)/.test(key));
        count += notes.length;
        for (const note of notes.map((text) => sidesOfText(text))) {
          const over = surfacesOf(picture).find((surface) => meet(sidesOf(surface), note));
          expect(over?.key, `after shot ${i}`).toBeUndefined();
        }
      }
    }
    expect(count).toBeGreaterThan(10 * PARTS);
  });

  it("beside the first sign say what is on each side", () => {
    for (const picture of formsOf(at(shotOf(`${FIRST.id} is done`)))) {
      const [less, more] = ["less", "more"].map((key) => sidesOfText(named(picture.labels, key)));
      expect([textOf(picture, "less"), textOf(picture, "more")]).toEqual([
        "less than 40",
        "40 or more",
      ]);
      const [sign] = kindOf("sign", picture.surfaces);
      expect(less?.right).toBeLessThan((sign?.left ?? Number.NaN) - 0.5);
      expect(more?.left).toBeGreaterThan((sign?.right ?? Number.NaN) + 0.5);
      for (const hole of picture.surfaces.filter(({ key }) => key.startsWith("hole "))) {
        expect(more?.right).toBeLessThan(sidesOf(hole).left);
      }
    }
  });

  it("give the rule for the question, and the picture gives no hint", () => {
    expect(noteIn("question")).toBe("Each half must get the same number of signs.");
    const [left, right] = FINAL.kind === "signs" ? FINAL.pages.map(allSigns) : [];
    expect(left).toHaveLength(right?.length ?? 0);
    for (const { surfaces } of formsOf(at(shotOf("question")))) {
      const signs = kindOf("sign", surfaces);
      expect(signs).toHaveLength(ROOM + 1);
      for (const key of ["top", "bottom", "light"] as const) {
        expect(new Set(signs.map((sign) => sign[key])).size).toBe(1);
      }
    }
  });
});

describe("the captions", () => {
  const TIMES = Array.from({ length: Math.ceil(scene.duration * 10) }, (_, i) => i / 10);
  const FRAMES = TIMES.map((t) => {
    const { params: values, caption } = scene.frame(t, {});
    return { caption, params: values as SplitParams };
  });
  const shotsWith = (caption: string): number[] =>
    FRAMES.filter((frame) => frame.caption === caption).map((frame) => frame.params.shot);

  it("name the row that comes", () => {
    for (const [{ id }, caption] of [
      [FIRST, "Eli comes, but the page is full."],
      [LAST, "Nia comes. The page for 55 is full."],
    ] as const) {
      expect(caption.startsWith(pilotWith(id).name)).toBe(true);
      const shots = shotsWith(caption);
      expect(shots).toContain(shotOf(`${id} comes`));
      expect(shots.every((i) => i >= shotOf(`${id} comes`) - 1 && i <= shotOf(`${id} is in`))).toBe(
        true,
      );
    }
  });

  it("count the signs and the pages of the picture", () => {
    const [i] = shotsWith(`${ROOM + 1} signs, but room for only ${ROOM}.`);
    expect(i).toBe(shotOf(`${LAST.id} is done`));
    expect(signsAt(i ?? 0)).toHaveLength(ROOM + 1);
    expect(shotsWith(`Read ${pathTo(FINAL, LAST.id).length} pages to find any row.`)).toContain(
      shotOf("way"),
    );
  });

  test.prop([fc.integer({ min: 1, max: 99 })])("say if the answer is right", (guess) => {
    const caption = guess === MIDDLE ? /^Yes, 40\. / : new RegExp(`^Not ${guess}\\. .* is 40\\.$`);
    for (const name of ["middle sign", "cut signs"]) {
      const t = found(
        TIMES.find((_, n) => (FRAMES[n]?.params.shot ?? 0) >= shotOf(name)),
        name,
      );
      expect(scene.frame(t, { guess }).caption).toMatch(caption);
    }
  });

  test.prop([pick])("say who the person picked", (person) => {
    const { id, name } = found(PILOTS[person - 1], "pilot");
    const { caption } = scene.frame(scene.duration, { pick: person });
    expect(caption).toBe(`Pilot ${id} is ${name}: ${pathTo(FINAL, id).length} pages.`);
  });

  it("without an answer say the sign that goes up", () => {
    expect(shotsWith("The middle sign goes up: 40.")).toContain(shotOf("cut signs"));
  });
});

describe("the steps", () => {
  it("go through all shots, and never back", () => {
    const shots = Array.from(
      { length: Math.ceil(scene.duration * 20) + 1 },
      (_, i) => (scene.frame(Math.min(i / 20, scene.duration), {}).params as SplitParams).shot,
    );
    expect(shots[0]).toBe(0);
    expect(shots.at(-1)).toBe(END);
    shots.forEach((value, i) => {
      expect(value).toBeGreaterThanOrEqual(shots[i - 1] ?? 0);
    });
  });

  it("stop only at a whole shot", () => {
    for (const { start, end } of scene.steps) {
      for (const t of [start, end]) {
        const { shot: value } = scene.frame(t, {}).params as SplitParams;
        expectClose(value, Math.round(value));
      }
    }
  });
});
