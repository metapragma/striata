import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, inkOn, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
} from "../../test/picture";
import { type CountParams, GUESSES, lightOf, model, PICKS, type Tone } from "./math";
import { LIGHTS } from "./math/story";
import { scene } from "./scene";

/** The data of the scene, written one more time. */
const SPEAKS = ["10 Danish", "10 English", "10 Polish", "20 Spanish", "30 Spanish", "50 English"];
const FLIES = ["10 OS1 Mon", "10 OS2 Fri", "20 LM7 Mon", "40 OS1 Fri", "50 KV3 Tue", "50 KV4 Fri"];
const idOf = (row: string): string => row.split(" ")[0] ?? "";

/** The join in a second way: for each row of the one table, all rows of the other table with its id. */
const joinOf = (speaks: readonly string[], flies: readonly string[]): readonly string[] =>
  speaks.flatMap((a) => flies.filter((b) => idOf(a) === idOf(b)).map((b) => `${a} | ${b}`)).sort();
const JOIN = joinOf(SPEAKS, FLIES);
const without = (rows: readonly string[], index: number) => rows.filter((_, i) => i !== index);

const share = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const upTo = (most: number) => fc.oneof(fc.nat(most), between(0, most));
const params: fc.Arbitrary<CountParams> = fc
  .record({
    guess: fc.nat(GUESSES.length),
    place: upTo(2),
    paired: upTo(6),
    light: upTo(Object.keys(LIGHTS).length - 1),
    kept: share,
    sums: upTo(5),
    once: share,
    pick: fc.constant(0),
  })
  // The motions follow one after the other, as in the steps.
  .map((p) => {
    const paired = p.place < 1 ? 0 : p.place > 1 ? 6 : p.paired;
    const kept = p.place > 1 ? 1 : paired < 6 ? 0 : p.kept;
    return p.place < 2 ? { ...p, paired, kept, sums: 0, once: 0 } : { ...p, paired, kept };
  });

const START: CountParams = {
  guess: 0,
  place: 0,
  paired: 0,
  light: lightOf("tables"),
  kept: 0,
  sums: 0,
  once: 0,
  pick: 0,
};
const GRID: CountParams = { ...START, place: 1, paired: 6, light: lightOf("all") };
const KEPT: CountParams = { ...GRID, kept: 1, light: lightOf("kept") };
const END: CountParams = { ...KEPT, place: 2, sums: 5, light: lightOf("end") };

type Picture = Drawing<Tone>;
const formsOf = (p: CountParams): readonly Picture[] => [model(p).drawing, model(p).tall];

/** The words of a tile, in the order of the columns of its table. */
const wordsIn = (picture: Picture, key: string, columns: readonly string[]): string =>
  columns.map((column) => textOf(picture, `${key}-${column}`) ?? "?").join(" ");
const rowIn = (picture: Picture, i: number) => wordsIn(picture, `row-${i}`, ["id", "language"]);
const flightIn = (picture: Picture, j: number) =>
  wordsIn(picture, `column-${j}`, ["id", "code", "day"]);

/** The pairs that the picture has: for each one, the words of its row and of its flight. */
function pairsIn(picture: Picture): readonly { row: number; column: number; words: string }[] {
  return picture.surfaces.flatMap(({ key }) => {
    const [, i = "", j = ""] = /^pair-(\d)-(\d)-left$/.exec(key) ?? [];
    if (i === "") {
      return [];
    }
    const [row, column] = [Number(i), Number(j)];
    // The pair says the same as the row at its side and the flight above it.
    expect(textOf(picture, `${key}-language`)).toBe(textOf(picture, `row-${i}-language`));
    expect(textOf(picture, `pair-${i}-${j}-top-code`)).toBe(textOf(picture, `column-${j}-code`));
    return [{ row, column, words: `${rowIn(picture, row)} | ${flightIn(picture, column)}` }];
  });
}
const wordsOfPairs = (picture: Picture) =>
  pairsIn(picture)
    .map(({ words }) => words)
    .sort();

/** The bright rows of the two tables, and the bright pairs. */
function brightIn(picture: Picture) {
  const bright = new Set(
    picture.surfaces.filter(({ light }) => light > 0.5).map(({ key }) => key.replace(/-left$/, "")),
  );
  const [rows, flights] = [SPEAKS, FLIES].map((table) => [...table.keys()]) as [number[], number[]];
  return {
    rows: [
      ...rows.filter((i) => bright.has(`row-${i}`)).map((i) => rowIn(picture, i)),
      ...flights.filter((j) => bright.has(`column-${j}`)).map((j) => flightIn(picture, j)),
    ],
    pairs: pairsIn(picture)
      .filter(({ row, column }) => bright.has(`pair-${row}-${column}`))
      .map(({ words }) => words)
      .sort(),
  };
}

/** A pair stands beside its row and below its flight. */
function expectCrossing(picture: Picture, row: number, column: number): void {
  const pair = [`pair-${row}-${column}-left`, `pair-${row}-${column}-top`].map((key) =>
    boxOf(picture, key),
  );
  const [side, upper] = [boxOf(picture, `row-${row}`), boxOf(picture, `column-${column}`)];
  expectClose(Math.min(...pair.map(({ left }) => left)) + 100, upper.left + 100);
  expectClose(Math.max(...pair.map(({ right }) => right)) + 100, upper.right + 100);
  expectClose(Math.min(...pair.map(({ top }) => top)) + 100, side.top + 100);
  expectClose(Math.max(...pair.map(({ bottom }) => bottom)) + 100, side.bottom + 100);
}

describe("the pairs", () => {
  it("are all pairs of a row and a flight, each where its two rows meet", () => {
    for (const picture of formsOf(GRID)) {
      expect(wordsOfPairs(picture)).toEqual(
        SPEAKS.flatMap((a) => FLIES.map((b) => `${a} | ${b}`)).sort(),
      );
      for (const { row, column } of pairsIn(picture)) {
        expectCrossing(picture, row, column);
      }
      expect(textOf(picture, "count-all")).toBe(`${SPEAKS.length * FLIES.length}`);
    }
  });

  it("with equal ids are the rows of the join", () => {
    for (const p of [KEPT, END]) {
      for (const picture of formsOf(p)) {
        expect(wordsOfPairs(picture)).toEqual(JOIN);
        for (const { row, column } of pairsIn(picture)) {
          expectCrossing(picture, row, column);
        }
        expect(textOf(picture, "count-answer")).toBe(`${JOIN.length}`);
        expect(textOf(picture, "count-all")).toBeUndefined();
      }
    }
  });

  it("have one example with two different ids", () => {
    for (const picture of formsOf({ ...GRID, light: lightOf("odd") })) {
      const bright = picture.surfaces.filter(({ light }) => light > 0.5).map(({ key }) => key);
      expect(bright.sort()).toEqual(["column-2", "pair-0-2-left", "pair-0-2-top", "row-0"]);
      expect(model(GRID).odd.map(String)).toEqual([idOf(SPEAKS[0] ?? ""), idOf(FLIES[2] ?? "")]);
    }
  });
});

/** The ids, and for each one what its box must have. */
const IDS = [...new Set([...SPEAKS, ...FLIES].map(idOf))].sort();

describe("the boxes", () => {
  it("have all rows with one id, and no other row", () => {
    for (const picture of formsOf(END)) {
      const grounds = picture.surfaces.filter(({ key }) => key.startsWith("ground-"));
      expect(grounds).toHaveLength(IDS.length);
      const found = grounds.map(({ key }) => {
        const ground = boxOf(picture, key);
        const inside = picture.surfaces
          .map((surface) => surface.key)
          .filter((other) => /^(row|column)-\d$/.test(other))
          .filter((other) => {
            const box = boxOf(picture, other);
            return (
              box.left >= ground.left &&
              box.right <= ground.right &&
              box.top >= ground.top &&
              box.bottom <= ground.bottom
            );
          });
        return inside
          .map((other) => {
            const index = Number(other.at(-1));
            return other.startsWith("row") ? rowIn(picture, index) : flightIn(picture, index);
          })
          .sort();
      });
      expect(found).toEqual(
        IDS.map((id) => [...SPEAKS, ...FLIES].filter((row) => idOf(row) === id).sort()),
      );
    }
  });

  test.prop([fc.nat(PICKS), share])(
    "say how many rows they have at each side, and how many pairs",
    (pick, once) => {
      const flies = without(FLIES, pick - 1 - SPEAKS.length);
      for (const picture of formsOf({ ...END, pick, once })) {
        // A row that goes away counts as long as it is more than half there.
        const speaks = SPEAKS.filter((_, i) => strengthOf(picture, `row-${i}`) > 0.5);
        IDS.forEach((id, b) => {
          const [left, top] = [speaks, flies].map(
            (rows) => rows.filter((row) => idOf(row) === id).length,
          ) as [number, number];
          expect(textOf(picture, `sum-${b}`)).toBe(`${left} × ${top} = ${left * top}`);
          // Each number has the color of its rows.
          const tones = labelsOf(picture)
            .find((text) => text.key === `sum-${b}`)
            ?.parts.map(({ tone }) => (typeof tone === "string" ? tone : tone.to));
          expect(tones).toEqual(["language", "text", "flight", "text"]);
        });
        expect(textOf(picture, "count-answer")).toBe(`${joinOf(speaks, flies).length}`);
      }
    },
  );
});

describe("the boxes with each id one time", () => {
  it("keep the first row of each id", () => {
    for (const picture of formsOf({ ...END, once: 1 })) {
      const first = SPEAKS.filter((row, i) => idOf(row) !== idOf(SPEAKS[i - 1] ?? ""));
      expect(wordsOfPairs(picture)).toEqual(joinOf(first, FLIES));
    }
  });

  it("are one row high, or have no row", () => {
    for (const picture of formsOf({ ...END, once: 1 })) {
      expect(picture.surfaces.filter(({ key }) => key.endsWith("-empty"))).toEqual([]);
      const rows = picture.surfaces.filter(({ key }) => /^row-\d$/.test(key));
      expect(rows.map(({ key }) => idOf(rowIn(picture, Number(key.at(-1)))))).toEqual([
        ...new Set(SPEAKS.map(idOf)),
      ]);
      // A box goes as far below its one row as every other box with a row.
      const under = rows.map(({ key }) => {
        const row = boxOf(picture, key);
        const ground = picture.surfaces
          .filter((surface) => surface.key.startsWith("ground-"))
          .map((surface) => boxOf(picture, surface.key))
          .find((box) => box.left <= row.left && box.top <= row.top && box.bottom >= row.bottom);
        return (ground?.bottom ?? 0) - row.bottom;
      });
      for (const space of under) {
        expect(space).toBeGreaterThan(0);
        expectClose(space + 100, (under[0] ?? 0) + 100);
        expect(space).toBeLessThan(2);
      }
    }
  });
});

describe("a row that the person takes away", () => {
  test.prop([fc.integer({ min: 1, max: PICKS })])("takes all of its pairs with it", (pick) => {
    const [speaks, flies] = [
      without(SPEAKS, pick - 1),
      without(FLIES, pick - 1 - SPEAKS.length),
    ] as const;
    const joined = joinOf(speaks, flies);
    const { taken, drawing, tall } = model({ ...END, pick });
    const row = [...SPEAKS, ...FLIES][pick - 1] ?? "";
    const others = pick > SPEAKS.length ? SPEAKS : FLIES;
    const partners = others.filter((other) => idOf(other) === idOf(row)).length;
    expect(taken).toEqual({
      name: `${row.split(" ")[1]} ${idOf(row)}`,
      partner: others === SPEAKS ? "language" : "flight",
      less: partners,
      stay: joined.length,
    });
    expect(joined).toHaveLength(JOIN.length - partners);
    const said = scene.frame(scene.duration, { pick }).caption;
    expect(said).toBe(
      partners === 0
        ? `${taken?.name}: no ${taken?.partner}, still ${JOIN.length} rows.`
        : `${taken?.name}: ${partners} ${taken?.partner}${partners > 1 ? "s" : ""}, ${partners} row${partners > 1 ? "s" : ""} less.`,
    );
    for (const picture of [drawing, tall]) {
      expect(wordsOfPairs(picture)).toEqual(joined);
      // Only the box of this id is bright.
      expect(brightIn(picture)).toEqual({
        rows: [...without(SPEAKS, pick - 1), ...without(FLIES, pick - 1 - SPEAKS.length)].filter(
          (other) => idOf(other) === idOf(row),
        ),
        pairs: joined.filter((pair) => idOf(pair) === idOf(row)),
      });
    }
  });

  test.prop([fc.nat(PICKS)])(
    "is a click on this row, and a second click brings it back",
    (pick) => {
      for (const picture of formsOf({ ...END, pick })) {
        expect(picture.areas.map(({ set }) => set)).toEqual(
          Array.from({ length: PICKS }, (_, n) => ({ pick: n + 1 === pick ? 0 : n + 1 })),
        );
        picture.areas.forEach(({ label, corners, pressed }, n) => {
          expect(label).toBe(`Take away the row ${[...SPEAKS, ...FLIES][n]}`);
          expect(pressed).toBe(n + 1 === pick);
          const key = n < SPEAKS.length ? `row-${n}` : `column-${n - SPEAKS.length}`;
          const box = boxOf(picture, pressed ? `${key}-empty` : key);
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          expectClose(Math.min(...xs) + 100, box.left + 100);
          expectClose(Math.max(...xs) + 100, box.right + 100);
          expectClose(Math.min(...ys) + 100, box.top + 100);
          expectClose(Math.max(...ys) + 100, box.bottom + 100);
        });
      }
    },
  );
});

describe("the picture", () => {
  test.prop([params, fc.nat(PICKS)])("stays inside of its edges in both forms", (p, pick) => {
    for (const { drawing, tall } of [model(p), model({ ...END, pick })]) {
      expect(outsideOf(drawing, 800 / 9)).toEqual([]);
      expect(outsideOf(tall, 40)).toEqual([]);
    }
  });

  test.prop([params])("never lets one tile lie on another one", (p) => {
    for (const picture of formsOf(p)) {
      for (const kind of [/^(row|column|pair)-[\w-]*(?<!-empty)$/, /^ground/]) {
        const tiles = picture.surfaces
          .filter(({ key }) => kind.test(key))
          .map(({ key }) => ({ key, ...boxOf(picture, key) }));
        const small = 1e-6;
        const over = tiles.flatMap((a, n) =>
          tiles
            .slice(n + 1)
            .filter(
              (b) =>
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > small &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > small,
            )
            .map((b) => `${a.key} on ${b.key} at ${p.place}`),
        );
        expect(over).toEqual([]);
      }
    }
  });

  test.prop([params])("keeps the words of a tile apart, and inside of the tile", (p) => {
    for (const picture of formsOf(p)) {
      for (const { key } of picture.surfaces.filter((s) => /^(row|column)-\d$/.test(s.key))) {
        const tile = boxOf(picture, key);
        const words = labelsOf(picture)
          .filter((text) => text.key.startsWith(`${key}-`))
          .map((text) => ({ key: text.key, corners: lettersOf(text) }));
        for (const [n, { key: name, corners }] of words.entries()) {
          const [[left, top], [right, bottom]] = corners;
          expect([name, left > tile.left, right < tile.right]).toEqual([name, true, true]);
          expect([name, top > tile.top, bottom < tile.bottom]).toEqual([name, true, true]);
          for (const { key: other, corners: next } of words.slice(n + 1)) {
            const over =
              Math.min(right, next[1][0]) > Math.max(left, next[0][0]) &&
              Math.min(bottom, next[1][1]) > Math.max(top, next[0][1]);
            expect([name, other, p.place, over]).toEqual([name, other, p.place, false]);
          }
        }
      }
    }
  });

  test.prop([params, fc.nat(PICKS)])("shows the same story in both forms", (p, pick) => {
    for (const all of [p, { ...END, pick }]) {
      const [wide, tall] = formsOf(all).map((picture) => ({
        surfaces: picture.surfaces.map(({ key, light, strength }) => [key, light, strength]),
        labels: picture.labels.map(({ key, parts, strength }) => [key, parts, strength]),
        areas: picture.areas.map(({ label, pressed, set }) => [label, pressed, set]),
      }));
      expect(tall).toEqual(wide);
    }
  });

  test.prop([params, fc.nat(PICKS)])("has one name for each part", (p, pick) => {
    for (const picture of [...formsOf(p), ...formsOf({ ...END, pick })]) {
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  test.prop([params])("has dark words on a bright tile, and light words on a quiet tile", (p) => {
    for (const picture of formsOf({ ...p, once: 0 })) {
      for (const { key, light } of picture.surfaces.filter((s) => !/-empty$|^ground/.test(s.key))) {
        for (const { parts } of picture.labels.filter((text) => text.key.startsWith(`${key}-`))) {
          expect(parts.map(({ tone }) => tone)).toEqual([inkOn(light)]);
        }
      }
    }
  });

  test.prop([params])("has cream only for the number of the rows of the join", (p) => {
    for (const picture of formsOf(p)) {
      const cream = [...picture.surfaces, ...labelsOf(picture)]
        .filter((part) => JSON.stringify(part).includes('"answer"'))
        .map(({ key }) => key);
      expect(cream).toEqual(p.kept > 0.5 ? ["count-answer"] : []);
    }
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = JSON.stringify(model(p));
    model(other);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });
});

describe("the steps", () => {
  // The scene for a person who changes nothing, twenty times in each second.
  const RATE = 20;
  const moments = Array.from({ length: Math.floor(scene.duration * RATE) }, (_, i) => {
    const { params: values, caption } = scene.frame(i / RATE, {});
    const p = values as CountParams;
    return { t: i / RATE, caption, p, forms: formsOf(p) };
  });
  const captions = new Set(moments.map(({ caption }) => caption));

  it("say the numbers of the tables and of the join", () => {
    const rowsOf = (id: string) => joinOf(SPEAKS, FLIES).filter((row) => idOf(row) === id).length;
    const only = (rows: readonly string[], others: readonly string[]) =>
      IDS.find((id) => rows.some((r) => idOf(r) === id) && !others.some((r) => idOf(r) === id));
    expect(captions).toContain(`The first flight meets all ${SPEAKS.length} rows.`);
    expect(captions).toContain(`All ${SPEAKS.length * FLIES.length} pairs: this is the product.`);
    expect(captions).toContain(`${JOIN.length} pairs stay. This is the join.`);
    expect(captions).toContain(`${IDS.map(rowsOf).join(" + ")} = ${JOIN.length} rows.`);
    expect(captions).toContain("Each with each: 3 × 2 = 6 rows.");
    expect(rowsOf("10")).toBe(6);
    expect(captions).toContain(`Id ${only(SPEAKS, FLIES)} has no flight, so no row.`);
    expect(captions).toContain(`Id ${only(FLIES, SPEAKS)} has no language, so no row.`);
    // One flight of the first id is in the join as often as this id has languages.
    const copies = JOIN.filter((row) => row.endsWith("10 OS1 Mon")).length;
    expect(captions).toContain(`Now this flight stands ${copies} times.`);
    const flightsOf = FLIES.filter((row) => idOf(row) === "10").length;
    expect(captions).toContain(`Count the flights of id 10: ${rowsOf("10")}.`);
    expect(captions).toContain(`But id 10 has only ${flightsOf}.`);
  });

  it("answer each guess", () => {
    const after = scene.steps[0]?.end ?? 0;
    expect(scene.frame(after - 0.5, {}).caption).toBe("Let us count them.");
    GUESSES.forEach((rows, n) => {
      const reply = scene.frame(after - 0.5, { guess: n + 1 }).caption;
      expect(reply.startsWith(rows === `${JOIN.length}` ? "Yes" : "It is not")).toBe(true);
      expect(reply).toContain(` ${rows}.`);
    });
  });

  it("light what the words name", () => {
    const withId = (id: string, rows = [...SPEAKS, ...FLIES]) => rows.filter((r) => idOf(r) === id);
    const pairsOf = (id: string) => JOIN.filter((row) => idOf(row) === id);
    const every = [...SPEAKS, ...FLIES];
    const product = SPEAKS.flatMap((a) => FLIES.map((b) => `${a} | ${b}`)).sort();
    const [danish, english, monday, other] = [
      "10 Danish",
      "10 English",
      "10 OS1 Mon",
      "20 LM7 Mon",
    ];
    // For the last moment of each caption: the bright rows and the bright pairs.
    const cases: readonly [words: string, rows: readonly string[], pairs: readonly string[]][] = [
      [`The first flight meets`, [...SPEAKS, monday], SPEAKS.map((row) => `${row} | ${monday}`)],
      ["So does each other flight", every, product],
      ["All 36 pairs", every, product],
      ["This pair mixes ids 10 and 20.", [danish, other], [`${danish} | ${other}`]],
      ["Keep only pairs", every, JOIN],
      ["pairs stay", every, JOIN],
      ["Id 10: 3 languages and 2 flights.", withId("10"), pairsOf("10")],
      ["Each with each", withId("10"), pairsOf("10")],
      ["Id 30 has no flight", withId("30"), []],
      ["Id 40 has no language", withId("40"), []],
      ["= 9 rows", [], JOIN],
      ["For each id", every, JOIN],
      ["Now this flight", [monday], pairsOf("10").filter((pair) => pair.endsWith(monday))],
      ["Count the flights of id 10", withId("10"), pairsOf("10")],
      ["But id 10", withId("10", FLIES), []],
      ["So count them", withId("10", FLIES), []],
      ["What if each id", SPEAKS.filter((r) => ![english, "10 Polish"].includes(r)), []],
      ["the id is a key", SPEAKS.filter((r) => ![english, "10 Polish"].includes(r)), []],
      ["Click on a row", every, JOIN],
    ];
    for (const [words, rows, pairs] of cases) {
      const found = moments.findLast(({ caption }) => caption.includes(words));
      expect(found, words).toBeDefined();
      for (const picture of found?.forms ?? []) {
        expect([words, brightIn(picture)]).toEqual([words, { rows, pairs: [...pairs].sort() }]);
      }
    }
  });

  it("never let a part flash", () => {
    const flashes = [0, 1].flatMap((form) =>
      flashesIn(
        moments.map(({ forms }) => forms[form] as Picture),
        RATE / 2,
      ),
    );
    expect(flashes).toEqual([]);
  });

  it("never let a word jump", () => {
    // The way of a word between two moments, in hundredths of the picture height.
    const far = 9;
    const jumps = moments.slice(1).flatMap(({ t, forms }, i) =>
      forms.flatMap((picture, form) => {
        const old = new Map(
          labelsOf(moments[i]?.forms[form] ?? picture)
            .filter(({ strength }) => strength > 0.2)
            .map((text) => [text.key, text]),
        );
        return labelsOf(picture)
          .filter(({ strength }) => strength > 0.2)
          .filter((text) => {
            const from = old.get(text.key);
            return (
              from !== undefined &&
              wordsOf(from) === wordsOf(text) &&
              Math.hypot(text.at[0] - from.at[0], text.at[1] - from.at[1]) > far
            );
          })
          .map(({ key }) => `${key} at ${t}`);
      }),
    );
    expect(jumps).toEqual([]);
  });
});
