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
import { ANSWERS, model, START as OWN, type SearchParams, shotOf, type Tone } from "./math";
import { LARGER } from "./math/draw";
import { FILM, THREE } from "./math/film";
import {
  ALL,
  bestWay,
  type Cards,
  cutsFor,
  cutsOf,
  keyOf,
  ordersFor,
  rowsOf,
  SETS,
  searchIn,
  setsIn,
  smallestFirst,
  type Way,
} from "./math/search";
import { join, joinAll, TABLE_IDS, type TableId, WEEKS, type Week } from "./math/tables";
import { scene } from "./scene";
import { tones } from "./symbols";

const START: SearchParams = { shot: 0, says: 0, ...OWN };
const at = (shot: string): SearchParams => ({ ...START, shot: shotOf(shot) });
const own = (week: number, card: number): SearchParams => ({ ...at("try"), week, card });
type Picture = Drawing<Tone>;
const formsOf = (p: SearchParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

/** For each week and each set: the rows of its join, and the fewest rows that its joins make. Written by hand. */
const HAND = {
  "speaks flies": [
    [9, 9],
    [8, 8],
    [6, 6],
  ],
  "speaks stops": [
    [18, 18],
    [14, 14],
    [18, 18],
  ],
  "speaks hotels": [
    [30, 30],
    [21, 21],
    [24, 24],
  ],
  "flies stops": [
    [3, 3],
    [4, 4],
    [5, 5],
  ],
  "flies hotels": [
    [30, 30],
    [18, 18],
    [12, 12],
  ],
  "stops hotels": [
    [4, 4],
    [3, 3],
    [6, 6],
  ],
  "speaks flies stops": [
    [5, 8],
    [2, 6],
    [11, 16],
  ],
  "speaks flies hotels": [
    [45, 54],
    [24, 32],
    [24, 30],
  ],
  "speaks stops hotels": [
    [24, 28],
    [21, 24],
    [36, 42],
  ],
  "flies stops hotels": [
    [4, 7],
    [6, 9],
    [10, 15],
  ],
  "speaks flies stops hotels": [
    [4, 11],
    [3, 9],
    [22, 34],
  ],
} as const satisfies Record<string, readonly (readonly [rows: number, fewest: number])[]>;
type Larger = keyof typeof HAND;
const KEYS = Object.keys(HAND) as readonly Larger[];
const handOf = (key: string, week: number): readonly [rows: number, fewest: number] =>
  HAND[key as Larger]?.[week] ?? [0, 0];
/** The best order of each week, and the order that always takes the smallest join next. */
const BEST = [
  {
    cut: ["speaks", "flies stops hotels"],
    sets: ["flies stops hotels", "flies stops"],
    short: 11,
  },
  { cut: ["speaks flies stops", "hotels"], sets: ["speaks flies stops", "flies stops"], short: 12 },
  { cut: ["speaks flies", "stops hotels"], sets: ["speaks flies", "stops hotels"], short: 37 },
] as const;
const TOGETHER = (set: readonly TableId[]) => TABLE_IDS.filter((table) => set.includes(table));

/** All orders of a set, one by one: the rows of their joins. The other way to find the best one. */
function allOrders(week: Week, set: readonly TableId[]): readonly number[] {
  if (set.length === 1) {
    return [0];
  }
  const rows = joinAll(week, set).length;
  const orders: number[] = [];
  for (let mask = 1; mask < 2 ** set.length - 1; mask += 2) {
    const [a, b] = [1, 0].map((bit) => set.filter((_, i) => ((mask >> i) & 1) === bit)) as [
      TableId[],
      TableId[],
    ];
    for (const one of allOrders(week, a)) {
      orders.push(...allOrders(week, b).map((other) => rows + one + other));
    }
  }
  return orders;
}

const few = (most: number) => fc.integer({ min: 1, max: most });
const pairs = fc.uniqueArray(fc.tuple(few(3), few(3)), {
  maxLength: 5,
  selector: ([a, b]) => 10 * a + b,
});
const weeks: fc.Arbitrary<Week> = fc
  .tuple(pairs, pairs, pairs, pairs)
  .map(([speaks, flies, stops, hotels]) => ({
    speaks: speaks.map(([language, id]) => ({ language, id })),
    flies: flies.map(([id, code]) => ({ id, code })),
    stops: stops.map(([code, city]) => ({ code, city })),
    hotels: hotels.map(([city, hotel]) => ({ city, hotel })),
  }));

describe("the tables", () => {
  it("have the rows of the scene before in the first week, and no row two times", () => {
    const [first] = WEEKS;
    expect(first.speaks.map(({ language, id }) => `${language} ${id}`)).toEqual([
      "Danish 10",
      "English 10",
      "Polish 10",
      "Spanish 20",
      "Spanish 30",
      "English 50",
    ]);
    expect(first.flies.map(({ id, code }) => `${id} ${code}`)).toEqual([
      "10 OS1",
      "10 OS2",
      "20 LM7",
      "40 OS1",
      "50 KV3",
      "50 KV4",
    ]);
    expect(first.stops.map(({ code, city }) => `${code} ${city}`)).toEqual([
      "OS2 Riga",
      "LM7 Quito",
      "KV4 Rome",
    ]);
    for (const week of WEEKS) {
      for (const table of TABLE_IDS) {
        const rows = week[table].map((row) => JSON.stringify(row));
        expect(new Set(rows).size).toBe(rows.length);
      }
    }
  });

  test.prop([weeks])("a join has each pair of rows with equal values, one time", (week) => {
    // The tables side by side share one column. The others share none, so each row meets each row.
    const equal = [
      ["speaks", "flies", "id"],
      ["flies", "stops", "code"],
      ["stops", "hotels", "city"],
    ] as const;
    for (const [a, b, column] of equal) {
      let count = 0;
      for (const left of week[a]) {
        for (const right of week[b]) {
          count += left[column] === right[column] ? 1 : 0;
        }
      }
      expect(join(week[a], week[b])).toHaveLength(count);
    }
    expect(join(week.speaks, week.stops)).toHaveLength(week.speaks.length * week.stops.length);
    // Each order of the joins gives the same rows.
    const words = (rows: readonly object[]) =>
      rows.map((row) => JSON.stringify(Object.entries(row).toSorted())).toSorted();
    const [s, f, p, h] = TABLE_IDS.map((table) => week[table]) as [
      Week["speaks"],
      Week["flies"],
      Week["stops"],
      Week["hotels"],
    ];
    const rows = words(joinAll(week, TABLE_IDS));
    expect(words(join(s, join(f, join(p, h))))).toEqual(rows);
    expect(words(join(join(s, p), join(f, h)))).toEqual(rows);
    expect(words(join(join(h, s), join(p, f)))).toEqual(rows);
  });
});

describe("the search", () => {
  it("has one card for each set, and each cut one time", () => {
    expect(SETS.map(keyOf)).toEqual([...TABLE_IDS, ...KEYS]);
    expect(LARGER).toEqual(KEYS);
    expect(ALL).toBe(keyOf(TABLE_IDS));
    for (const set of SETS) {
      const cuts = cutsOf(set);
      expect(cuts).toHaveLength(2 ** (set.length - 1) - 1);
      expect(new Set(cuts.map(([a]) => keyOf(a))).size).toBe(cuts.length);
      for (const [a, b] of cuts) {
        expect(a.length * b.length).toBeGreaterThan(0);
        expect(a.length + b.length).toBe(set.length);
        expect(keyOf(TOGETHER([...a, ...b]))).toBe(keyOf(set));
      }
    }
  });

  it("has the numbers of the example", () => {
    WEEKS.forEach((week, i) => {
      const cards = searchIn(week);
      for (const key of KEYS) {
        const { rows, fewest } = cards.get(key) ?? {};
        expect([rows, fewest], `${key} ${i}`).toEqual(handOf(key, i));
      }
      const best = BEST[i] ?? BEST[0];
      const way = bestWay(cards, ALL);
      expect(way.parts?.map(({ key }) => key)).toEqual(best.cut);
      expect(setsIn(way).filter((key) => key !== ALL && key.includes(" "))).toEqual(best.sets);
      expect(rowsOf(smallestFirst(cards))).toBe(best.short);
    });
  });

  test.prop([weeks])("finds the same as all orders, one by one", (week) => {
    const cards = searchIn(week);
    for (const set of SETS) {
      const orders = allOrders(week, set);
      expect(orders).toHaveLength(ordersFor(set.length));
      expect(cards.get(keyOf(set))?.fewest).toBe(Math.min(...orders));
      const way = bestWay(cards, keyOf(set));
      expect(rowsOf(way)).toBe(Math.min(...orders));
      expect(setsIn(way)).toHaveLength(2 * set.length - 1);
    }
    const short = smallestFirst(cards);
    expect(allOrders(week, TABLE_IDS)).toContain(rowsOf(short));
    expect(short.key).toBe(ALL);
    // It begins with the smallest pair.
    const small = Math.min(...KEYS.slice(0, 6).map((key) => cards.get(key)?.rows ?? 0));
    expect(
      setsIn(short).some((key) => key.split(" ").length === 2 && cards.get(key)?.rows === small),
    ).toBe(true);
  });

  it("counts the orders and the cuts", () => {
    // An order for one table more: the new table joins each table or join that is there.
    const orders = (n: number): number => {
      let count = 1;
      for (let tables = 3; tables <= n; tables += 1) {
        count *= tables - 1 + (tables - 2);
      }
      return count;
    };
    const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);
    const cuts = (n: number): number =>
      Array.from({ length: n - 1 }, (_, i) => i + 2).reduce(
        (sum, k) => sum + choose(n, k) * (2 ** (k - 1) - 1),
        0,
      );
    for (let n = 2; n <= 12; n += 1) {
      expect([ordersFor(n), cutsFor(n)]).toEqual([orders(n), cuts(n)]);
    }
    expect([4, 6, 8, 10].map((n) => [ordersFor(n), cutsFor(n)])).toEqual([
      [15, 25],
      [945, 301],
      [135_135, 3025],
      [34_459_425, 28_501],
    ]);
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
type Sides = ReturnType<typeof boxOf>;
const isInside = (inner: Sides, outer: Sides): boolean =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;
const apart = (a: Sides, b: Sides): boolean =>
  a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const around = (picture: Picture, key: string): readonly string[] =>
  picture.lines
    .filter((line) => line.strength > 0 && line.key.startsWith(`${key} `))
    .map((line) => line.key.slice(key.length + 1));

/** The cards of a picture: only the ones in `there`, with a number for the ones in `known`. */
function expectCards(
  picture: Picture,
  week: number,
  there: readonly string[],
  known: readonly string[],
  about: string,
): void {
  const all = [...TABLE_IDS, ...there];
  const cards = picture.surfaces.filter(({ key }) => key.startsWith("card "));
  expect(cards.map(({ key }) => key.slice(5)).toSorted(), about).toEqual(all.toSorted());
  const boxes = all.map((key) => [key, boxOf(picture, `card ${key}`)] as const);
  for (const [key, box] of boxes) {
    const { length } = key.split(" ");
    for (const [other, second] of boxes) {
      const more = other.split(" ").length;
      if (key !== other) {
        expect(apart(box, second), `${key} and ${other}`).toBe(true);
      }
      // A set with more tables is higher.
      expect(Math.sign(box.top - second.top)).toBe(Math.sign(more - length));
    }
    const names =
      length === 1 ? [`name ${key}`] : key.split(" ").map((one) => `name ${key} ${one}`);
    expect(names.map((name) => textOf(picture, name))).toEqual(key.split(" "));
    const number = textOf(picture, `number ${key}`);
    expect(number, `${about}: ${key}`).toBe(
      known.includes(key) || (length === 1 && known.length > 0)
        ? `${handOf(key, week)[1]}`
        : undefined,
    );
    const texts = [...names, ...(number === undefined ? [] : [`number ${key}`])];
    for (const text of texts) {
      expect(isInside(boundsIn(picture, text), box), `${about}: ${text}`).toBe(true);
    }
    // The ink stands out from the card.
    expect(new Set(texts.map((text) => toneOf(picture, text)))).toEqual(
      new Set([isBright(picture, `card ${key}`) ? "dark" : "text"]),
    );
  }
}

/** The list of the cuts of a set, and the best cut if the search has found it. */
function expectList(
  picture: Picture,
  id: string,
  {
    key,
    week,
    isFound,
    isPast = false,
  }: {
    readonly key: string;
    readonly week: number;
    readonly isFound: boolean;
    /** The film looks back at another card, so nothing points from the list to the cards. */
    readonly isPast?: boolean;
  },
): void {
  const tables = key.split(" ") as TableId[];
  const [rows, fewest] = handOf(key, week);
  const cuts = cutsOf(tables).map((both) => both.map(keyOf) as [string, string]);
  const found: string[] = [];
  let last = Number.NEGATIVE_INFINITY;
  for (const [i, [a, b]] of cuts.entries()) {
    const [first, second] = [
      boxOf(picture, `${id} ${i} first`),
      boxOf(picture, `${id} ${i} second`),
    ];
    expect(first.top).toBeGreaterThan(last);
    last = first.bottom;
    expect(second.left).toBeGreaterThan(first.right);
    expect(second.top).toBe(first.top);
    expect([
      textOf(picture, `${id} ${i} first name`),
      textOf(picture, `${id} ${i} second name`),
    ]).toEqual([a, b]);
    expect(isInside(boundsIn(picture, `${id} ${i} first name`), first)).toBe(true);
    expect(isInside(boundsIn(picture, `${id} ${i} second name`), second)).toBe(true);
    const before = [a, b].map((part) => handOf(part, week)[1]);
    const all = (before[0] ?? 0) + (before[1] ?? 0) + rows;
    expect(textOf(picture, `${id} ${i} sum`)).toBe(`${before.join(" + ")} + ${rows}`);
    expect(textOf(picture, `${id} ${i} all`)).toBe(`${all}`);
    const sum = boundsIn(picture, `${id} ${i} sum`);
    expect(sum.left).toBeGreaterThan(second.right + 0.5);
    expect(boundsIn(picture, `${id} ${i} all`).left).toBeGreaterThan(sum.right + 1);
    const isBest = isFound && all === fewest;
    const parts = ["first", "second"].map((part) => isBright(picture, `${id} ${i} ${part}`));
    expect(parts).toEqual([isBest, isBest]);
    const tones = ["first name", "second name", "sum", "all"].map((part) =>
      toneOf(picture, `${id} ${i} ${part}`),
    );
    expect(tones).toEqual(
      isBest
        ? ["dark", "dark", "text", "answer"]
        : isFound
          ? ["muted", "muted", "muted", "muted"]
          : ["text", "text", "text", "text"],
    );
    if (isBest) {
      found.push(a, b);
    }
  }
  expect(textOf(picture, `${id} ${cuts.length} all`)).toBeUndefined();
  expect(textOf(picture, `head ${id}`)).toBe(
    { 1: "its only cut", 3: "its three cuts", 7: "cuts of all four tables" }[cuts.length],
  );
  const heads = ["sum", "all", "later"].map((end) => textOf(picture, `head ${id} ${end}`));
  expect(heads.slice(0, 2)).toEqual(["two parts + join", "in all"]);
  expect(heads[2]).toBe(textOf(picture, `${id} 0 later`) === undefined ? undefined : "with hotels");
  // The parts of the best cut are marked among the cards, and the set itself has another line.
  expect(around(picture, "points")).toEqual(
    [...TABLE_IDS, ...KEYS].filter((one) => !isPast && found.includes(one)),
  );
  expect(around(picture, "looks")).toEqual([isPast ? THREE : key]);
  for (const part of ["sum", "all"]) {
    const [head, cell] = [`head ${id} ${part}`, `${id} 0 ${part}`].map((one) =>
      boundsIn(picture, one),
    );
    expect(Math.abs((head?.right ?? 99) - (cell?.right ?? 0))).toBeLessThan(1);
  }
}

/** An order as boxes in boxes: each join has a line around its two parts, and its rows. */
function expectOrder(picture: Picture, id: string, way: Way, week: number, title: string): void {
  const lineOf = (key: string): Sides => {
    const line = picture.lines.find((one) => one.key === `${id} around ${key}`);
    expect(line?.strength).toBe(1);
    return boundsOf(line?.points ?? []);
  };
  const check = (one: Way): Sides => {
    if (one.parts === null) {
      const box = boxOf(picture, `${id} ${one.key}`);
      expect(textOf(picture, `${id} ${one.key} name`)).toBe(one.key);
      expect(isInside(boundsIn(picture, `${id} ${one.key} name`), box)).toBe(true);
      return box;
    }
    const outer = lineOf(one.key);
    const [first, second] = one.parts.map(check) as [Sides, Sides];
    const number = boundsIn(picture, `${id} join ${one.key}`);
    expect(textOf(picture, `${id} join ${one.key}`)).toBe(`${handOf(one.key, week)[0]}`);
    for (const inner of [first, second, number]) {
      expect(isInside(inner, outer), one.key).toBe(true);
      // There is room between the line and what it goes around.
      expect(inner.top - outer.top, one.key).toBeGreaterThan(0.3);
      expect(outer.bottom - inner.bottom, one.key).toBeGreaterThan(0.3);
    }
    expect(first.right).toBeLessThan(second.left);
    expect(second.right).toBeLessThan(number.left);
    return outer;
  };
  const right = check(way).right;
  expect(textOf(picture, `${id} head`)).toBe(title);
  expect(textOf(picture, `${id} unit`)).toBe("in all");
  expect(boundsIn(picture, `${id} total`).left).toBeGreaterThan(right);
}

const PAIRS = KEYS.slice(0, 6);
const THREES = KEYS.slice(0, 10);
/** The film at each rest: the cards, the ones with a number, the list, and the order. */
const rests: Readonly<
  Record<
    string,
    {
      readonly cards: readonly string[];
      readonly known?: readonly string[];
      readonly list?: string;
      readonly isFound?: true;
      readonly later?: true;
      readonly order?: "one" | "two" | "best";
      readonly work?: number;
      readonly isPast?: true;
    }
  >
> = {
  start: { cards: [] },
  one: { cards: [], order: "one" },
  many: { cards: [], order: "two" },
  pairs: { cards: PAIRS },
  three: { cards: [...PAIRS, THREE], known: PAIRS, list: THREE },
  ask: { cards: [...PAIRS, THREE], known: PAIRS, list: THREE },
  said: { cards: [...PAIRS, THREE], known: PAIRS, list: THREE, later: true },
  keep: { cards: [...PAIRS, THREE], list: THREE, isFound: true },
  threes: { cards: THREES },
  all: { cards: KEYS, known: THREES, list: ALL },
  won: { cards: KEYS, list: ALL, isFound: true, order: "best" },
  unused: { cards: KEYS, list: ALL, isFound: true, order: "best", isPast: true },
  four: { cards: KEYS, order: "best", work: 1 },
  ten: { cards: KEYS, order: "best", work: 4 },
  sorted: { cards: KEYS, order: "best", work: 4 },
};
const everyState = WEEKS.flatMap((_, week) => KEYS.map((__, card) => ({ week, card })));
const searches: readonly Cards[] = WEEKS.map(searchIn);
const searchOf = (week: number): Cards => searches[week] ?? new Map();
/** The order of the first moment: one table after the other. */
const IN_LINE: Way = {
  key: ALL,
  rows: 4,
  parts: [
    {
      key: THREE,
      rows: 5,
      parts: [
        {
          key: "speaks flies",
          rows: 9,
          parts: [
            { key: "speaks", parts: null },
            { key: "flies", parts: null },
          ],
        },
        { key: "stops", parts: null },
      ],
    },
    { key: "hotels", parts: null },
  ],
};

/** Another order: two pairs first. */
const TWO_PAIRS: Way = {
  key: ALL,
  rows: 4,
  parts: [
    {
      key: "speaks flies",
      rows: 9,
      parts: [
        { key: "speaks", parts: null },
        { key: "flies", parts: null },
      ],
    },
    {
      key: "stops hotels",
      rows: 4,
      parts: [
        { key: "stops", parts: null },
        { key: "hotels", parts: null },
      ],
    },
  ],
};

describe("the picture", () => {
  it("has the right cards, cuts and numbers at each rest of the film", () => {
    expect([...Object.keys(rests), "try"]).toEqual(FILM.names);
    for (const [name, now] of Object.entries(rests)) {
      for (const picture of formsOf(at(name))) {
        expectCards(picture, 0, now.cards, now.known ?? now.cards, name);
        const bright = picture.surfaces
          .filter(({ key }) => key.startsWith("card ") && isBright(picture, key))
          .map(({ key }) => key.slice(5));
        expect(bright, name).toEqual(
          now.order === "best" ? [...TABLE_IDS, "flies stops", "flies stops hotels", ALL] : [],
        );
        if (now.list === undefined) {
          expect(labelsOf(picture).some(({ key }) => key.startsWith("head "))).toBe(false);
          expect([...around(picture, "points"), ...around(picture, "looks")]).toEqual([]);
        } else {
          expectList(picture, now.list === ALL ? "all" : "three", {
            key: now.list,
            week: 0,
            isFound: now.isFound === true,
            isPast: now.isPast === true,
          });
          const later = [0, 1, 2].map((i) =>
            textOf(picture, `${now.list === ALL ? "all" : "three"} ${i} later`),
          );
          expect(later).toEqual(
            now.later === true ? ["+ 4 = 12", "+ 4 = 18", "+ 4 = 27"] : Array(3).fill(undefined),
          );
        }
        const orders = ["one", "two", "best"].map((id) => textOf(picture, `${id} total`));
        expect(orders, name).toEqual([
          now.order === "one" || now.order === "two" ? "18" : undefined,
          now.order === "two" ? "17" : undefined,
          now.order === "best" ? "11" : undefined,
        ]);
        if (now.order === "one" || now.order === "two") {
          expectOrder(picture, "one", IN_LINE, 0, "one order");
        }
        if (now.order === "two") {
          expectOrder(picture, "two", TWO_PAIRS, 0, "another order");
        }
        if (now.order === "best") {
          expectOrder(picture, "best", bestWay(searchOf(0), ALL), 0, "the best order");
        }
        const work = [4, 6, 8, 10].map((n) =>
          ["tables", "orders", "cuts"].map((part) => textOf(picture, `work ${n} ${part}`)),
        );
        const heads = ["tables", "orders", "cuts"];
        expect(heads.map((words) => textOf(picture, `work ${words}`))).toEqual(
          now.work === undefined ? heads.map(() => undefined) : heads,
        );
        for (const words of now.work === undefined ? [] : heads) {
          const [head, cell] = [`work ${words}`, `work 4 ${words}`].map((one) =>
            boundsIn(picture, one),
          );
          expect(head?.right).toBeCloseTo(cell?.right ?? 99, 0);
        }
        const right = [
          ["4", "15", "25"],
          ["6", "945", "301"],
          ["8", "135,135", "3,025"],
          ["10", "34,459,425", "28,501"],
        ];
        expect(work).toEqual(
          right.map((line, i) => (i < (now.work ?? 0) ? line : line.map(() => undefined))),
        );
      }
    }
  });

  it("has the right cards, cuts and numbers for each choice of the person", () => {
    for (const { week, card } of everyState) {
      const key = KEYS[card] ?? ALL;
      const way = bestWay(searchOf(week), ALL);
      for (const picture of formsOf(own(week, card))) {
        expectCards(picture, week, KEYS, KEYS, `${week} ${key}`);
        expectList(picture, "all", { key, week, isFound: true });
        expect(around(picture, "looks")).toEqual([key]);
        expectOrder(picture, "best", way, week, "the best order");
        expect(textOf(picture, "best total")).toBe(`${handOf(ALL, week)[1]}`);
        const bright = [...TABLE_IDS, ...KEYS].filter((one) => isBright(picture, `card ${one}`));
        expect(bright.toSorted()).toEqual(
          [...TABLE_IDS, ...(BEST[week]?.sets ?? []), ALL].toSorted(),
        );
        // The list and the order do not touch.
        const end = boundsIn(picture, "best unit");
        expect(apart(end, boundsIn(picture, "head all"))).toBe(true);
        expect(apart(end, boxOf(picture, "all 0 first"))).toBe(true);
      }
    }
  });

  it("has one color for the tables, and one for what belongs together", () => {
    for (const p of [
      ...FILM.names.map(at),
      ...everyState.map(({ week, card }) => own(week, card)),
    ]) {
      for (const { surfaces, lines } of formsOf(p)) {
        for (const { key, tone } of surfaces.filter((one) => !one.key.startsWith("week "))) {
          expect(tone, key).toBe("table");
        }
        for (const { key, tone } of lines) {
          expect(tone, key).toBe(key.startsWith("looks ") ? "text" : "part");
        }
      }
    }
    expect([tones.table, tones.part, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
  });

  it("points at the two parts of a cut when the cut comes", () => {
    for (const [name, key] of [
      ["three", THREE],
      ["all", ALL],
    ] as const) {
      const cuts = cutsOf(key.split(" ") as TableId[]).map((both) => both.map(keyOf));
      const seen: string[] = [];
      for (let shot = shotOf(name) - 1; shot < shotOf(name); shot += 0.01) {
        for (const picture of formsOf({ ...START, shot })) {
          const lines = picture.lines.filter((line) => line.key.startsWith("points "));
          const strong = lines.filter(({ strength }) => strength > 0.95);
          if (strong.length === 2) {
            const now = strong.map((line) => line.key.slice(7));
            const i = cuts.findIndex((both) => now.every((one) => both.includes(one)));
            expect(i).toBeGreaterThanOrEqual(0);
            expect(textOf(picture, `${name} ${i} all`)).toBeDefined();
            expect(textOf(picture, `${name} ${i + 1} all`)).toBeUndefined();
            seen.push(`${i}`);
          }
        }
      }
      expect([...new Set(seen)]).toEqual(cuts.map((_, i) => `${i}`));
    }
  });

  it("has no line around a card that is not there yet", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const { key, strength } of picture.lines) {
          const [, card] = /^(?:points|looks) (.*)$/.exec(key) ?? [];
          if (card !== undefined) {
            expect(strength - strengthOf(picture, `card ${card}`)).toBeLessThan(1e-9);
          }
        }
      }
    }
  });

  it("has cream only for the fewest rows, and for the cuts of ten tables", () => {
    for (const p of [
      ...FILM.names.map(at),
      ...everyState.map(({ week, card }) => own(week, card)),
    ]) {
      for (const picture of formsOf(p)) {
        const cream = shown(picture)
          .filter(({ parts }) => parts.some(({ tone }) => inkOf(tone) === "answer"))
          .map((text) => [text.key, wordsOf(text)] as const);
        for (const [key, words] of cream) {
          expect(key).toMatch(/^(best total|(three|all) \d all|work 10 cuts)$/);
          if (key.endsWith(" all")) {
            const set = key.startsWith("three") ? THREE : (KEYS[p.card] ?? ALL);
            expect(words).toBe(`${handOf(set, p.week)[1]}`);
          }
        }
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
        const keys = cream.map(([key]) => key);
        for (const key of ["best total", "work 10 cuts"]) {
          expect(keys.includes(key)).toBe(textOf(picture, key) !== undefined);
        }
      }
    }
  });

  const shots = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
  const params: fc.Arbitrary<SearchParams> = fc.oneof(
    shots,
    fc.constantFrom(...everyState).map(({ week, card }) => own(week, card)),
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
    const states = everyState.map(({ week, card }) => own(week, card));
    for (const p of [...moments, ...states]) {
      for (const picture of formsOf(p)) {
        expect(textsOnTexts(picture), `shot ${p.shot}, week ${p.week}, card ${p.card}`).toEqual([]);
      }
    }
  });

  it.each([0, 1] as const)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  it("look into a card, or take another week", () => {
    for (const { week, card } of everyState) {
      for (const picture of formsOf(own(week, card))) {
        const { areas } = picture;
        expect(areas.map(({ label, set }) => [label, set])).toEqual([
          ...KEYS.map((key, i) => [`Look into ${key}`, { card: i }]),
          ["week 1", { week: 0 }],
          ["week 2", { week: 1 }],
          ["week 3", { week: 2 }],
        ]);
        const pressed = areas.filter((area) => area.pressed).map(({ set }) => set);
        const isMine = [card !== OWN.card, week !== OWN.week];
        expect(pressed).toEqual([{ card }, { week }].filter((_, i) => isMine[i]));
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
        for (const [name, value] of areas.flatMap(({ set }) => Object.entries(set ?? {}))) {
          const control = scene.controls.find((one) => one.key === name);
          const [min, max] =
            control !== undefined && "min" in control ? [control.min, control.max] : [];
          expect(value >= (min ?? 99) && value <= (max ?? -1), `${name} ${value}`).toBe(true);
        }
        expect(areasOnAreas(areas)).toEqual([]);
        for (const { key, corners } of areas) {
          const [area, part] = [boundsOf(corners), boxOf(picture, key)];
          for (const side of ["left", "right", "top", "bottom"] as const) {
            expect(area[side]).toBeCloseTo(part[side], 6);
          }
        }
        const chips = [0, 1, 2].map((i) => picture.surfaces.find(({ key }) => key === `week ${i}`));
        expect(chips.map((chip) => chip?.tone === "choice")).toEqual(
          [0, 1, 2].map((i) => i === week),
        );
      }
    }
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        expect(picture.areas.length > 0).toBe(name === "try");
      }
    }
  });
});

describe("the words", () => {
  const says: Readonly<Record<string, readonly [caption: string, note: string]>> = {
    start: ["Four tables: which joins first?", "In the end, each order gives the same 4 rows."],
    one: ["One order makes 18 rows in all.", "Its joins make 9 rows, then 5, and then 4."],
    many: ["But there are 15 orders.", "Left and right are the same here, so 15 and not 120."],
    pairs: [
      "First, one card for each pair.",
      "Its number: the rows of the join, from an estimate.",
    ],
    three: [
      "Three tables have three cuts.",
      "Cut the set in two. Each part has its number already.",
    ],
    ask: ["Later, join hotels. Can 14 win?", "14 in all: first speaks and flies, and then stops."],
    said: ["No: all give the same 5 rows.", "So the join with hotels makes 4 more rows for each."],
    keep: ["So keep only the best: 8 in all.", "If only rows count, the other two can never win."],
    threes: [
      "Do this for each set of three.",
      "Each card keeps its best sum and the cut that made it.",
    ],
    all: ["The last card has seven cuts.", "The numbers of the parts are there already."],
    won: ["The best order makes 11 in all.", "Its parts are the best orders of smaller sets."],
    unused: ["It does not use the 8.", "You know this only at the end. So each card is made."],
    four: ["With 4 tables, it saves little.", "There are 15 orders, but 25 cuts: 6 + 4 × 3 + 7."],
    ten: ["With 10 tables, it saves a lot.", "There are 34,459,425 orders, but only 28,501 cuts."],
    sorted: ["But here, only rows count.", "If sorted rows help later, keep the best of them too."],
    try: ["Click a card, or another week.", "Always the smallest join next: also 11 in all."],
  };

  it("stand at the right picture, also while it is on its way", () => {
    expect(Object.keys(says)).toEqual(FILM.names);
    for (const [name, [, note]] of Object.entries(says)) {
      for (const picture of formsOf(at(name))) {
        const texts = shown(picture).filter(({ key }) => key.startsWith("note "));
        expect(texts.map(wordsOf), name).toEqual([note]);
      }
    }
    // The words of a shot start with the motion to it, and stay until the next motion.
    const heard = new Map<string, Set<string>>();
    for (let t = 0; t < scene.duration; t += 0.05) {
      const { params, caption } = scene.frame(t, {});
      const name = FILM.names[Math.ceil((params as SearchParams).shot)] ?? "?";
      heard.set(name, (heard.get(name) ?? new Set()).add(caption));
    }
    expect([...heard].map(([name, captions]) => [name, ...captions])).toEqual(
      Object.entries(says).map(([name, [caption]]) => [name, caption]),
    );
  });

  it("have the numbers of the model", () => {
    const cards = searchOf(0);
    const [three, all] = [cards.get(THREE), cards.get(ALL)];
    const line = [cards.get("speaks flies"), three, all].map((card) => card?.rows ?? 0);
    const [first, second, third] = line;
    const dear = three?.cuts.find(({ parts }) => parts[0] === "speaks flies")?.all ?? 0;
    const n = TABLE_IDS.length;
    // The cuts of all pairs, of all sets of three, and of all four tables.
    const bySize = [2, 3, 4].map((size) => {
      const same = SETS.filter((set) => set.length === size);
      const cuts = cutsOf(same[0] ?? []).length;
      return [same.length, cuts].filter((many) => many > 1).join(" × ");
    });
    const digits = (many: number) => many.toLocaleString("en-US");
    const words = Object.fromEntries(
      Object.entries(says).map(([name, both]) => [name, both.join(" ")]),
    );
    expect(words).toMatchObject({
      one: `One order makes ${line.reduce((a, b) => a + b, 0)} rows in all. Its joins make ${first} rows, then ${second}, and then ${third}.`,
      start: expect.stringContaining(`the same ${third} rows`),
      many: expect.stringMatching(
        // With left and right different, each of the joins counts two times.
        new RegExp(
          `${ordersFor(n)} orders.*${ordersFor(n)} and not ${ordersFor(n) * 2 ** (n - 1)}`,
        ),
      ),
      ask: `Later, join hotels. Can ${dear} win? ${dear} in all: first speaks and flies, and then stops.`,
      said: `No: all give the same ${second} rows. So the join with hotels makes ${third} more rows for each.`,
      keep: expect.stringContaining(`the best: ${three?.fewest} in all.`),
      won: expect.stringContaining(`makes ${all?.fewest} in all.`),
      unused: expect.stringContaining(`the ${three?.fewest}.`),
      four: `With ${n} tables, it saves little. There are ${ordersFor(n)} orders, but ${cutsFor(n)} cuts: ${bySize.join(" + ")}.`,
      ten: expect.stringContaining(
        `${digits(ordersFor(10))} orders, but only ${digits(cutsFor(10))} cuts.`,
      ),
    });
    expect([three?.cuts.length, all?.cuts.length]).toEqual([3, 7]);
    expect(setsIn(bestWay(cards, ALL))).not.toContain(THREE);
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["yes", "no"]);
    const control = scene.controls.find(({ key }) => key === "says");
    expect(control).toMatchObject({ label: "Can the order with 14 still win later?" });
    const answers = [0, 1, 2].map((one) =>
      captionsOf(scene, "three", one === 0 ? {} : { says: one }).filter((words) =>
        /same 5 rows\.$/.test(words),
      ),
    );
    expect(answers).toEqual([
      ["No: all give the same 5 rows."],
      ["No: all give the same 5 rows."],
      ["Right: all give the same 5 rows."],
    ]);
  });

  it("are right that an order with a dearer part never wins", () => {
    for (const cards of searches) {
      for (const [key, { cuts, fewest, rows }] of cards) {
        for (const { parts, before, all } of cuts) {
          for (const [one, other] of [parts, parts.toReversed()].map(
            (both, i) => [cards.get(both[0] ?? ""), before[i === 0 ? 1 : 0]] as const,
          )) {
            // One part gets another cut than its best one. Then the sum is larger by the same number.
            for (const cut of one?.cuts ?? []) {
              const sum = cut.all + other + rows;
              expect(sum, key).toBe(all + cut.all - (one?.fewest ?? 0));
              expect(sum).toBeGreaterThanOrEqual(fewest);
            }
          }
        }
      }
    }
  });

  it("say what the picture of the person shows", () => {
    for (const { week, card } of everyState) {
      const { caption } = scene.frame(scene.duration, { week, card });
      const key = KEYS[card] ?? ALL;
      const [, fewest] = handOf(key, week);
      const isFirst = week === OWN.week && card === OWN.card;
      expect(caption).toBe(
        isFirst
          ? "Click a card, or another week."
          : key === ALL
            ? `The best order makes ${fewest} in all.`
            : `${key}: ${fewest} in all.`,
      );
      const best = BEST[week] ?? BEST[0];
      const isUsed = (best.sets as readonly string[]).includes(key);
      for (const picture of formsOf(own(week, card))) {
        expect(textOf(picture, "note own")).toBe(
          key === ALL
            ? best.short === fewest
              ? `Always the smallest join next: also ${best.short} in all.`
              : `Always the smallest join next: ${best.short} in all, not the best.`
            : `The best order of all four ${isUsed ? "uses" : "does not use"} this card.`,
        );
      }
    }
  });
});

describe("the film", () => {
  it("rests at each shot", () => {
    const all = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.05) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as SearchParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(now);
      }
    }
    expect([...all].toSorted((a, b) => a - b)).toEqual(FILM.names.map(shotOf));
  });
});
