import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type DocumentParams, GUESSES, model } from "./math";
import { FILM, OWN, shotOf } from "./math/film";
import { scene } from "./scene";
import { tones } from "./symbols";

/** The nine lines as a person reads them, written by hand: the order, its customer, and the product. */
const TABLE: readonly (readonly [order: string, product: string])[] = [
  ["1 Ana", "pen"],
  ["1 Ana", "ink"],
  ["2 Ben", "pen"],
  ["3 Cem", "pen"],
  ["3 Cem", "cup"],
  ["4 Dora", "ink"],
  ["4 Dora", "cup"],
  ["4 Dora", "bag"],
  ["5 Eva", "pen"],
];
const ORDERS = ["1 Ana", "2 Ben", "3 Cem", "4 Dora", "5 Eva"];
const PRODUCTS = ["pen", "ink", "cup", "bag"];
const ASKS = [...ORDERS, ...PRODUCTS];
const numberOf = (order: string): string => order.slice(0, 1);
const productsOf = (order: string) => TABLE.flatMap((row) => (row[0] === order ? [row[1]] : []));
const ordersOf = (product: string) => TABLE.flatMap((row) => (row[1] === product ? [row[0]] : []));

/** How many documents open: one for each order, the same with a list, one for each product, and the same with a list. */
const OPENED: Readonly<Record<string, readonly [number, number, number, number]>> = {
  "1 Ana": [1, 1, 4, 2],
  "2 Ben": [1, 1, 4, 1],
  "3 Cem": [1, 1, 4, 2],
  "4 Dora": [1, 1, 4, 3],
  "5 Eva": [1, 1, 4, 1],
  pen: [5, 4, 1, 1],
  ink: [5, 2, 1, 1],
  cup: [5, 2, 1, 1],
  bag: [5, 1, 1, 1],
};
const STORES = [0, 1, 2, 3] as const;
type Store = (typeof STORES)[number];
const [BY_ORDER, , BY_PRODUCT] = STORES;
const isByProduct = (store: Store): boolean => store >= BY_PRODUCT;
const hasList = (store: Store): boolean => store === 1 || store === 3;

const REST: DocumentParams = { shot: 0, guess: 0, store: OWN.store, ask: OWN.ask };
const LAST = shotOf("own");
const paramsAt = (t: number): DocumentParams => ({ ...REST, ...scene.frame(t, {}).params });
/** The film, each tenth of a second. */
const FILM_AT: readonly DocumentParams[] = Array.from(
  { length: Math.round(scene.duration * 10) + 1 },
  (_, n) => paramsAt(Math.min(n / 10, scene.duration)),
);
const SHOTS: readonly DocumentParams[] = FILM.names.map((_, shot) => ({ ...REST, shot }));
/** All choices of the person. */
const CHOICES: readonly (DocumentParams & { readonly store: Store })[] = STORES.flatMap((store) =>
  ASKS.map((_, ask) => ({ ...REST, shot: LAST, store, ask })),
);
const picturesOf = (p: DocumentParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};
const sorted = (texts: readonly string[]): readonly string[] =>
  [...texts].sort((a, b) => a.localeCompare(b));

/** No part goes further than this in a tenth of a second. */
const FAR = 30;
/** Two parts of a row or of a document stand this near. */
const SEAM = 0.6;
/** A part without a word: nobody can read it. */
const CLOSED = "?";

/** What a person can read in a picture at rest. A part that is almost gone does not count. */
function readIn(picture: Drawing<string>) {
  const words = labelsOf(picture)
    .filter(({ strength }) => strength > 0.5)
    .map((label) => ({
      key: label.key,
      words: textOf(picture, label.key) ?? "",
      letters: lettersOf(label),
    }));
  const tiles = picture.surfaces
    .filter(({ strength }) => strength > 0.5)
    .map(({ key, tone, light }) => {
      const box = boxOf(picture, key);
      const inside = words.filter(({ letters }) => letters.every((at) => isIn(at, box)));
      return {
        key,
        tone,
        box,
        isBright: light > 0.5,
        word: inside.map((one) => one.words).join(" ") || CLOSED,
      };
    });
  const isAsk = ({ key }: { readonly key: string }) => key.startsWith("ask");
  type Tile = (typeof tiles)[number];
  const parts = tiles.filter((tile) => !isAsk(tile));
  const follows = (left: Tile, right: Tile): boolean =>
    Math.abs(right.box.left - left.box.right) < SEAM &&
    Math.abs(right.box.top - left.box.top) < 1e-6 &&
    Math.abs(right.box.bottom - left.box.bottom) < 1e-6;
  /** The parts that stand side by side, from left to right. */
  const strips = parts
    .filter((tile) => !parts.some((other) => follows(other, tile)))
    .map((first) => {
      const all = [first];
      for (let next: Tile | undefined = first; next !== undefined; ) {
        const now: Tile = next;
        next = parts.find((other) => follows(now, other));
        all.push(...(next === undefined ? [] : [next]));
      }
      return {
        tones: all.map(({ tone }) => tone).join(" "),
        text: all.map(({ word }) => word).join(" | "),
        bright: all.flatMap(({ isBright, word }) => (isBright ? [word] : [])).join(" | "),
        first,
        last: all.at(-1) ?? first,
      };
    });
  type Strip = (typeof strips)[number];
  const isHead = ({ first }: Strip): boolean => /^(order|product) \d$/.test(first.key);
  const isList = ({ first }: Strip): boolean => first.key.startsWith("list");
  const texts = (all: readonly Strip[]) => all.map(({ text }) => text);
  return {
    strips,
    /** The rows of the orders, or the documents. */
    documents: texts(strips.filter(isHead)),
    lines: texts(strips.filter((strip) => !isHead(strip) && !isList(strip))),
    list: texts(strips.filter(isList)),
    /** The bright words of each row or document that has some. */
    bright: strips.flatMap(({ bright }) => (bright === "" ? [] : [bright])),
    asks: tiles.filter(isAsk),
    /** The names of the tables. */
    names: words.flatMap(({ key, words: name }) =>
      /^(orders|lines|documents|list of \w+)$/.test(key) ? [name] : [],
    ),
    number: textOf(picture, "number"),
    word: textOf(picture, "word"),
    tiles: parts,
    words,
  };
}
type Seen = ReturnType<typeof readIn>;

/** The words on these tiles. */
const wordsOn = (keys: readonly string[], { labels }: Drawing<string>) =>
  labels.filter(({ key }) => keys.some((tile) => key === tile || key.startsWith(`${tile}-`)));

/** The documents of a store as text. A closed one shows only its start. */
const documentsOf = (store: Store, isOpen: (start: string) => boolean): readonly string[] =>
  (isByProduct(store) ? PRODUCTS : ORDERS).map((start) => {
    const inside = isByProduct(store) ? ordersOf(start) : productsOf(start);
    return [start, ...inside.map((word) => (isOpen(start) ? word : CLOSED))].join(" | ");
  });
/** For each product, the numbers of its orders. */
const LIST = PRODUCTS.map((product) => [product, ...ordersOf(product).map(numberOf)].join(" | "));
/** For the number of each order, its products. */
const LIST_BY_ORDER = ORDERS.map((order) => [numberOf(order), ...productsOf(order)].join(" | "));
const ALL_LINES = TABLE.map(([order, product]) => `${numberOf(order)} | ${product}`);
const isOrder = (ask: string): boolean => ORDERS.includes(ask);

describe("the documents that open", () => {
  it("are as many as in a table that we wrote by hand", () => {
    for (const p of CHOICES) {
      const ask = ASKS[p.ask] ?? "";
      expect(model(p).own.opened, `${ask} in ${p.store}`).toBe(OPENED[ask]?.[p.store]);
    }
  });

  it("have all of the answer, and one can stay closed only if a list or its start says so", () => {
    for (const p of CHOICES) {
      const ask = ASKS[p.ask] ?? "";
      const answer = TABLE.filter((row) => row.some((word) => word === ask));
      const side = isByProduct(p.store) ? 1 : 0;
      const seen = readIn(model(p).drawing);
      const opened = seen.documents.filter((text) => !text.includes(CLOSED));
      for (const row of answer) {
        const document = opened.find((text) => text.startsWith(row[side]));
        expect(document, `${ask} in ${p.store}`).toContain(row[1 - side]);
      }
      // Without a list, nobody knows that a closed document has nothing.
      const starts = seen.documents.map((text) => text.split(" | ")[0]);
      if (opened.length < starts.length) {
        expect(starts.includes(ask) || hasList(p.store)).toBe(true);
      }
    }
  });
});

describe("the picture", () => {
  it("has the documents, the list and the number for each choice of the person", () => {
    for (const p of CHOICES) {
      const ask = ASKS[p.ask] ?? "";
      const answer = TABLE.filter((row) => row.some((word) => word === ask));
      const side = isByProduct(p.store) ? 1 : 0;
      const holders = [...new Set(answer.map((row) => row[side]))];
      const count = OPENED[ask]?.[p.store];
      const isAll = count === (isByProduct(p.store) ? PRODUCTS : ORDERS).length;
      const isStart = isOrder(ask) !== isByProduct(p.store);
      const wholeList = isByProduct(p.store) ? LIST_BY_ORDER : LIST;
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        const where = `${ask} in ${p.store}`;
        expect(seen.documents, where).toEqual(
          documentsOf(p.store, (start) => isAll || holders.includes(start)),
        );
        expect(seen.lines).toEqual([]);
        expect(seen.list, where).toEqual(hasList(p.store) ? wholeList : []);
        expect(`${seen.number} ${seen.word}`, where).toBe(
          count === 1 ? "1 document opened" : `${count} documents opened`,
        );
        // Bright: the start of each document with a part of the answer, and this part.
        const parts = holders.map((start) =>
          [start, ...answer.flatMap((row) => (row[side] === start ? [row[1 - side]] : []))].join(
            " | ",
          ),
        );
        const row = wholeList[(isOrder(ask) ? ORDERS : PRODUCTS).indexOf(ask)] ?? "";
        const listed = hasList(p.store) && !isStart ? [row] : [];
        expect(sorted(seen.bright), where).toEqual(sorted([...parts, ...listed]));
        expect(seen.names).toEqual(["documents", ...(hasList(p.store) ? ["list"] : [])]);
      }
    }
  });

  it("asks a question with a click, and the question that it answers now is bright", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        const { asks } = readIn(picture);
        expect(asks.map(({ word }) => word)).toEqual(ASKS);
        expect(asks.map(({ tone }) => tone)).toEqual(
          ASKS.map((ask) => (isOrder(ask) ? "order" : "product")),
        );
        expect(asks.flatMap(({ isBright, word }) => (isBright ? [word] : []))).toEqual([
          ASKS[p.ask],
        ]);
        expect(picture.areas.map(({ label }) => label)).toEqual(ASKS);
        picture.areas.forEach(({ corners, set, pressed, tabStop }, i) => {
          const box = asks[i]?.box;
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          expect(Math.min(...xs)).toBeCloseTo(box?.left ?? 0, 6);
          expect(Math.max(...xs)).toBeCloseTo(box?.right ?? 0, 6);
          expect(Math.min(...ys)).toBeCloseTo(box?.top ?? 0, 6);
          expect(Math.max(...ys)).toBeCloseTo(box?.bottom ?? 0, 6);
          expect(set).toEqual({ ask: i });
          expect(tabStop).toBe(true);
          // A second click gives the question back to the film. The question of the film is not a switch.
          expect(pressed).toBe(i === p.ask && i !== OWN.ask);
        });
      }
    }
    for (const p of FILM_AT.filter(({ shot }) => shot < LAST)) {
      expect(picturesOf(p).flatMap(({ areas }) => areas)).toEqual([]);
    }
  });

  it("has all nine lines in each shot: in their table, or in the documents", () => {
    /** Is each part of the text the wanted word, or closed? */
    const fits = (text: string, wanted: string): boolean => {
      const [parts, words] = [text.split(" | "), wanted.split(" | ")];
      return (
        parts.length === words.length &&
        parts.every((part, i) => part === words[i] || (part === CLOSED && words[i] !== undefined))
      );
    };
    const byOrder = documentsOf(BY_ORDER, () => true);
    const byProduct = documentsOf(BY_PRODUCT, () => true);
    const withNames = TABLE.map((row) => row.join(" | "));
    for (const p of SHOTS) {
      for (const picture of picturesOf(p)) {
        const { documents, lines, list, names } = readIn(picture);
        const where = FILM.names[p.shot];
        const wanted: readonly (readonly [
          readonly string[],
          readonly string[],
          readonly string[],
        ])[] = [
          [ORDERS, ALL_LINES, ["orders", "lines"]],
          [[], withNames, ["lines"]],
          [byOrder, [], ["documents"]],
          [byProduct, [], ["documents"]],
        ];
        const found = wanted.filter(
          ([heads, rows]) =>
            heads.length === documents.length &&
            rows.length === lines.length &&
            heads.every((text, i) => fits(documents[i] ?? "", text)) &&
            rows.every((text, i) => fits(lines[i] ?? "", text)),
        );
        expect(found, `${where}: ${documents.join()} ${lines.join()}`).toHaveLength(1);
        expect(names, where).toEqual([
          ...(found[0]?.[2] ?? []),
          ...(list.length === 0 ? [] : ["list"]),
        ]);
        // The start of a document can always be read.
        expect(documents.filter((text) => text.startsWith(CLOSED))).toEqual([]);
        expect(list.length === 0 || list.join() === LIST.join(), where).toBe(true);
      }
    }
  });

  it("loses no order and no product on the way", () => {
    for (const p of FILM_AT) {
      for (const picture of picturesOf(p)) {
        const strengths = new Map(
          [...picture.surfaces, ...(picture.moving?.surfaces ?? [])].map(
            ({ key, strength }) => [key, strength] as const,
          ),
        );
        const has = (key: string) => strengths.get(key) ?? 0;
        TABLE.forEach(([order, product], n) => {
          const [i, k] = [ORDERS.indexOf(order), PRODUCTS.indexOf(product)];
          expect(Math.max(has(`order of ${n}`), has(`order ${i}`)), `${p.shot}`).toBeCloseTo(1, 6);
          expect(Math.max(has(`product of ${n}`), has(`product ${k}`)), `${p.shot}`).toBeCloseTo(
            1,
            6,
          );
        });
      }
    }
  });

  it("counts the documents that are open, also on the way", () => {
    // In the middle of the way, a document is half open.
    for (const p of FILM_AT.filter(({ shot }) => Math.abs((shot % 1) - 0.5) > 0.01)) {
      const picture = model(p).drawing;
      const { documents, number, word, words } = readIn(picture);
      if (words.some(({ key }) => key === "number") && /^documents? opened$/.test(word ?? "")) {
        const opened = documents.filter((text) => !text.includes(CLOSED));
        expect(`${opened.length}`, `at ${p.shot}`).toBe(number);
      }
    }
  });

  it("does not change what the large number counts while a person can read it", () => {
    const seen = FILM_AT.map((p) => {
      const picture = model(p).drawing;
      const strength = labelsOf(picture).find(({ key }) => key === "word")?.strength ?? 0;
      return { noun: (textOf(picture, "word") ?? "").replace("documents", "document"), strength };
    });
    const changes = seen.filter(({ noun, strength }, i) => {
      const before = seen[i - 1];
      return (
        before !== undefined && before.noun !== noun && Math.min(before.strength, strength) > 0.2
      );
    });
    expect(changes).toEqual([]);
  });

  it("moves each part slowly enough to follow it", () => {
    const placesOf = (p: DocumentParams, form: "drawing" | "tall") => {
      const picture = model(p)[form];
      const all = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])];
      return new Map(all.map(({ key, outline: [corner = [0, 0]] }) => [key, corner] as const));
    };
    for (const form of ["drawing", "tall"] as const) {
      const places = FILM_AT.map((p) => placesOf(p, form));
      const steps = places.flatMap((now, i) =>
        [...now].map(([key, [x, y]]) => {
          const [a, b] = places[i - 1]?.get(key) ?? [x, y];
          return { key, at: FILM_AT[i]?.shot, far: Math.hypot(x - a, y - b) };
        }),
      );
      expect(steps.filter(({ far }) => far > FAR)).toEqual([]);
    }
  });

  it("puts a part of a line under the start of its document before it goes", () => {
    const seen = new Set<string>();
    for (const p of FILM_AT.filter(({ shot }) => FILM.at(shot).by.order > 0)) {
      for (const picture of picturesOf(p)) {
        for (const { key, strength } of picture.surfaces) {
          const n = /^order of (\d)$/.exec(key)?.[1];
          if (n === undefined || strength === 1) {
            continue;
          }
          const [part, start] = [
            boxOf(picture, key),
            boxOf(picture, `order ${ORDERS.indexOf(TABLE[Number(n)]?.[0] ?? "")}`),
          ];
          expect(part.left >= start.left && part.right <= start.right, `${key} at ${p.shot}`).toBe(
            true,
          );
          expect(part.top >= start.top - 1e-6 && part.bottom <= start.bottom + 1e-6).toBe(true);
          seen.add(key);
        }
      }
    }
    expect(seen.size).toBe(TABLE.length);
  });

  it("takes the numbers of the list from the lines: under the tables on a phone, else over them", () => {
    const [start, way] = [shotOf("list") - 1, shotOf("list") - 0.5];
    const near = picturesOf({ ...REST, shot: start + 0.01 });
    const [wide, tall] = picturesOf({ ...REST, shot: way });
    const isEntry = ({ key }: { readonly key: string }) => key.startsWith("entry");
    expect(wide?.moving?.surfaces.filter(isEntry)).toHaveLength(TABLE.length);
    expect(tall?.moving?.surfaces.filter(isEntry)).toEqual([]);
    // The first parts of a picture are under the later ones.
    expect(tall?.surfaces.slice(0, TABLE.length).every(isEntry)).toBe(true);
    for (const { surfaces, moving } of near) {
      const all = [...surfaces, ...(moving?.surfaces ?? [])];
      TABLE.forEach((_, n) => {
        const [part, line] = [`entry product ${n}`, `order of ${n}`].map(
          (key) => all.find((one) => one.key === key)?.outline[0],
        );
        expect(part?.[0]).toBeCloseTo(line?.[0] ?? Number.NaN, 0);
        expect(part?.[1]).toBeCloseTo(line?.[1] ?? Number.NaN, 0);
      });
    }
  });

  it("gives each line a copy of its order, with the name", () => {
    for (const picture of picturesOf({ ...REST, shot: shotOf("with names") - 0.5 })) {
      const { moving } = picture;
      TABLE.forEach(([order], n) => {
        const strength = moving?.surfaces.find(({ key }) => key === `copy ${n}`)?.strength;
        expect(strength).toBe(1);
        // The copies of one order start at one place. The first one has its words from the start.
        const isFirst = TABLE.findIndex(([other]) => other === order) === n;
        const [number, name] = ["number", "name"].map((word) =>
          textOf(picture, `copy ${n}-${word}`),
        );
        expect(`${number} ${name}`).toBe(isFirst ? order : "undefined undefined");
      });
    }
  });

  it("has the name of each table and of the list above its first row", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const { words, strips, names, documents, lines } = readIn(picture);
        const starts = strips.map(({ first }) => first);
        for (const name of names) {
          const isListed = name === "list";
          const [[left], [, low]] = words.find((one) => one.words === name)?.letters ?? [
            [0, 0],
            [0, 0],
          ];
          const below = starts
            .filter(({ key }) => key.startsWith("list") === isListed)
            .filter(({ box }) => Math.abs(box.left - left) < 1);
          const top = Math.min(...below.map(({ box }) => box.top));
          const where = `${name} in ${FILM.names[p.shot]}`;
          expect(top - low, where).toBeGreaterThan(0.5);
          expect(top - low, where).toBeLessThan(5);
          if (isListed) {
            // On a phone, the list has two columns.
            expect(below.length, where).toBeGreaterThan(1);
          } else {
            expect(below.length, where).toBe((name === "lines" ? lines : documents).length);
          }
        }
      }
    }
  });

  it("has round ends at a row and at a document, and no round corner between two parts", () => {
    const corners = (picture: Drawing<string>, key: string): readonly [boolean, boolean] => {
      const { left, right, top } = boxOf(picture, key);
      const outline = picture.surfaces.find((one) => one.key === key)?.outline ?? [];
      const has = (x: number) => outline.some(([a, b]) => Math.hypot(a - x, b - top) < 0.01);
      return [!has(left), !has(right)];
    };
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const { tiles, strips } = readIn(picture);
        const firsts = strips.map(({ first }) => first.key);
        const lasts = strips.map(({ last }) => last.key);
        for (const { key } of tiles) {
          expect(corners(picture, key), `${key} in ${FILM.names[p.shot]}`).toEqual([
            firsts.includes(key),
            lasts.includes(key),
          ]);
        }
      }
    }
  });

  it("has no start of a product before a part of a line is at its place", () => {
    for (const p of FILM_AT) {
      for (const { surfaces, moving } of picturesOf(p)) {
        const all = [...surfaces, ...(moving?.surfaces ?? [])];
        for (const start of all.filter(({ key }) => /^product \d$/.test(key))) {
          const part = all.find(
            ({ key, outline }) =>
              key.startsWith("product of") && outline.join() === start.outline.join(),
          );
          expect(start.strength === 1 || part !== undefined, `${start.key} at ${p.shot}`).toBe(
            true,
          );
        }
      }
    }
  });

  it("has two colors for the orders and the products, and cream only for the number", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      for (const picture of picturesOf(p)) {
        for (const { key, parts } of labelsOf(picture)) {
          expect(
            parts.map(({ tone }) => tone === "answer"),
            key,
          ).toEqual([key === "number"]);
        }
      }
    }
    // A word is dark on a bright part, and light on a quiet one.
    for (const picture of CHOICES.flatMap(picturesOf)) {
      const { tiles, asks } = readIn(picture);
      for (const { key, isBright } of [...tiles, ...asks]) {
        for (const { parts } of wordsOn([key], picture)) {
          expect(
            parts.map(({ tone }) => tone),
            key,
          ).toEqual([isBright ? "dark" : "text"]);
        }
      }
      // Each word of the picture is on one of them, or it is the name of a table, or it is at the number.
      expect(
        wordsOn(
          [...tiles, ...asks].map(({ key }) => key),
          picture,
        ),
      ).toHaveLength(picture.labels.length - readIn(picture).names.length - 2);
    }
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const { tone, word } of readIn(model(p).drawing).tiles) {
        expect(tone === "order" || word === CLOSED || PRODUCTS.includes(word), word).toBe(true);
        expect(tone === "product" || word === CLOSED || /^\d( \w+)?$/.test(word), word).toBe(true);
      }
    }
    expect(tones).toMatchObject({ order: "sym-1", product: "sym-2", answer: "sym-3" });
  });

  it("is in its frame at each moment, with each key once and no text on a text", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      const { drawing, tall } = model(p);
      const where = `${p.shot} ${p.store} ${p.ask}`;
      expect(outsideOf(drawing, 84), where).toEqual([]);
      expect(outsideOf(tall, 40), where).toEqual([]);
      expect([drawing, tall].flatMap(doubleKeys), where).toEqual([]);
      expect([drawing, tall].flatMap(textsOnTexts), where).toEqual([]);
    }
  });

  it("has no jump and no flash: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (t: number) => model(paramsAt(t))[form];
      expect(jumpsOf(pictureAt, scene.duration)).toEqual([]);
      expect(
        flashesIn(
          FILM_AT.map((p) => model(p)[form]),
          3,
        ),
      ).toEqual([]);
    }
  });

  it("is the same at the end of the film and at the start of the person", () => {
    expect(paramsAt(0)).toEqual(REST);
    expect(paramsAt(scene.duration)).toEqual({ ...REST, shot: LAST });
    const seen = [LAST - 1e-9, LAST].map((shot) =>
      picturesOf({ ...REST, shot }).map((picture) => {
        const { documents, bright, asks, number, word } = readIn(picture);
        return {
          documents,
          bright,
          asks: asks.map((ask) => [ask.word, ask.isBright]),
          number,
          word,
        };
      }),
    );
    expect(seen[0]).toEqual(seen[1]);
  });
});

const is = (seen: Seen, number: string): boolean => `${seen.number} ${seen.word}` === number;
const same = (texts: readonly string[], ...wanted: readonly string[]): boolean =>
  sorted(texts).join() === sorted(wanted).join();
const inTables = (seen: Seen): boolean =>
  seen.documents.join() === ORDERS.join() && seen.lines.length === TABLE.length;
const isStore = (seen: Seen, store: Store, isOpen: (start: string) => boolean): boolean =>
  seen.documents.join() === documentsOf(store, isOpen).join();
const never = () => false;
const always = () => true;
const DORA = "4 Dora | ink | cup | bag";

/** The film: each sentence, and what must be true when it ends. */
const STORY: readonly (readonly [caption: string, isTrue: (end: Seen) => readonly boolean[]])[] = [
  [
    "Five orders, and their nine lines.",
    (end) => [end.documents.length === 5, end.lines.length === 9, end.bright.length === 14],
  ],
  [
    "Each line has the order number.",
    (end) => [same(end.bright, ...ORDERS, ...TABLE.map(([order]) => numberOf(order)))],
  ],
  [
    "Dora’s order: one row, three lines.",
    (end) => [same(end.bright, "4 Dora", "4 | ink", "4 | cup", "4 | bag")],
  ],
  [
    "So we read in two places.",
    (end) => [is(end, "2 places"), same(end.bright, "4 Dora", "4 | ink", "4 | cup", "4 | bag")],
  ],

  ["Now put each line into its order.", (end) => [isStore(end, BY_ORDER, always)]],
  ["Each order is one document.", (end) => [end.documents.length === 5, end.bright.length === 5]],
  [
    "All of Dora’s order is in one place.",
    (end) => [is(end, "1 place"), same(end.bright, DORA), end.documents.includes(DORA)],
  ],

  [
    "Now close all documents.",
    (end) => [isStore(end, BY_ORDER, never), same(end.bright, ...ORDERS)],
  ],
  ["A closed one is not read yet.", (end) => [isStore(end, BY_ORDER, never)]],
  ["To find all bags, how many open?", (end) => [isStore(end, BY_ORDER, never)]],
  [
    "Open them one by one.",
    (end) => [is(end, "3 documents opened"), isStore(end, BY_ORDER, (start) => start < "4")],
  ],
  [
    "The fourth one has a bag.",
    (end) => [is(end, "4 documents opened"), same(end.bright, DORA), end.documents[3] === DORA],
  ],
  [
    "Is there one more? Open the last.",
    (end) => [is(end, "5 documents opened"), same(end.bright, "4 Dora | bag", "5 Eva | pen")],
  ],
  [
    "Five open, four for nothing.",
    (end) => [is(end, "5 documents opened"), same(end.bright, "4 Dora | bag")],
  ],
  [
    "So far, one way in: the order.",
    (end) => [isStore(end, BY_ORDER, never), same(end.bright, ...ORDERS)],
  ],
  ["And the two tables?", (end) => [inTables(end), end.lines.every((text) => text === "? | ?")]],
  [
    "They must read all lines, too.",
    (end) => [end.lines.join() === ALL_LINES.join(), same(end.bright, "4 Dora", "4 | bag")],
  ],

  ["List the orders of each product.", (end) => [inTables(end), end.list.join() === LIST.join()]],
  ["The bag is in order 4.", (end) => [same(end.bright, "4 Dora", "4 | bag", "bag | 4")]],
  [
    "Read one line, and Dora’s row.",
    (end) => [
      end.lines.filter((text) => text !== "? | ?").join() === "4 | bag",
      same(end.bright, "4 Dora", "4 | bag", "bag | 4"),
    ],
  ],
  [
    "And it helps the documents, too.",
    (end) => [
      is(end, "1 document opened"),
      isStore(end, BY_ORDER, (start) => start === "4 Dora"),
      same(end.bright, "4 Dora | bag", "bag | 4"),
    ],
  ],
  ["A new line must update the list.", (end) => [same(end.bright, ...LIST)]],

  ["Take the lines out again.", (end) => [inTables(end), end.list.length === 0]],
  [
    "Each line gets its customer.",
    (end) => [
      end.lines.join() === TABLE.map((row) => row.join(" | ")).join(),
      end.bright.length === 9,
    ],
  ],
  ["Then put it into its product.", (end) => [isStore(end, BY_PRODUCT, always)]],
  [
    "Who buys a bag? One opens.",
    (end) => [is(end, "1 document opened"), isStore(end, BY_PRODUCT, (start) => start === "bag")],
  ],
  [
    "But Dora’s order? All four open.",
    (end) => [is(end, "4 documents opened"), isStore(end, BY_PRODUCT, always)],
  ],
  [
    "And “Dora” is there three times.",
    (end) => [is(end, "3 copies of the name"), same(end.bright, "4 Dora", "4 Dora", "4 Dora")],
  ],
  ["To rename her, change all three.", (end) => [same(end.bright, "4 Dora", "4 Dora", "4 Dora")]],
  [
    "With each pen sold, “pen” grows.",
    (end) => [
      end.number === undefined,
      same(end.bright, "pen | 1 Ana | 2 Ben | 3 Cem | 5 Eva"),
      isStore(end, BY_PRODUCT, always),
    ],
  ],
  [
    "Store it for the usual question.",
    (end) => [is(end, "4 documents opened"), end.asks.length === 9],
  ],
  [
    "Get Dora’s order: open only one.",
    (end) => [
      is(end, "4 documents opened"),
      end.asks.length === 9,
      end.asks
        .filter(({ isBright }) => isBright)
        .map(({ word }) => word)
        .join() === "4 Dora",
    ],
  ],
];

describe("the words", () => {
  it("are the sentences of the story, and each one is true for its picture", () => {
    const all = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
    expect(all).toEqual(STORY.map(([caption]) => caption));
    const ends = new Map<string, number>();
    for (let n = 0; n < scene.duration * 20; n++) {
      ends.set(scene.frame(n / 20, {}).caption, n / 20);
    }
    for (const [caption, isTrue] of STORY) {
      for (const picture of picturesOf(paramsAt(ends.get(caption) ?? 0))) {
        const seen = readIn(picture);
        const checks = isTrue(seen);
        expect(checks, `${caption} ${seen.documents.join()} ${seen.bright.join()}`).toEqual(
          checks.map(() => true),
        );
      }
    }
  });

  it("open the documents from the first to the last, and the one that opens now is bright", () => {
    ORDERS.forEach((order, i) => {
      const seen = readIn(model({ ...REST, shot: shotOf(`open ${i + 1}`) }).drawing);
      expect(seen.bright.some((text) => text === [order, ...productsOf(order)].join(" | "))).toBe(
        true,
      );
      expect(seen.documents).toEqual(documentsOf(BY_ORDER, (start) => ORDERS.indexOf(start) <= i));
      expect(`${seen.number} ${seen.word}`).toBe(
        i === 0 ? "1 document opened" : `${i + 1} documents opened`,
      );
    });
    // On the way from the tables to the documents, the row of the list stays bright.
    const { bright } = readIn(model({ ...REST, shot: shotOf("closed, with a list") }).drawing);
    expect(sorted(bright)).toEqual(sorted(["4 Dora", "bag | 4"]));
  });

  it("reply to each answer of the person", () => {
    const said = [0, 1, 2, 3].map((guess) =>
      captionsOf(scene, "bag", guess === 0 ? {} : { guess }).find((words) =>
        /one by one/.test(words),
      ),
    );
    expect(said).toEqual([
      "Open them one by one.",
      ...GUESSES.map((guess) => `You said ${guess}. Open them one by one.`),
    ]);
    expect(GUESSES).toContain(`${ORDERS.length}`);
  });

  test.prop([
    fc.double({ min: 0, max: 1, noNaN: true }),
    fc.record({
      guess: fc.double({ min: -2, max: 9, noNaN: true }),
      store: fc.double({ min: -2, max: 9, noNaN: true }),
      ask: fc.double({ min: -2, max: 19, noNaN: true }),
    }),
  ])("are there for each number of a link", (share, overrides) => {
    const { caption, params } = scene.frame(share * scene.duration, overrides);
    expect(caption).toMatch(/[.?]$/);
    expect(ASKS[params.ask ?? -1]).toBeDefined();
    expect(OPENED.pen?.[params.store ?? -1]).toBeDefined();
  });

  it("are true for each choice of the person", () => {
    for (const { store, ask } of CHOICES) {
      const { caption } = scene.frame(scene.duration, { store, ask });
      const word = ASKS[ask] ?? "";
      const count = OPENED[word]?.[store];
      const wanted =
        store === OWN.store && ask === OWN.ask
          ? "Get Dora’s order: open only one."
          : isOrder(word) !== isByProduct(store)
            ? "One document has all of it."
            : hasList(store)
              ? `The list names ${count} of ${isByProduct(store) ? 4 : 5} documents.`
              : `No list, so all ${count} must open.`;
      expect(caption, `${word} in ${store}`).toBe(wanted);
    }
  });
});
