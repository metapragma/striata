import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, type Label, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { captionsOf, restsOf } from "../../test/film";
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
import { type Bill, model, OWN, type SheetParams, shotOf, type Tone } from "./math";
import { FILM, NOTES, QUESTION_IDS, QUESTIONS, type QuestionId } from "./math/film";
import {
  ALL_COLUMNS,
  BLOCKS,
  blocksOf,
  COLUMNS,
  CUTS,
  type Cut,
  columnsAfter,
  columnsIn,
  DAYS,
  DAYS_AFTER,
  FILES,
  type Question,
  RIGHTS,
  ROOM,
  runsOf,
  SALES,
  USERS,
} from "./math/sheet";
import { scene } from "./scene";

const START: SheetParams = { shot: 0, guess: 0, ...OWN };
const at = (shot: string): SheetParams => ({ ...START, shot: shotOf(shot) });
type Picture = Drawing<Tone>;
type Sides = ReturnType<typeof boxOf>;
const formsOf = (p: SheetParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => (strength ?? 1) > 0.02);
const wordsIn = (picture: Picture, key: RegExp): readonly string[] =>
  shown(picture)
    .filter((text) => key.test(text.key))
    .map(wordsOf);

const ROWS = SALES.map((_, i) => i + 1);
const PLACES = COLUMNS.map((_, i) => i + 1);

/** The bill of a question from its cells, in the words of each cut: a second way. */
function billByHand({ columns, row }: Question): Bill & { readonly wasteDown: number } {
  const across = new Set<number>();
  const down = new Set<number>();
  let cells = 0;
  for (const one of ROWS) {
    for (const column of PLACES) {
      if (columns.includes(column) && (row === 0 || row === one)) {
        cells += 1;
        // Two rows are one block: 1 and 2, 3 and 4, and so on.
        across.add(one % 2 === 1 ? one : one - 1);
        down.add(column);
      }
    }
  }
  return {
    columns: columns.length,
    cells,
    across: across.size,
    down: down.size,
    wasteAcross: 12 * across.size - cells,
    wasteDown: 12 * down.size - cells,
  };
}

const own = fc
  .record({
    cut: fc.constantFrom(0, 1),
    columns: fc.integer({ min: 1, max: ALL_COLUMNS }),
    sale: fc.integer({ min: 0, max: SALES.length }),
  })
  .map((values): SheetParams => ({ ...at("try"), ...values }));
const questionOf = ({ columns, sale }: SheetParams): Question => ({
  columns: columnsIn(columns),
  row: sale,
});
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<SheetParams> = fc.oneof(film, own);

describe("the sheet", () => {
  it("has 6 blocks with 12 cells each, for both cuts", () => {
    expect(SALES.map((sale) => sale.length)).toEqual(ROWS.map(() => COLUMNS.length));
    expect(RIGHTS.map((user) => user.length)).toEqual(ROWS.map(() => FILES.length));
    expect(USERS).toHaveLength(SALES.length);
    expect([BLOCKS, ROOM]).toEqual([6, 12]);
    for (const cut of CUTS) {
      // Each cell alone needs one block, and each block is for 12 of the cells.
      const blocks = ROWS.flatMap((row) =>
        PLACES.flatMap((column) => blocksOf(cut, { columns: [column], row })),
      );
      const often = PLACES.map((block) => blocks.filter((one) => one === block).length);
      expect(blocks).toHaveLength(72);
      expect(often).toEqual([12, 12, 12, 12, 12, 12]);
    }
  });

  it("has the sales in the order of the days, and the days have 4 groups", () => {
    const days = SALES.map(([day]) => day);
    expect(runsOf(days)).toEqual([
      { value: "Mon", first: 1, long: 3 },
      { value: "Tue", first: 4, long: 4 },
      { value: "Wed", first: 8, long: 2 },
      { value: "Thu", first: 10, long: 3 },
    ]);
  });

  test.prop([fc.array(fc.constantFrom("a", "b", "c"), { maxLength: 20 })])(
    "has groups of equal neighbours that give the list again",
    (values) => {
      const runs = runsOf(values);
      expect(runs.flatMap(({ value, long }) => Array.from({ length: long }, () => value))).toEqual(
        values,
      );
      for (const [i, { value, first }] of runs.entries()) {
        expect(value).not.toBe(runs[i - 1]?.value);
        expect(values[first - 1]).toBe(value);
      }
    },
  );

  test.prop([own])("has the blocks of a question", (p) => {
    const { own: bill } = model(p);
    expect(billByHand(questionOf(p))).toMatchObject(bill);
    // The rule of the scene: the cut across counts the rows, and the cut down counts the columns.
    expect([bill.across, bill.down]).toEqual([p.sale === 0 ? 6 : 1, bill.columns]);
  });

  test.prop([fc.integer({ min: 1, max: ALL_COLUMNS }), fc.integer({ min: 1, max: 6 })])(
    "lets a column come or go with a click, and never has no column",
    (number, column) => {
      const [before, after] = [columnsIn(number), columnsIn(columnsAfter(number, column))];
      if (before.length === 1 && before[0] === column) {
        expect(after).toEqual(PLACES);
      } else if (before.includes(column)) {
        expect(after).toEqual(before.filter((one) => one !== column));
      } else {
        expect(after).toEqual([...before, column].sort());
      }
    },
  );
});

/** The rows and the columns of the bright cells. */
const brightIn = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ key, strength, light }) => key.startsWith("cell") && strength * light > 0.99)
    .map(({ key }) => key.replace("cell ", ""));
const cellsBy = ({ columns, row }: Question): readonly string[] =>
  ROWS.filter((one) => row === 0 || row === one).flatMap((one) =>
    columns.map((column) => `${one} ${column}`),
  );
const readIn = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ key, strength }) => key.startsWith("read") && strength > 0.99)
    .map(({ key }) => key.replace("read ", ""));
/** The cut that the picture shows, or none. */
const cutIn = (picture: Picture): readonly Cut[] =>
  CUTS.filter((cut) => PLACES.every((block) => strengthOf(picture, `${cut} ${block}`) === 1));

/** The words of a bill. A question about rights has no line about the cells for nothing. */
function wordsOfBill(
  { across, down, wasteAcross, wasteDown }: ReturnType<typeof billByHand>,
  cut: Cut,
): readonly string[] {
  const [blocks, waste] = cut === "across" ? [across, wasteAcross] : [down, wasteDown];
  return [
    `${blocks}`,
    `${blocks === 1 ? "block" : "blocks"} to read`,
    `${waste} ${waste === 1 ? "cell" : "cells"} for nothing`,
  ];
}

type Moment = readonly [cut: Cut | null, question: QuestionId | null, read: readonly Cut[]];
const BOTH = CUTS;
const MOMENTS: Readonly<Record<string, Moment>> = {
  sheet: [null, null, []],
  across: ["across", null, []],
  sum: ["across", "sum", []],
  "sum across": ["across", "sum", ["across"]],
  "other cut": ["across", "sum", ["across"]],
  joined: [null, "sum", ["across"]],
  down: ["down", "sum", ["across"]],
  "sum down": ["down", "sum", BOTH],
  sale: ["down", "sale", []],
  "sale down": ["down", "sale", ["down"]],
  place: ["down", "sale", ["down"]],
  "sale joined": [null, "sale", ["down"]],
  "sale cut": ["across", "sale", ["down"]],
  "sale across": ["across", "sale", BOTH],
  two: ["down", "two", BOTH],
  three: ["down", "three", BOTH],
  four: ["down", "four", BOTH],
  five: ["down", "five", BOTH],
  six: ["down", "six", BOTH],
  both: ["down", "two", BOTH],
  alike: ["down", null, []],
  packed: ["down", null, []],
  find: ["down", null, []],
  change: ["down", null, []],
  open: ["down", null, []],
  rights: ["down", null, []],
  file: ["down", "file", []],
  "file down": ["down", "file", ["down"]],
  user: ["down", "user", []],
  "user down": ["down", "user", ["down"]],
  "user joined": [null, "user", ["down"]],
  "user cut": ["across", "user", ["down"]],
  "user across": ["across", "user", BOTH],
  try: ["across", "sum", BOTH],
};

describe("the film", () => {
  it("shows its cut, its question and the blocks that were read at each stop", () => {
    expect(Object.keys(MOMENTS)).toEqual(FILM.names);
    for (const [name, [cut, id, read]] of Object.entries(MOMENTS)) {
      const question = id === null ? { columns: [], row: 0 } : QUESTIONS[id];
      for (const picture of formsOf(at(name))) {
        expect(cutIn(picture), name).toEqual(cut === null ? [] : [cut]);
        expect(strengthOf(picture, "sheet"), name).toBe(cut === null ? 1 : 0);
        expect(brightIn(picture), name).toEqual(cellsBy(question));
        const blocks = cut !== null && read.includes(cut) ? blocksOf(cut, question) : [];
        expect(readIn(picture), name).toEqual(blocks.map((block) => `${cut} ${block}`));
        for (const one of CUTS) {
          const bill = billByHand(question);
          const words =
            id === null || !read.includes(one)
              ? []
              : id === "file" || id === "user"
                ? wordsOfBill(bill, one).slice(0, 2)
                : wordsOfBill(bill, one);
          expect(wordsIn(picture, new RegExp(`${one} (count|unit|waste)`)), name).toEqual(words);
          expect(wordsIn(picture, new RegExp(`^${one} name`)), name).toEqual(
            cut === one || read.includes(one) ? [`cut ${one}`] : [],
          );
        }
      }
    }
  });

  it("has these notes", () => {
    const notes: Readonly<Record<string, string>> = {
      across: "In this scene, a block has room for 12 cells.",
      sum: "At the start, no block is in the memory.",
      down: "The cells stay in their places. Only the cut is new.",
      "sum down": "With 1200 sales: 100 blocks, and not 600.",
      place: "The same place in each block: the same sale.",
      two: "The day is not in the sum, but we must read it too.",
      six: "With all columns, both cuts read the whole table.",
      both: "Real files often cut across first, then each part down.",
      alike: "In a row, the neighbours are of different kinds.",
      packed: "A large column then needs fewer blocks.",
      find: "Sale 7? 3 and 4 are 7, so its day is Tue.",
      change: "6 places, not 4. In a full block, there is no room.",
      rights: "r: this user may read the file. w: may write.",
      "file down": "Cut down: each file has a list of its users.",
      "user down": "A real list leaves out the empty cells.",
      "user across": "Cut across: each user has a list, 2 lists in a block.",
      try: "Click the names of columns, and the number of a sale.",
    };
    for (const name of FILM.names) {
      const words = notes[name];
      for (const picture of formsOf(at(name))) {
        expect(wordsIn(picture, /^note/), name).toEqual(words === undefined ? [] : [words]);
      }
    }
  });

  it("asks for the prices, for sale 7, and for more and more columns", () => {
    const numbers = QUESTION_IDS.map((id) => {
      const { cells, across, wasteAcross, down, wasteDown } = billByHand(QUESTIONS[id]);
      expect(billByHand(QUESTIONS[id])).toMatchObject(model(START).bills[id]);
      return [cells, across, wasteAcross, down, wasteDown];
    });
    expect(numbers).toEqual([
      [12, 6, 60, 1, 0],
      [6, 1, 6, 6, 66],
      [24, 6, 48, 2, 0],
      [36, 6, 36, 3, 0],
      [48, 6, 24, 4, 0],
      [60, 6, 12, 5, 0],
      [72, 6, 0, 6, 0],
      [12, 6, 60, 1, 0],
      [6, 1, 6, 6, 66],
    ]);
    expect(COLUMNS[(QUESTIONS.sum.columns[0] ?? 0) - 1]).toBe("price");
    expect(QUESTIONS.two.columns.map((column) => COLUMNS[column - 1])).toEqual(["day", "price"]);
    expect(FILES[(QUESTIONS.file.columns[0] ?? 0) - 1]).toBe("report");
    expect(USERS[QUESTIONS.user.row - 1]).toBe("Gus");
  });

  it("does not show a number before the person has answered", () => {
    for (const picture of formsOf(at("sum"))) {
      expect(wordsIn(picture, /count|unit|waste/)).toEqual([]);
      expect(readIn(picture)).toEqual([]);
    }
  });

  it("reads one block after the other, and counts the blocks that are read", () => {
    for (const [name, cut, all, needed] of [
      // Each block has 2 prices, or 6 values of sale 7, or one of them.
      ["sum across", "across", 6, 2],
      ["sum down", "down", 1, 12],
      ["sale down", "down", 6, 1],
      ["sale across", "across", 1, 6],
      ["user down", "down", 6, 1],
    ] as const) {
      const end = shotOf(name);
      let before = 0;
      for (let shot = end - 1; shot <= end; shot += 0.02) {
        const { drawing } = model({ ...START, shot });
        const lights = blocksOf(cut, QUESTIONS[name.split(" ")[0] as QuestionId]).map((block) =>
          strengthOf(drawing, `read ${cut} ${block}`),
        );
        expect(lights).toEqual([...lights].sort((a, b) => b - a));
        const [words, , waste] = wordsIn(drawing, new RegExp(` ${cut} (count|unit|waste)`));
        if (words !== undefined) {
          const sum = lights.reduce((total, one) => total + one, 0);
          expect(Math.abs(Number(words) - sum)).toBeLessThan(1.01);
          expect(Number(words)).toBeGreaterThanOrEqual(before);
          expect(waste).toBe(
            name === "user down" ? undefined : `${(12 - needed) * Number(words)} cells for nothing`,
          );
          before = Number(words);
        }
      }
      expect(before).toBe(all);
    }
  });

  it("has bright names for the cut and for the question", () => {
    for (const [name, [cut, id]] of Object.entries(MOMENTS)) {
      const { drawing } = model(at(name));
      const table = /^(rights|file|user)/.test(name) ? "rights" : "sales";
      const { columns, row } = id === null ? { columns: [], row: 0 } : QUESTIONS[id];
      const kOf = (key: string) => {
        const tone = labelsOf(drawing).find((text) => text.key === key)?.parts[0]?.tone;
        return typeof tone === "object" && tone.from === "muted" && tone.to === "text"
          ? tone.k
          : undefined;
      };
      if (cut !== null) {
        expect(kOf(`${cut} name`), name).toBe(1);
      }
      const isIn = (columns: readonly number[], one: number) => (columns.includes(one) ? 1 : 0);
      expect(
        PLACES.map((one) => kOf(`${table} column ${one}`)),
        name,
      ).toEqual(PLACES.map((one) => isIn(columns, one)));
      if (!["packed", "find", "change"].includes(name)) {
        expect(
          ROWS.map((one) => kOf(`${table} row ${one}`)),
          name,
        ).toEqual(ROWS.map((one) => isIn([row], one)));
      }
    }
  });

  it("shows the color of a read around the cells, also if the question needs each cell", () => {
    for (const picture of formsOf(at("sum down"))) {
      const [strip, first, last] = ["read down 6", "cell 1 6", "cell 12 6"].map((key) =>
        boxOf(picture, key),
      ) as [Sides, Sides, Sides];
      const frame = [
        first.left - strip.left,
        first.top - strip.top,
        strip.right - last.right,
        strip.bottom - last.bottom,
        (boxOf(picture, "cell 2 6").top - first.bottom) / 2,
      ];
      expect(Math.min(...frame)).toBeGreaterThan(0.5);
    }
  });

  it("closes the sheet before it opens the other cut, and each cell keeps its place in it", () => {
    let strips = 0;
    for (const [from, to] of [
      ["other cut", "down"],
      ["place", "sale cut"],
    ] as const) {
      for (let shot = shotOf(from); shot <= shotOf(to); shot += 0.02) {
        const { drawing } = model({ ...START, shot });
        const cuts = CUTS.filter((cut) => strengthOf(drawing, `${cut} 1`) > 0);
        expect(cuts.length).toBeLessThan(2);
        // The closed sheet has no holes: the blocks get round corners only while the cut opens.
        for (const cut of cuts.filter((one) => strengthOf(drawing, `${one} 1`) < 1)) {
          const { left, top } = boxOf(drawing, `${cut} 2`);
          const outline = drawing.surfaces.find(({ key }) => key === `${cut} 2`)?.outline ?? [];
          const ways = outline.map(([x, y]) => Math.hypot(x - left, y - top));
          expect(Math.min(...ways)).toBeLessThan(0.01);
          strips += 1;
        }
        const word = (row: number, column: number) =>
          labelsOf(drawing).find(({ key }) => key === `sales ${row} ${column}`)?.at ?? [0, 0];
        // The gaps are small, so no cell moves by more than the room of all gaps.
        const start = model(at("sheet")).drawing;
        for (const [row, column] of [
          [1, 1],
          [7, 3],
          [12, 6],
        ] as const) {
          const [x, y] = word(row, column);
          const first = labelsOf(start).find(({ key }) => key === `sales ${row} ${column}`);
          expect(Math.abs(x - (first?.at[0] ?? 0))).toBeLessThan(3.1);
          expect(Math.abs(y - (first?.at[1] ?? 0))).toBeLessThan(3.1);
        }
      }
    }
    expect(strips).toBeGreaterThan(4);
  });

  it("has a gap between two blocks, and no gap in a block", () => {
    for (const picture of formsOf(at("across"))) {
      const blocks = PLACES.map((block) => boxOf(picture, `across ${block}`));
      for (const [i, { top }] of blocks.entries()) {
        expect(top - (blocks[i - 1]?.bottom ?? -100)).toBeGreaterThan(0.5);
      }
      for (const row of ROWS) {
        const block = blocks[Math.ceil(row / 2) - 1];
        for (const column of PLACES) {
          const text = labelsOf(picture).find(({ key }) => key === `sales ${row} ${column}`);
          expect(isIn(text?.at ?? [0, 0], block as (typeof blocks)[number])).toBe(true);
        }
      }
    }
    for (const picture of formsOf(at("down"))) {
      const blocks = PLACES.map((block) => boxOf(picture, `down ${block}`));
      for (const [i, block] of blocks.entries()) {
        expect(block.left - (blocks[i - 1]?.right ?? -100)).toBeGreaterThan(0.5);
        const texts = shown(picture).filter(({ key }) =>
          new RegExp(`^sales \\d+ ${i + 1}$`).test(key),
        );
        expect(texts.map(wordsOf)).toEqual(SALES.map((sale) => sale[i]));
        expect(texts.every(({ at: place }) => isIn(place, block))).toBe(true);
      }
    }
  });

  /** Beside each group of days are the numbers of its sales, in the picture and not on a block. */
  const expectNumbers = (picture: Picture, numbers: readonly string[]): void => {
    const inOrder = (key: string) =>
      shown(picture)
        .filter((text) => text.key.startsWith(key))
        .sort((a, b) => a.at[1] - b.at[1]);
    const [beside, days] = [inOrder("numbers"), inOrder("days")];
    expect(beside.map(wordsOf)).toEqual(numbers);
    expect(days).toHaveLength(numbers.length);
    for (const [i, text] of beside.entries()) {
      expectClose(text.at[1], days[i]?.at[1] ?? 0);
      expect(edgesOf(text)[1]).toBeLessThan(boxOf(picture, "down 1").left - 1);
    }
  };

  it("writes equal days only once, and the block of the days gets short", () => {
    for (const form of ["drawing", "tall"] as const) {
      const [open, packed] = [model(at("alike"))[form], model(at("packed"))[form]];
      const [before, after] = [boxOf(open, "down 1"), boxOf(packed, "down 1")];
      expectClose((after.bottom - after.top) / (before.bottom - before.top), 4 / 12);
      expect(wordsIn(packed, /^sales \d+ 1$/)).toEqual([]);
      expect(wordsIn(packed, /^days/)).toEqual(["3×Mon", "4×Tue", "2×Wed", "3×Thu"]);
      const words = shown(packed).filter(({ key }) => key.startsWith("days"));
      expect(words.every(({ at: place }) => isIn(place, after))).toBe(true);
      // The scene talks about the days now, and the other words are quiet.
      const toneOf = (key: string) =>
        labelsOf(packed).find((text) => text.key === key)?.parts[0]?.tone;
      expect(toneOf("days 4×Tue")).toBe("text");
      expect(toneOf("sales 5 2")).toEqual({ from: "text", to: "muted", k: 1 });
      // The other columns stay as they are, and a number of a sale has no line in all blocks now.
      expect(boxOf(packed, "down 2")).toEqual(boxOf(open, "down 2"));
      expect(wordsIn(packed, /^sales row/)).toEqual([]);
      expectNumbers(packed, ["1-3", "4-7", "8-9", "10-12"]);
    }
  });

  it("moves each day up to the place of its group", () => {
    const groups = [1, 1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 4];
    const middleOf = (shot: number, row: number): number =>
      labelsOf(model({ ...START, shot }).drawing).find(({ key }) => key === `sales ${row} 1`)
        ?.at[1] ?? Number.NaN;
    const [start, end] = [shotOf("alike"), shotOf("packed")];
    for (const [i, group] of groups.entries()) {
      const [from, to] = [middleOf(start, i + 1), middleOf(start, group)];
      let before = from;
      for (const k of [0.1, 0.3, 0.5, 0.7, 0.86]) {
        const now = middleOf(start + k * (end - start), i + 1);
        // The words that are not the first of their group are gone then.
        if (!Number.isNaN(now)) {
          expect(now).toBeLessThanOrEqual(before);
          expect(now).toBeGreaterThanOrEqual(to - 1e-6);
          before = now;
        }
      }
      if (groups.indexOf(group) === i) {
        expect(before - to).toBeLessThan(0.1);
      }
    }
  });

  it("cuts a group when one of its days changes, and moves the groups after it", () => {
    const days = SALES.map(([day], i) => (i === 4 ? "Fri" : day));
    const words = runsOf(days).map(({ value, long }) => `${long}×${value}`);
    expect(words).toEqual(["3×Mon", "1×Tue", "1×Fri", "2×Tue", "2×Wed", "3×Thu"]);
    for (const picture of formsOf(at("change"))) {
      const texts = shown(picture)
        .filter(({ key }) => key.startsWith("days"))
        .sort((a, b) => a.at[1] - b.at[1]);
      expect(texts.map(wordsOf)).toEqual(words);
      const [block, whole] = [boxOf(picture, "down 1"), boxOf(picture, "down 2")];
      expectClose((block.bottom - block.top) / (whole.bottom - whole.top), 6 / 12);
      expect(texts.every(({ at: place }) => isIn(place, block))).toBe(true);
      // Each group stands in the line of a cell of the next column.
      for (const [i, text] of texts.entries()) {
        const beside = labelsOf(picture).find(({ key }) => key === `sales ${i + 1} 2`);
        expectClose(text.at[1], beside?.at[1] ?? 0);
      }
      expectNumbers(picture, ["1-3", "4", "5", "6-7", "8-9", "10-12"]);
    }
  });

  it("says in its notes what the numbers of a larger table are", () => {
    // 1200 sales, one place for each value, and 12 places in a block.
    const blocks = (columns: number) => (1200 * columns) / ROOM;
    expect(NOTES.large).toBe(`With 1200 sales: ${blocks(1)} blocks, and not ${blocks(6)}.`);
    expect(NOTES.change).toMatch(`${DAYS_AFTER.length} places, not ${DAYS.length}. `);
  });

  it("has the rights of the users as another table with the same cells", () => {
    for (const picture of formsOf(at("rights"))) {
      expect(wordsIn(picture, /^rights column/)).toEqual(FILES);
      expect(wordsIn(picture, /^rights row/)).toEqual(USERS);
      expect(wordsIn(picture, /^rights \d/)).toEqual(RIGHTS.flat().filter((word) => word !== ""));
      expect(wordsIn(picture, /^sales/)).toEqual([]);
    }
    for (const picture of formsOf(at("sheet"))) {
      expect(wordsIn(picture, /^sales column/)).toEqual(COLUMNS);
      expect(wordsIn(picture, /^sales row/)).toEqual(ROWS.map(String));
      expect(wordsIn(picture, /^sales \d/)).toEqual(SALES.flat());
      expect(wordsIn(picture, /^rights/)).toEqual([]);
    }
  });

  it("has a cream number only when all blocks are read", () => {
    const toneAt = (shot: number) =>
      labelsOf(model({ ...START, shot }).drawing).find(({ key }) => key === "sum across count")
        ?.parts[0]?.tone;
    expect(toneAt(shotOf("sum across"))).toEqual({ from: "text", to: "answer", k: 1 });
    expect(toneAt(shotOf("sum across") - 0.5)).toEqual({ from: "text", to: "answer", k: 0 });
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (shot: number) => model({ ...START, shot })[form];
      expect(jumpsOf(pictureAt, shotOf("try"), "lines too"), form).toEqual([]);
    }
  });
});

describe("the picture of a question", () => {
  test.prop([own])("has its cells, its blocks and the bills of both cuts", (p) => {
    const question = questionOf(p);
    const cut = CUTS[p.cut] ?? "across";
    for (const picture of formsOf(p)) {
      expect(cutIn(picture)).toEqual([cut]);
      expect(brightIn(picture)).toEqual(cellsBy(question));
      expect(readIn(picture)).toEqual(blocksOf(cut, question).map((block) => `${cut} ${block}`));
      for (const one of CUTS) {
        const bill = billByHand(question);
        expect(wordsIn(picture, new RegExp(`${one} (count|unit|waste)`))).toEqual(
          wordsOfBill(bill, one),
        );
        const name = labelsOf(picture).find(({ key }) => key === `${one} name`);
        expect(name?.parts[0]?.tone).toEqual({ from: "muted", to: "text", k: one === cut ? 1 : 0 });
      }
    }
  });

  test.prop([own])(
    "has dark words on each block that is read, and quiet words on the others",
    (p) => {
      const cut = CUTS[p.cut] ?? "across";
      const blocks = blocksOf(cut, questionOf(p));
      const { drawing } = model(p);
      for (const row of ROWS) {
        for (const column of PLACES) {
          const isRead = blocks.includes(cut === "across" ? Math.ceil(row / 2) : column);
          const tone = labelsOf(drawing).find(({ key }) => key === `sales ${row} ${column}`)
            ?.parts[0]?.tone;
          const dark = { from: "muted", to: "dark", k: 1 };
          expect(tone).toEqual(isRead ? dark : { from: "text", to: "muted", k: 1 });
        }
      }
    },
  );

  test.prop([own])("has bright names for the columns and the sale of the question", (p) => {
    const { columns, row } = questionOf(p);
    // The picture is made one time for all names. One time for each name is too slow.
    const labels = labelsOf(model(p).drawing);
    const kOf = (key: string) => {
      const tone = labels.find((text) => text.key === key)?.parts[0]?.tone;
      return typeof tone === "object" && tone.from === "muted" && tone.to === "text" ? tone.k : -1;
    };
    expect(PLACES.map((column) => kOf(`sales column ${column}`))).toEqual(
      PLACES.map((column) => (columns.includes(column) ? 1 : 0)),
    );
    expect(ROWS.map((one) => kOf(`sales row ${one}`))).toEqual(
      ROWS.map((one) => (one === row ? 1 : 0)),
    );
  });

  test.prop([own])("has a click on each name, with the question that comes then", (p) => {
    const before = columnsIn(p.columns);
    for (const picture of formsOf(p)) {
      expect(picture.areas).toHaveLength(18);
      for (const { key, set, label, corners } of picture.areas) {
        const [kind, number = ""] = key.split(" ");
        const one = Number(number);
        if (kind === "column") {
          expect(set).toEqual({ columns: columnsAfter(p.columns, one) });
          const name = COLUMNS[one - 1];
          expect(label).toBe(
            !before.includes(one)
              ? `Ask for ${name} too`
              : before.length === 1
                ? "Ask for all columns"
                : `Do not ask for ${name}`,
          );
        } else {
          expect(set).toEqual({ sale: one === p.sale ? 0 : one });
          expect(label).toBe(one === p.sale ? "Ask for all sales" : `Ask only for sale ${one}`);
        }
        // The area is on the name, and inside of the picture.
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        const text = labelsOf(picture).find((label) => label.key === `sales ${key}`) as Label<Tone>;
        const [upper, lower] = lettersOf(text);
        expect(Math.min(...xs)).toBeLessThanOrEqual(upper[0]);
        expect(Math.max(...xs)).toBeGreaterThanOrEqual(lower[0]);
        expect(Math.min(...ys)).toBeLessThanOrEqual(upper[1]);
        expect(Math.max(...ys)).toBeGreaterThanOrEqual(lower[1]);
        // A line below the name says that it is a button.
        const mark = picture.lines.find((line) => line.key === `mark sales ${key}`);
        expect(mark?.points.map(([x]) => x)).toEqual([...edgesOf(text)]);
        expect(mark?.points[0]?.[1]).toBeGreaterThan(lower[1]);
      }
    }
  });

  it("has places for a click only in the last step", () => {
    for (const shot of FILM.names) {
      for (const { areas, lines } of formsOf(at(shot))) {
        expect([areas.length, lines.length], shot).toEqual(shot === "try" ? [18, 18] : [0, 0]);
      }
    }
  });

  test.prop([own])("has a note that says which cut fits", (p) => {
    const question = questionOf(p);
    const { across, down } = billByHand(question);
    const isOld = p.cut === 0 && p.columns === 32 && p.sale === 0;
    const [note, better] =
      p.sale === 0 && question.columns.length <= 5
        ? ["All sales, 5 columns or fewer: the cut down wins.", down < across]
        : p.sale > 0 && question.columns.length >= 2
          ? ["One sale, 2 columns or more: the cut across wins.", across < down]
          : ["Both cuts read the same number of blocks here.", across === down];
    expect(better).toBe(true);
    expect(textOf(model(p).drawing, "note own")).toBe(
      isOld ? "Click the names of columns, and the number of a sale." : note,
    );
  });
});

describe("the picture", () => {
  test.prop([params])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  it("has its notes inside of its edges", () => {
    for (const shot of FILM.names) {
      const { drawing, tall } = model(at(shot));
      expect([...outsideOf(drawing, 88.9), ...outsideOf(tall, 40)], shot).toEqual([]);
    }
  });

  it("has no text on another text, also while the picture moves", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.05) {
      expect(formsOf({ ...START, shot }).flatMap(textsOnTexts), `shot ${shot}`).toEqual([]);
    }
  });
  test.prop([own])("has no text on another text for each question", (p) => {
    expect(formsOf(p).flatMap(textsOnTexts)).toEqual([]);
  });

  it("has each word inside of its cell", () => {
    for (const shot of ["across", "down", "rights", "packed", "change"]) {
      for (const picture of formsOf(at(shot))) {
        const cut = shot === "across" ? "across" : "down";
        for (const text of shown(picture).filter(({ key }) =>
          /^(sales|rights) \d|^days/.test(key),
        )) {
          const block = boxOf(
            picture,
            cut === "across"
              ? `across ${Math.ceil(Number(text.key.split(" ")[1]) / 2)}`
              : `down ${text.key.startsWith("days") ? 1 : text.key.split(" ")[2]}`,
          );
          const [left, right] = edgesOf(text);
          expect(left, text.key).toBeGreaterThan(block.left);
          expect(right, text.key).toBeLessThan(block.right);
        }
      }
    }
  });

  test.prop([params])("has one name for each part, and cream only for the blocks to read", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      const cream = labelsOf(picture).filter(({ parts }) =>
        parts.some(
          ({ tone }) =>
            tone === "answer" ||
            (typeof tone === "object" && [tone.from, tone.to].includes("answer")),
        ),
      );
      expect(cream.every(({ key }) => key.endsWith("count"))).toBe(true);
      for (const { key, tone } of picture.surfaces) {
        expect(tone).toBe(key.startsWith("read") ? "read" : "cell");
      }
    }
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = model(p);
    model(other);
    expect(model(p)).toEqual(before);
  });
});

describe("the captions", () => {
  const captions = (id: string, overrides: Record<string, number> = {}) =>
    captionsOf(scene, id, overrides);

  it("say the numbers of the film", () => {
    expect(captions("sheet")[0]).toBe("A table: 12 sales, 6 columns.");
    expect(captions("sum")).toEqual([
      "The sum of all prices: 12 cells.",
      "How many blocks must we read?",
      "Each block has prices in it.",
      "So we read all 6 blocks.",
      "60 cells come for nothing.",
    ]);
    expect(captions("down")).toContain("Now the sum reads 1 block.");
    expect(captions("sale")).toContain("6 blocks for only 6 cells.");
    expect(captions("sale").at(-1)).toBe("Here it is only 1 block.");
    expect(captions("columns").slice(0, -1)).toEqual([
      "The sum for each day: 2 columns.",
      "2 columns: 2 blocks.",
      "3 columns: 3 blocks.",
      "4 columns: 4 blocks.",
      "5 columns: 5 blocks.",
      "6 columns: 6 blocks. No gain.",
    ]);
  });

  it("speak about the picture that shows at that time", () => {
    const pairs = {
      "A table: 12 sales, 6 columns.": "sheet",
      "The disk gives only whole blocks.": "across",
      "Cut across: a block has 2 sales.": "across",
      "The sum of all prices: 12 cells.": "sum",
      "How many blocks must we read?": "sum",
      "So we read all 6 blocks.": "sum across",
      "60 cells come for nothing.": "sum across",
      "The same table, another cut.": "other cut",
      "Cut down: a block is one column.": "down",
      "Now the sum reads 1 block.": "sum down",
      "And we need each cell of it.": "sum down",
      "Now show all of sale 7.": "sale",
      "Each value is in another block.": "sale down",
      "6 blocks for only 6 cells.": "sale down",
      "Value 7 of each block is sale 7.": "place",
      "Here it is only 1 block.": "sale across",
      "The sum for each day: 2 columns.": "two",
      "2 columns: 2 blocks.": "two",
      "3 columns: 3 blocks.": "three",
      "4 columns: 4 blocks.": "four",
      "5 columns: 5 blocks.": "five",
      "6 columns: 6 blocks. No gain.": "six",
      "Few columns, all sales: cut down.": "both",
      "The days repeat down the column.": "alike",
      "Write equal neighbours only once.": "packed",
      "The days need 4 places, not 12.": "find",
      "Sale 5 gets another day: Fri.": "find",
      "All days after it move down.": "change",
      "Another table: who may do what.": "rights",
      "Who may open the report?": "file",
      "The answer is in 1 block.": "file down",
      "What may Gus open?": "user",
      "The answer is in 6 blocks.": "user down",
      "Here it is in 1 block.": "user across",
      "When are both cuts equal?": "try",
    };
    expect(Object.fromEntries(restsOf(scene))).toEqual(
      Object.fromEntries(Object.entries(pairs).map(([caption, shot]) => [caption, shotOf(shot)])),
    );
  });

  it("say what is true about the days and the rights", () => {
    expect(captions("alike")).toContain(
      `The days need ${runsOf(SALES.map(([day]) => day)).length} places, not ${SALES.length}.`,
    );
    // The note about sale 7: the first two groups of days have 3 and 4 sales.
    const [mon, tue] = runsOf(SALES.map(([day]) => day));
    expect([mon?.long, tue?.long, tue?.value, SALES[6]?.[0]]).toEqual([3, 4, "Tue", "Tue"]);
    const [file, user] = [billByHand(QUESTIONS.file), billByHand(QUESTIONS.user)];
    expect(captions("rights").slice(1)).toEqual([
      "Who may open the report?",
      `The answer is in ${file.down} block.`,
      "What may Gus open?",
      `The answer is in ${user.down} blocks.`,
      "And with the other cut?",
      `Here it is in ${user.across} block.`,
    ]);
    expect(RIGHTS.flat()).toContain("");
  });

  it("answer the person", () => {
    expect(captions("sum", { guess: 2 })).toContain("You said 2. It is 6.");
    expect(captions("sum", { guess: 6 })).toContain("Yes, all 6 blocks.");
    // The person can give the right answer, and a wrong one.
    const control = scene.controls.find(({ key }) => key === "guess");
    expect(control).toMatchObject({ kind: "answer", min: 1, max: 6 });
  });

  test.prop([own])("say how many blocks each cut reads for the question of the person", (p) => {
    const { shot: _, guess: __, ...values } = p;
    const { caption } = scene.frame((scene.steps.at(-1)?.end ?? 0) - 0.01, values);
    const { across, down } = billByHand(questionOf(p));
    const isOld = p.cut === 0 && p.columns === 32 && p.sale === 0;
    expect(caption).toBe(
      isOld
        ? "When are both cuts equal?"
        : `Across: ${across} ${across === 1 ? "block" : "blocks"}. Down: ${down}.`,
    );
  });

  it("shows the question of each step at its stop, and the last step has the picture of the person", () => {
    const shots = scene.steps.map(
      ({ still }) => (scene.frame(still, {}).params as SheetParams).shot,
    );
    const names = ["sheet", "sum", "other cut", "sale", "two", "alike", "rights", "try"];
    expect(shots).toEqual(names.map(shotOf));
    // The controls of the person come with this picture, and not before it.
    const { start } = scene.steps.at(-1) as (typeof scene.steps)[number];
    const early = [0.25, 0.2, 0.05].map((before) => scene.frame(start - before, {}).controls);
    expect(early).toEqual([[], [], []]);
    expect(scene.frame(start, {}).controls).toHaveLength(3);
  });
});
