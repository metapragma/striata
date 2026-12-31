import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type ShopParams, type Tone } from "./math";
import { ANSWERS } from "./math/draw";
import { FILM, NOTES, QUESTIONS, type Question, shotOf } from "./math/film";
import {
  dayOf,
  isInRange,
  LOCKS,
  type Locks,
  nextRow,
  OPEN,
  PRICES,
  type Price,
  ROWS,
} from "./math/shop";
import { scene } from "./scene";

/** The rows once more, by hand. */
const SHOP: Readonly<Record<string, number>> = { pen: 5, cap: 12, mug: 17, bag: 26 };
const CELLS = Array.from({ length: 27 }, (_, i) => i + 1);

/**
 * A second way to calculate: each price is a cell, and each lock is a set of cells. A lock on a
 * row has the cell of the row. A wide lock also has each empty cell before it: from the row, it goes
 * back cell by cell until it meets another row. A new row waits if its cell is in a lock.
 */
function cellsOf(locks: Locks): Readonly<Record<string, readonly number[]>> {
  const taken = new Set(Object.values(SHOP));
  const held = Object.entries(SHOP).filter(([name, price]) =>
    name === "bag" ? locks === "more" : price >= 10 && price <= 20,
  );
  return Object.fromEntries(
    held.map(([name, price]) => {
      const cells = [price];
      for (let cell = price - 1; locks !== "row" && !taken.has(cell); cell -= 1) {
        cells.unshift(cell);
      }
      return [name, cells];
    }),
  );
}
const waitsAt = (price: number, locks: Locks): boolean =>
  Object.values(cellsOf(locks)).some((cells) => cells.includes(price));
/** The names in the range, from the lowest price to the highest one, after a new row has come in. */
const found = (book?: number): readonly string[] =>
  Object.entries({ ...SHOP, ...(book === undefined ? {} : { book }) })
    .filter(([, price]) => price >= 10 && price <= 20)
    .sort(([, a], [, b]) => a - b)
    .map(([name]) => name);

describe("the shop", () => {
  test.prop([fc.constantFrom(...PRICES), fc.constantFrom(...LOCKS)])(
    "lets a new row wait only if its cell is in a lock",
    (price, locks) => {
      const waits = waitsAt(price, locks);
      expect(dayOf(price, locks)).toEqual({
        price,
        locks,
        asks: locks !== "row",
        waits,
        isInRange: price >= 10 && price <= 20,
        counts: [found().length, found(waits ? undefined : price).length],
      });
    },
  );

  it("has the same rows as the shop by hand, in the order of their prices", () => {
    expect(ROWS.map(({ name, price }) => [name, price])).toEqual(Object.entries(SHOP));
  });

  it("has both ends of the range in it, and the next row after each price", () => {
    const names = Object.keys(SHOP);
    for (const cell of [0, ...CELLS]) {
      expect(isInRange(cell)).toBe([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].includes(cell));
      const above = Object.values(SHOP).filter((price) => price > cell).length;
      expect(nextRow(cell)?.name).toBe(above === 0 ? undefined : names[names.length - above]);
    }
  });

  it("has a price for each case", () => {
    // In the range or not, and with which locks a new row waits.
    expect(PRICES.map((price) => [price, ...LOCKS.map((locks) => waitsAt(price, locks))])).toEqual([
      [3, false, false, false],
      [8, false, true, true],
      [14, false, true, true],
      [19, false, false, true],
      [23, false, false, true],
    ]);
  });

  it("leaves 18 to 20 open with wide locks, and nothing with one lock more", () => {
    const free = (locks: Locks) =>
      CELLS.filter((price) => price >= 10 && price <= 20 && !waitsAt(price, locks));
    expect(OPEN).toEqual(free("wide"));
    expect(OPEN).toEqual([18, 19, 20]);
    expect(free("more")).toEqual([]);
    expect(model(NOTHING).story).toEqual({ first: 2, second: 3, open: [18, 20] });
  });
});

type Picture = Drawing<Tone>;
const NOTHING: ShopParams = { shot: 0, change: 0, still: 0, outside: 0, price: 0, locks: 0 };
const at = (shot: string, more: Partial<ShopParams> = {}): ShopParams => ({
  ...NOTHING,
  shot: shotOf(shot),
  ...more,
});
/** The two forms, with half of the width of each one. */
const formsOf = (p: ShopParams) => {
  const now = model(p);
  return [
    { picture: now.drawing, right: 800 / 9 },
    { picture: now.tall, right: 40 },
  ];
};
const LAST = FILM.names.length - 1;
const params: fc.Arbitrary<ShopParams> = fc.oneof(
  fc.record({
    // Each shot, and moments between two shots.
    shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
    change: fc.nat(2),
    still: fc.nat(2),
    outside: fc.nat(2),
    price: fc.constant(0),
    locks: fc.constant(0),
  }),
  fc.record({
    shot: fc.constant(LAST),
    change: fc.constant(0),
    still: fc.constant(0),
    outside: fc.constant(0),
    price: fc.nat(PRICES.length),
    locks: fc.nat(LOCKS.length),
  }),
);

const surfaceOf = (picture: Picture, key: string) =>
  picture.surfaces.find((surface) => surface.key === key);
const middleX = (picture: Picture, key: string): number => {
  const { left, right } = boxOf(picture, key);
  return (left + right) / 2;
};
const middleY = (picture: Picture, key: string): number => {
  const { top, bottom } = boxOf(picture, key);
  return (top + bottom) / 2;
};
/** The place of a price on the line. The rows of the pen and of the bag give the scale. */
function scaleOf(picture: Picture): (price: number) => number {
  const [pen, bag] = [middleX(picture, "pen"), middleX(picture, "bag")];
  return (price) => pen + ((price - 5) / (26 - 5)) * (bag - pen);
}
/** The words in a box, from the highest one to the lowest one. */
const wordsIn = (picture: Picture, box: ReturnType<typeof boxOf>): string[] =>
  labelsOf(picture)
    .filter((text) => lettersOf(text).every((corner) => isIn(corner, box)))
    .sort((a, b) => a.at[1] - b.at[1])
    .map(({ key }) => textOf(picture, key) ?? "");

/** What a picture shows of a day. */
interface Seen {
  /** The numbers that Ada has given to the rows, from the left to the right. */
  readonly ranks: readonly (readonly [name: string, rank: number])[];
  /** The cells below each lock. */
  readonly locks: Readonly<Record<string, readonly number[]>>;
  readonly book: {
    readonly price: number;
    readonly isOnLine: boolean;
    /** The row at the end of the arrow, and the word there. */
    readonly asks?: readonly [name: string, answer: string];
  } | null;
  /** The cards in the row of times, from 9:01 on. */
  readonly times: readonly string[];
  /** The second count has the color of an answer. */
  readonly right: boolean;
}

function seenIn(picture: Picture): Seen {
  const x = scaleOf(picture);
  const line = boxOf(picture, "line");
  const y = (line.top + line.bottom) / 2;
  const names = [...Object.keys(SHOP), ...PRICES.map((price) => `row ${price}`)];
  const ranks = names
    .filter((key) => surfaceOf(picture, key) !== undefined)
    .sort((a, b) => middleX(picture, a) - middleX(picture, b))
    .flatMap((key) => {
      const rank = wordsIn(picture, boxOf(picture, key));
      expect(rank.length).toBeLessThanOrEqual(1);
      return rank.map((word) => [key.replace(/^row \d+$/, "book"), Number(word)] as const);
    });
  const locks = picture.surfaces.filter(({ key }) => key.startsWith("lock "));
  const books = picture.surfaces.filter(({ key }) => key.startsWith("row "));
  expect(books.length).toBeLessThanOrEqual(1);
  const [book] = books;
  if (book !== undefined) {
    expect([book.tone, book.light]).toEqual(["Ben", 1]);
  }
  for (const { tone, light } of picture.surfaces.filter(({ key }) => key.startsWith("found "))) {
    expect([tone, light]).toEqual(["Ada", 1]);
  }
  const price = Number(book?.key.slice("row ".length));
  const arrow = picture.surfaces.find(({ key }) => key.startsWith("asks "));
  const answer = labelsOf(picture).find(({ key }) => key.startsWith("answer "));
  expect(answer === undefined).toBe(arrow === undefined);
  let asks: readonly [string, string] | undefined;
  if (arrow !== undefined && answer !== undefined) {
    const box = boxOf(picture, arrow.key);
    // The point of the arrow is its lowest place, and it is above the row that Ben asks.
    const [tip, ...others] = arrow.outline.filter(([, low]) => low === box.bottom);
    expect(others).toEqual([]);
    const target = Object.keys(SHOP).find(
      (name) => Math.abs(x(SHOP[name] ?? 0) - (tip?.[0] ?? 0)) < 0.01,
    );
    expect(answer.at[0]).toBeCloseTo(tip?.[0] ?? 0, 1);
    expect(box.left).toBeLessThan(x(price) + 0.01);
    asks = [target ?? "nothing", textOf(picture, answer.key) ?? ""];
    // It ends at the lock, or at the row if there is no lock.
    const isLocked = surfaceOf(picture, `lock ${target}`) !== undefined;
    expect(box.bottom).toBeCloseTo(
      boxOf(picture, isLocked ? `lock ${target}` : `${target}`).top,
      6,
    );
    expect(answer.parts[0]?.tone).toBe(isLocked ? "Ada" : "text");
  }
  const cards = picture.surfaces
    .filter(({ key }) => key.startsWith("card "))
    .sort((a, b) => middleX(picture, a.key) - middleX(picture, b.key));
  const clock = labelsOf(picture).filter(({ key }) => key.startsWith("time "));
  cards.forEach(({ key, tone, light }, i) => {
    // Each card has its minute above it, and no minute is empty between two cards.
    const box = boxOf(picture, key);
    const minute = clock.find((text) => text.at[0] > box.left && text.at[0] < box.right);
    expect(minute && textOf(picture, minute.key)).toBe(`9:0${i + 1}`);
    const words = wordsIn(picture, box);
    expect(words[0]?.startsWith(tone)).toBe(true);
    // A person who waits does nothing now, so the card is quiet, and its words are light.
    const isQuiet = words[1] === "waits";
    expect(light).toBe(isQuiet ? 0 : 1);
    const inks = labelsOf(picture)
      .filter((text) => lettersOf(text).every((corner) => isIn(corner, box)))
      .map(({ parts }) => parts[0]?.tone);
    expect(inks).toEqual(isQuiet ? ["text", "text"] : ["dark", "dark"]);
  });
  const right = surfaceOf(picture, "right");
  if (right !== undefined) {
    expect(right.tone).toBe("answer");
    expect(boxOf(picture, "right")).toEqual(boxOf(picture, "card two"));
  }
  return {
    ranks,
    locks: Object.fromEntries(
      locks.map(({ key, tone, light }) => {
        const name = key.slice("lock ".length);
        const box = boxOf(picture, key);
        expect([tone, light]).toEqual(["Ada", 0]);
        // A lock is higher than its row, and the row is in it.
        const row = boxOf(picture, name);
        expect(isIn([row.left, row.top], box) && isIn([row.right, row.bottom], box)).toBe(true);
        return [name, CELLS.filter((cell) => isIn([x(cell), y], box))];
      }),
    ),
    book:
      book === undefined
        ? null
        : {
            price,
            isOnLine: isIn([x(price), y], boxOf(picture, book.key)),
            ...(asks === undefined ? {} : { asks }),
          },
    times: cards.map(({ key }) => wordsIn(picture, boxOf(picture, key)).join(" ")),
    right: right !== undefined,
  };
}

/** What a picture must show at the end of a day with a new row at a price. */
function dayByHand(price: number, locks: Locks): Seen {
  const waits = waitsAt(price, locks);
  const all = found(waits ? undefined : price);
  const next = Object.entries(SHOP).find(([, other]) => other > price)?.[0] ?? "nothing";
  return {
    ranks: all.map((name, i) => [name, i + 1] as const),
    locks: cellsOf(locks),
    book: {
      price,
      isOnLine: !waits,
      ...(locks === "row" ? {} : { asks: [next, waits ? "locked" : "free"] as const }),
    },
    times: ["Ada counts 2", waits ? "Ben waits" : "Ben adds book", `Ada counts ${all.length}`],
    right: all.length === 2,
  };
}

describe("the picture", () => {
  const two = [
    ["cap", 1],
    ["mug", 2],
  ] as const;
  const first = ["Ada counts 2"] as const;
  const [row, wide, more] = [cellsOf("row"), cellsOf("wide"), cellsOf("more")];
  const start: Seen = { ranks: two, locks: {}, book: null, times: first, right: false };
  const waiting = ["Ada counts 2", "Ben waits"] as const;

  it.each([
    ["things", { ...start, ranks: [], times: [] }],
    ["range", { ...start, ranks: [], times: [] }],
    ["first count", start],
    ["locks", { ...start, locks: row }],
    ["ask change", { ...start, locks: row }],
    ["book", { ...start, locks: row, book: { price: 14, isOnLine: false } }],
    [
      "added",
      {
        ...start,
        locks: row,
        book: { price: 14, isOnLine: true },
        times: ["Ada counts 2", "Ben adds book"],
      },
    ],
    ["second count", dayByHand(14, "row")],
    ["name", dayByHand(14, "row")],
    ["no order", dayByHand(14, "row")],
    ["next day", { ...start, locks: row }],
    ["wide locks", { ...start, locks: wide }],
    [
      "14 asks",
      { ...start, locks: wide, book: { price: 14, isOnLine: false, asks: ["mug", "locked"] } },
    ],
    [
      "14 waits",
      {
        ...start,
        locks: wide,
        book: { price: 14, isOnLine: false, asks: ["mug", "locked"] },
        times: waiting,
      },
    ],
    [
      "ask still",
      {
        ...start,
        locks: wide,
        book: { price: 14, isOnLine: false, asks: ["mug", "locked"] },
        times: waiting,
      },
    ],
    [
      "open",
      {
        ...start,
        locks: wide,
        book: { price: 14, isOnLine: false, asks: ["mug", "locked"] },
        times: waiting,
      },
    ],
    ["14 goes", { ...start, locks: wide }],
    ["19 comes", { ...start, locks: wide, book: { price: 19, isOnLine: false } }],
    [
      "19 asks",
      { ...start, locks: wide, book: { price: 19, isOnLine: false, asks: ["bag", "free"] } },
    ],
    [
      "19 added",
      {
        ...start,
        locks: wide,
        book: { price: 19, isOnLine: true, asks: ["bag", "free"] },
        times: ["Ada counts 2", "Ben adds book"],
      },
    ],
    ["three again", dayByHand(19, "wide")],
    ["third day", { ...start, locks: wide }],
    ["one more", { ...start, locks: more }],
    ["19 waits", { ...dayByHand(19, "more"), times: waiting, right: false }],
    ["still two", dayByHand(19, "more")],
    ["19 goes", { ...start, locks: more }],
    ["23 comes", { ...start, locks: more, book: { price: 23, isOnLine: false } }],
    ["ask outside", { ...start, locks: more, book: { price: 23, isOnLine: false } }],
    ["23 waits", { ...dayByHand(23, "more"), times: waiting, right: false }],
    ["too much", { ...dayByHand(23, "more"), times: waiting, right: false }],
    ["count of 23", dayByHand(23, "more")],
    [
      "done",
      {
        ...start,
        book: { price: 23, isOnLine: false },
        times: [...waiting, "Ada counts 2"],
        right: true,
      },
    ],
    [
      "later",
      {
        ...start,
        book: { price: 23, isOnLine: true },
        times: [...waiting, "Ada counts 2", "Ben adds book"],
        right: true,
      },
    ],
    ["last day", start],
    ["try", dayByHand(14, "row")],
  ] as const satisfies readonly (readonly [string, Seen])[])(
    "shows the day in the shot %s",
    (shot, seen) => {
      for (const { picture } of formsOf(at(shot))) {
        expect(seenIn(picture)).toEqual(seen);
      }
    },
  );

  test.prop([fc.nat(PRICES.length - 1), fc.nat(LOCKS.length - 1)])(
    "shows the day of the person in the last step",
    (i, k) => {
      const p = at("try", { price: i + 1, locks: k + 1 });
      const [price, locks] = [PRICES[i] ?? 3, LOCKS[k] ?? "row"];
      for (const { picture } of formsOf(p)) {
        expect(seenIn(picture)).toEqual(dayByHand(price, locks));
        // The choices of the person are the pressed ones, and only these.
        const pressed = picture.areas.filter((area) => area.pressed).map(({ set }) => set);
        expect(pressed).toEqual([{ price: i + 1 }, { locks: k + 1 }]);
        const buttons = picture.surfaces.filter(({ key }) => key.startsWith("way "));
        expect(buttons.map(({ tone }) => tone)).toEqual(
          LOCKS.map((_, one) => (one === k ? "chosen" : "button")),
        );
        // A click above the line gives the price below it. The other prices have a line below them.
        const x = scaleOf(picture);
        const prices = picture.areas.filter(({ set }) => "price" in set);
        expect(prices.map(({ set }) => PRICES[(set.price ?? 0) - 1])).toEqual([...PRICES]);
        prices.forEach(({ corners, label }, one) => {
          const [here, xs] = [PRICES[one] ?? 0, corners.map(([left]) => left)];
          expect(label).toBe(`A book for ${here}`);
          expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(x(here), 6);
          const next = prices[one + 1]?.corners.map(([left]) => left) ?? [99];
          expect(Math.max(...xs)).toBeLessThan(Math.min(...next));
          const name = labelsOf(picture).filter(
            (text) =>
              ["Ben"].includes(`${text.parts[0]?.tone}`) && Math.abs(text.at[0] - x(here)) < 1,
          );
          expect(name.map(({ key }) => textOf(picture, key))).toEqual([
            here === price ? `book ${here}` : `${here}`,
          ]);
          const mark = picture.lines.filter(({ points }) =>
            points.every(([left]) => Math.abs(left - x(here)) < 1.6 * (x(1) - x(0))),
          );
          expect(mark).toHaveLength(here === price ? 0 : 1);
          // The number is in the area, and its line is below it.
          const [ys, letters] = [
            corners.map(([, y]) => y),
            name.flatMap((text) => lettersOf(text)),
          ];
          const [top, low] = [Math.min(...ys), Math.max(...ys)];
          expect(letters.every(([, y]) => y > top && y < low)).toBe(true);
          const lowest = Math.max(...letters.map(([, y]) => y));
          expect(mark.every(({ points }) => points.every(([, y]) => y >= lowest && y < low))).toBe(
            true,
          );
        });
        expect(picture.areas.slice(PRICES.length).map(({ label }) => label)).toEqual([
          "Row locks",
          "Wide locks",
          "Also the bag",
        ]);
      }
    },
  );

  it("has each row at its price, with its name below it, and the band from 10 to 20", () => {
    for (const { picture } of formsOf(at("first count"))) {
      const x = scaleOf(picture);
      const band = boxOf(picture, "band");
      expect(CELLS.filter((cell) => x(cell) > band.left && x(cell) < band.right)).toEqual([
        10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
      ]);
      expect(textOf(picture, "range")).toBe("from 10 to 20");
      for (const [name, price] of Object.entries(SHOP)) {
        const label = labelsOf(picture).find(({ key }) => key === `name ${name}`);
        expect(middleX(picture, name)).toBeCloseTo(x(price), 6);
        expect(label?.at[0]).toBeCloseTo(x(price), 0);
        expect(label?.at[1]).toBeGreaterThan(boxOf(picture, name).bottom);
        expect(textOf(picture, `name ${name}`)).toBe(`${name} ${price}`);
        // A row in the band is bright after the count, and no other one.
        const isFound = price >= 10 && price <= 20;
        expect(strengthOf(picture, `found ${name}`)).toBe(isFound ? 1 : 0);
        expect(isIn([x(price), band.top], band)).toBe(isFound);
      }
    }
  });

  it("shows the part of the range without a lock, and one lock more covers it", () => {
    const range = CELLS.filter((cell) => cell >= 10 && cell <= 20);
    const coveredIn = (picture: Picture, keys: RegExp): readonly number[] => {
      const x = scaleOf(picture);
      const boxes = picture.surfaces
        .filter(({ key }) => keys.test(key))
        .map(({ key }) => boxOf(picture, key));
      return range.filter((cell) => boxes.some((box) => x(cell) > box.left && x(cell) < box.right));
    };
    for (const { picture } of formsOf(at("open"))) {
      expect(coveredIn(picture, /^open$/)).toEqual([18, 19, 20]);
      expect(coveredIn(picture, /^lock /)).toEqual(range.filter((cell) => cell < 18));
      expect(surfaceOf(picture, "open")).toMatchObject({ tone: "Ben", light: 0 });
      expect(textOf(picture, "open words")).toBe("18 to 20");
      const [open, lock] = [boxOf(picture, "open"), boxOf(picture, "lock mug")];
      expect([open.top, open.bottom]).toEqual([lock.top, lock.bottom]);
    }
    for (const { picture } of formsOf(at("one more"))) {
      expect(coveredIn(picture, /^lock /)).toEqual(range);
    }
    for (const [i, name] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        expect(strengthOf(picture, "open"), name).toBe(name === "open" ? 1 : 0);
      }
    }
  });

  it("never has two books, and never a book in a wide lock, also between two shots", () => {
    for (let shot = 0; shot <= LAST; shot += 1 / 40) {
      for (const { picture } of formsOf({ ...NOTHING, shot })) {
        const books = picture.surfaces.filter(({ key }) => key.startsWith("row "));
        expect(books.length, `${shot}`).toBeLessThanOrEqual(1);
        const locks = picture.surfaces.filter(({ key }) => key.startsWith("lock "));
        for (const { key } of books) {
          const row = boxOf(picture, key);
          const inLock = locks.filter((lock) => {
            const box = boxOf(picture, lock.key);
            const isBeside = row.left >= box.right || row.right <= box.left;
            return !isBeside && row.bottom > box.top;
          });
          expect(
            inLock.map((lock) => lock.key),
            `${shot}`,
          ).toEqual([]);
        }
      }
    }
  });

  it("has a line from the name of the book to its place, and it ends at a wide lock", () => {
    for (const [shot, price, isBehind] of [
      ["book", 14, false],
      ["added", 14, false],
      ["14 waits", 14, true],
      ["19 asks", 19, false],
      ["19 waits", 19, true],
      ["later", 23, false],
    ] as const) {
      for (const { picture } of formsOf(at(shot))) {
        const [stem, line] = [boxOf(picture, `stem ${price}`), boxOf(picture, "line")];
        const name = labelsOf(picture).find(({ key }) => key === `book ${price}`);
        expect(stem.top, shot).toBeGreaterThan(name?.at[1] ?? 0);
        expect(stem.bottom, shot).toBeCloseTo(
          isBehind
            ? Math.min(
                ...["mug", "bag"]
                  .map((one) => surfaceOf(picture, `lock ${one}`))
                  .flatMap((lock) => lock?.outline.map(([, y]) => y) ?? []),
              )
            : (line.top + line.bottom) / 2,
          6,
        );
      }
    }
  });

  it("shows no answer before the person has answered", () => {
    for (const key of QUESTIONS) {
      for (const { picture } of formsOf(at(`ask ${key}`))) {
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
        expect(strengthOf(picture, "open")).toBe(0);
        // The book of the question is not there yet, or it has not asked.
        expect(seenIn(picture).book?.asks).toEqual(key === "still" ? ["mug", "locked"] : undefined);
      }
    }
  });

  it("has the same areas before and after a click, and none is pressed before", () => {
    const areas = (p: ShopParams) => model(p).drawing.areas.map(({ key }) => key);
    expect(areas(at("try"))).toEqual(areas(at("try", { price: 1, locks: 3 })));
    expect(model(at("try")).drawing.areas.filter(({ pressed }) => pressed)).toEqual([]);
    const one = model(at("try", { price: 2 })).drawing.areas.filter(({ pressed }) => pressed);
    expect(one.map(({ set }) => set)).toEqual([{ price: 2 }]);
    for (const { picture } of formsOf(at("try", { locks: 3 }))) {
      expect(seenIn(picture)).toEqual(dayByHand(14, "more"));
    }
    // Without the other choice, the day has the price or the locks of the story.
    expect(model(at("try", { locks: 3 })).own.day).toEqual(dayOf(14, "more"));
    expect(model(at("try", { price: 5 })).own.day).toEqual(dayOf(23, "row"));
  });

  it("starts with an empty line, and each part comes when a caption speaks about it", () => {
    const shown = (shot: string) =>
      formsOf(at(shot)).map(({ picture }) => {
        const has = (key: string) => surfaceOf(picture, key) !== undefined;
        const clock = labelsOf(picture).filter(({ key }) => key.startsWith("time "));
        return [has("line"), has("cap"), has("band"), has("times"), clock.length];
      });
    for (const [shot, parts] of [
      ["empty", [true, false, false, false, 0]],
      ["things", [true, true, false, false, 0]],
      ["range", [true, true, true, false, 0]],
      ["first count", [true, true, true, true, 4]],
    ] as const) {
      expect(shown(shot), shot).toEqual([parts, parts]);
    }
  });

  it("has nothing to click while the picture moves", () => {
    for (let shot = 0.5; shot < LAST; shot += 1) {
      expect(model({ ...NOTHING, shot }).drawing.areas).toEqual([]);
      expect(model({ ...NOTHING, shot: shot + 0.4 }).drawing.areas).toEqual([]);
    }
  });

  it("lets the arrow grow to the next row, and lets a book go away where it is", () => {
    const heights = [shotOf("14 asks") - 0.5, shotOf("14 asks")].map((shot) =>
      formsOf({ ...NOTHING, shot }).map(({ picture }) => {
        const { top, bottom } = boxOf(picture, "asks 14");
        return bottom - top;
      }),
    );
    heights[0]?.forEach((height, i) => {
      expect(height).toBeLessThan(heights[1]?.[i] ?? 0);
    });
    for (const [shot, price] of [
      ["next day", 14],
      ["third day", 19],
      ["last day", 23],
    ] as const) {
      for (const { picture } of formsOf({ ...NOTHING, shot: shotOf(shot) - 0.5 })) {
        expect(middleY(picture, `row ${price}`), shot).toBeCloseTo(middleY(picture, "line"), 6);
      }
    }
  });

  it("has a line below the prices only when a click on them does something", () => {
    for (const [i, name] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const prices = picture.areas.filter(({ set }) => "price" in set);
        expect([picture.lines.length, prices.length], name).toEqual(
          name === "try" ? [4, 5] : [0, 0],
        );
      }
    }
  });

  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...NOTHING, shot })[form], LAST, "lines too")).toEqual([]);
    }
  });

  it("rests with no part half gone, and with no text on another one", () => {
    for (const [i, shot] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const parts = [...labelsOf(picture), ...picture.lines, ...picture.surfaces];
        const half = parts.filter(({ strength }) => strength !== 1).map(({ key }) => key);
        expect(half, shot).toEqual([]);
        expect(textsOnTexts(picture), shot).toEqual([]);
      }
    }
  });

  test.prop([params])("keeps everything in the picture, without a double key", (p) => {
    for (const { picture, right } of formsOf(p)) {
      expect(outsideOf(picture, right)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(textsOnTexts(picture)).toEqual([]);
    }
  });

  it("says in a small line what is not in the caption", () => {
    const said: Readonly<Record<string, string>> = {
      name: NOTES.name,
      "no order": "Ada first: 2 and 2. Ben first: 3 and 3.",
      "too much": NOTES.locks,
    };
    for (const [i, name] of FILM.names.entries()) {
      for (const { picture } of formsOf({ ...NOTHING, shot: i })) {
        const shown = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        expect(shown.map(({ key }) => textOf(picture, key))).toEqual(
          said[name] === undefined ? [] : [said[name]],
        );
      }
    }
  });
});

describe("the questions", () => {
  /** The caption after an answer to a question. */
  const replyTo = (key: Question, answer: number): string => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === key);
    return scene.frame(asked?.resumeAt ?? 0, answer === 0 ? {} : { [key]: answer }).caption;
  };

  it("have a reply to each answer, and one if nobody answers", () => {
    expect([1, 2, 0].map((answer) => replyTo("change", answer))).toEqual([
      "Right: Ben can add a new row.",
      "Yes: Ben can add a new row.",
      "Yes: Ben can add a new row.",
    ]);
    expect(waitsAt(14, "row")).toBe(false);
    expect([1, 2, 0].map((answer) => replyTo("still", answer))).toEqual([
      "Right: 18 to 20 have no lock.",
      "Yes: 18 to 20 have no lock.",
      "Yes: 18 to 20 have no lock.",
    ]);
    expect([2, 1, 0].map((answer) => replyTo("outside", answer))).toEqual([
      "Right: 23 asks the locked bag.",
      "No: 23 asks the locked bag.",
      "No: 23 asks the locked bag.",
    ]);
    expect(waitsAt(23, "more")).toBe(true);
  });

  it("can be answered with a click on a pill", () => {
    for (const key of QUESTIONS) {
      for (const { picture } of formsOf(at(`ask ${key}`))) {
        expect(picture.areas.map(({ label, set }) => [label, set])).toEqual(
          ANSWERS[key].map((label, i) => [label, { [key]: i + 1 }]),
        );
      }
    }
  });
});

describe("the captions", () => {
  it("stand at the shot that shows what they say", () => {
    const said: Readonly<Record<string, string>> = {
      "Four things, each at its price.": "things",
      "Which ones cost from 10 to 20?": "range",
      "Ada counts them: 2.": "first count",
      "Ada locks both rows until the end.": "locks",
      "Can Ada's count still change?": "ask change",
      "Yes: Ben can add a new row.": "book",
      "It touches no locked row.": "added",
      "Ada counts again: 3.": "second count",
      "Ben came between the two counts.": "name",
      "No order gives first 2 and then 3.": "no order",
      "Each lock also fills the gap before.": "wide locks",
      "A new row must ask the next row.": "14 asks",
      "The mug is locked, so Ben waits.": "14 waits",
      "Can Ada's count still change now?": "ask still",
      "Yes: 18 to 20 have no lock.": "open",
      "Now the book costs 19.": "19 comes",
      "It asks the bag, and it is free.": "19 asks",
      "So Ben adds it between the counts.": "three again",
      // It stands two times. This is the second one.
      "Back to the first count.": "third day",
      "Now Ada also locks the bag.": "one more",
      "Now the whole range is locked.": "one more",
      "A book for 19 waits now.": "19 waits",
      "Ada counts again: still 2.": "still two",
      "Now the book costs 23.": "23 comes",
      "Can Ben add it now?": "ask outside",
      "No: 23 asks the locked bag.": "23 waits",
      "The locks are wider than the range.": "too much",
      "Ben goes on when Ada is done.": "later",
      "Choose a price and the locks.": "try",
    };
    const seen = restsOf(scene);
    expect([...seen.keys()].sort()).toEqual(Object.keys(said).sort());
    for (const [words, shot] of Object.entries(said)) {
      expect(seen.get(words), words).toBe(shotOf(shot));
    }
  });

  test.prop([fc.nat(PRICES.length - 1), fc.nat(LOCKS.length - 1)])(
    "say what happens after the choice of the person",
    (i, k) => {
      const { caption } = scene.frame(scene.duration, { price: i + 1, locks: k + 1 });
      const [price, waits]: [Price, boolean] = [
        PRICES[i] ?? 3,
        waitsAt(PRICES[i] ?? 3, LOCKS[k] ?? "row"),
      ];
      if (price >= 10 && price <= 20) {
        expect(caption).toBe(
          waits ? `${price} waits. Ada counts 2 again.` : `${price} gets in, and Ada counts 3.`,
        );
      } else {
        expect(caption).toBe(
          waits ? `${price} waits, but it is outside.` : `${price} is outside. No one waits.`,
        );
      }
    },
  );
});
