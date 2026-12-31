import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Label, Line, Place, Surface } from "../../math/drawing";
import { wordsOf } from "../../math/drawing";
import { between } from "../../test/arbitraries";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, type FilterParams, model, shotOf, type Tone } from "./math";
import { FILM, NOTES } from "./math/film";
import {
  ALL_NAMES,
  CELLS,
  FILM_NAMES,
  FIRST,
  falseAlarms,
  fullCells,
  listOf,
  NAMES,
  numbersOf,
  OVER,
  perhaps,
} from "./math/names";
import { scene } from "./scene";

const START: FilterParams = { shot: 0, says: 0, list: FILM_NAMES };
const at = (shot: string): FilterParams => ({ ...START, shot: shotOf(shot) });
const own = (list: number): FilterParams => ({ ...at("try"), list });
type Picture = Drawing<Tone>;
const formsOf = (p: FilterParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

const lists = fc.integer({ min: 0, max: ALL_NAMES });
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<FilterParams> = fc.oneof(film, lists.map(own));
const EVERY_LIST = Array.from({ length: ALL_NAMES + 1 }, (_, i) => i);

/**
 * The numbers of a name by a second way: the hash function with whole numbers of any size, and each
 * division written out.
 */
function numbersAgain(name: string): readonly number[] {
  const again = ["1", "2", "3"].map((first) => {
    let hash = 2_166_136_261n;
    for (const byte of new TextEncoder().encode(first + name)) {
      hash = ((hash ^ BigInt(byte)) * 16_777_619n) % 4_294_967_296n;
    }
    return Number((hash ^ (hash / 65_536n)) % 16n) + 1;
  });
  return again.toSorted((a, b) => a - b);
}
const NUMBERS = new Map(NAMES.map(({ name }) => [name, numbersAgain(name)]));
const numbersFor = (name: string): readonly number[] => NUMBERS.get(name) ?? [];

/** The full cells by a second way: one 1 or 0 for each cell. */
const rowAgain = (names: readonly string[]): readonly boolean[] =>
  Array.from({ length: CELLS }, (_, i) => names.some((name) => numbersFor(name).includes(i + 1)));
const namesIn = (list: number): readonly string[] =>
  NAMES.map(({ name }) => name).filter((_, i) => [...list.toString(2)].reverse()[i] === "1");
const cellsIn = (row: readonly boolean[]): readonly number[] =>
  row.flatMap((full, i) => (full ? [i + 1] : []));

describe("the names", () => {
  it("have three different numbers from 1 to 16, from their letters", () => {
    expect(NAMES).toHaveLength(10);
    for (const { name, numbers } of NAMES) {
      expect(numbers, name).toEqual(numbersFor(name));
      expect(new Set(numbers).size).toBe(3);
      expect(numbers.every((number) => number >= 1 && number <= CELLS)).toBe(true);
    }
  });

  it("have numbers without a visible pattern: each cell comes about equally often", () => {
    const often = Array.from({ length: CELLS }, () => 0);
    for (let i = 0; i < 8000; i += 1) {
      for (const number of numbersOf(`name ${i}`)) {
        often[number - 1] = (often[number - 1] ?? 0) + 1;
      }
    }
    for (const n of often) {
      expect(Math.abs(n - 1500)).toBeLessThan(150);
    }
  });

  it("have a full row that is the sum of all names, for each list", () => {
    for (const list of EVERY_LIST) {
      expect(listOf(list).map(({ name }) => name)).toEqual(namesIn(list));
      expect([...fullCells(listOf(list))].toSorted((a, b) => a - b)).toEqual(
        cellsIn(rowAgain(namesIn(list))),
      );
    }
  });

  it("never get “surely not” if they are in the list, for each list", () => {
    let checks = 0;
    for (const list of EVERY_LIST) {
      const full = fullCells(listOf(list));
      for (const name of listOf(list)) {
        expect(perhaps(full, name)).toBe(true);
        checks += 1;
      }
    }
    expect(checks).toBe(5120);
  });

  it("are a false alarm only if other names fill all three cells", () => {
    for (const list of EVERY_LIST) {
      const row = rowAgain(namesIn(list));
      const outside = NAMES.filter(({ name }) => !namesIn(list).includes(name));
      const alarms = outside.filter(({ name }) => numbersFor(name).every((n) => row[n - 1]));
      expect(falseAlarms(list)).toEqual(alarms);
      expect(model(own(list))).toMatchObject({
        others: outside.length,
        alarms: alarms.length,
        untouched: list === 127,
      });
    }
  });

  test.prop([lists, fc.nat({ max: 9 })])("make no cell empty when they come", (list, i) => {
    const more = namesIn(list).includes(NAMES[i]?.name ?? "") ? list : list + 2 ** i;
    const [before, after] = [fullCells(listOf(list)), fullCells(listOf(more))];
    expect([...before].filter((cell) => !after.has(cell))).toEqual([]);
  });

  it("would have false alarms for about 2 of 100 other names with 10 cells for each name", () => {
    const [names, cells] = [100, 1000];
    // The chance that so many cells are full, after each number of each name.
    const rateWith = (numbers: number): number => {
      let chance = [1, ...Array.from({ length: cells }, () => 0)];
      for (let i = 0; i < numbers * names; i += 1) {
        chance = chance.map(
          (p, full) =>
            (p * full) / cells + ((chance[full - 1] ?? 0) * (cells - (full - 1))) / cells,
        );
      }
      return chance.reduce((sum, p, full) => sum + p * (full / cells) ** numbers, 0);
    };
    expect(Math.round(100 * rateWith(3))).toBe(2);
    // The book says about 1 of 100 for the best choice, 7 numbers.
    expect(Math.round(100 * rateWith(7))).toBe(1);
    expect(NOTES.rate).toBe("10 cells a name: about 2 false alarms for 100 others.");
  });
});

/** The numbers with a full box, and the numbers with only a line around them, for a name. */
const boxesOf = (picture: Picture, kind: "listed" | "asked", name: string): readonly number[] =>
  picture.surfaces
    .filter(({ key, strength }) => key.startsWith(`${kind} ${name} `) && strength === 1)
    .map(({ key }) => Number(key.split(" ").at(-1)));
const hollowOf = (picture: Picture, name: string): readonly number[] =>
  picture.lines
    .filter(({ key, strength }) => key.startsWith(`around ${name} `) && strength === 1)
    .map(({ key }) => Number(key.split(" ").at(-1)));
const fullIn = (picture: Picture): readonly number[] =>
  picture.surfaces
    .filter(({ key, strength }) => key.startsWith("full ") && strength === 1)
    .map(({ key }) => Number(key.slice(5)));
const boundsOf = (places: readonly Place[]) => {
  const [xs, ys] = [places.map(([x]) => x), places.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};
const middleOf = (part: Surface<Tone> | Line<Tone>): number => {
  const { left, right } = boundsOf("outline" in part ? part.outline : part.points);
  return (left + right) / 2;
};
const saysFor = (picture: Picture, name: string) => textOf(picture, `answer ${name}`);

describe("the picture", () => {
  it("has each number over or below the cell with the same number", () => {
    for (const p of [...FILM.names.map(at), own(0), own(ALL_NAMES), own(683)]) {
      for (const picture of formsOf(p)) {
        for (const part of [...picture.surfaces, ...picture.lines]) {
          const number =
            /^(?:listed|asked|around|falling|full|proof|look|maker) (?:\w+ )?(\d+)$/.exec(
              part.key,
            )?.[1];
          if (number !== undefined) {
            const cell = picture.surfaces.find(({ key }) => key === `cell ${number}`);
            const middle = cell === undefined ? middleOf(part) : middleOf(cell);
            expect(middleOf(part), part.key).toBeCloseTo(middle, 9);
          }
        }
      }
    }
  });

  it("has a row that is the sum of the names above it, at each rest of the film", () => {
    const count = { kai: 10, seven: 14, ida: 9, ada: 3, numbers: 0 };
    for (const [name, full] of Object.entries(count)) {
      for (const picture of formsOf(at(name))) {
        expect(fullIn(picture)).toHaveLength(full);
        if (name !== "numbers") {
          const over = NAMES.flatMap((one) => boxesOf(picture, "listed", one.name));
          expect([...new Set(over)].toSorted((a, b) => a - b)).toEqual(fullIn(picture));
        }
      }
      expect(textOf(model(at(name)).drawing, "row 0")).toBe(`${full} of 16 full`);
      expect(textOf(model(at(name)).tall, "row 1")).toBe(`${full} full`);
    }
  });

  test.prop([film])("counts the full cells, and has no line without a length", (p) => {
    const [wide, tall] = formsOf(p);
    if (p.shot > shotOf("row") && p.shot < shotOf("bloom")) {
      expect(textOf(wide, "row 0")).toBe(`${fullIn(wide).length} of 16 full`);
      expect(textOf(tall, "row 1")).toBe(`${fullIn(tall).length} full`);
    }
    for (const { points } of [...wide.lines, ...tall.lines]) {
      const { left, right, top, bottom } = boundsOf(points);
      expect(right - left + bottom - top).toBeGreaterThan(0);
    }
  });

  test.prop([film])("has the lines of the list over the row, and the question below it", (p) => {
    for (const picture of formsOf(p)) {
      const cell = picture.surfaces.some(({ key }) => key === "cell 1")
        ? boxOf(picture, "cell 1")
        : { top: 99, bottom: -99 };
      for (const { key } of picture.surfaces) {
        if (p.shot <= shotOf("bloom") && key.startsWith("listed")) {
          expect(boxOf(picture, key).bottom, key).toBeLessThan(cell.top);
        } else if (p.shot <= shotOf("bloom") && key.startsWith("asked")) {
          expect(boxOf(picture, key).top, key).toBeGreaterThan(cell.bottom);
        }
      }
    }
  });

  it("keeps the place of each line when the picture of the person comes", () => {
    const [film, mine] = [formsOf(at("bloom")), formsOf(own(2 ** OVER - 1))];
    for (const [k, picture] of film.entries()) {
      const boxes = picture.surfaces.filter(({ key }) => /^(listed|asked|cell)/.test(key));
      expect(boxes).toHaveLength(3 * OVER + 3 + CELLS);
      for (const { key } of boxes) {
        expect(boxOf(mine[k] as Picture, key), key).toEqual(boxOf(picture, key));
      }
    }
  });

  it("has the numbers of the person's names in the row, and the right answer for each other name", () => {
    for (const list of EVERY_LIST.filter((i) => i % 7 === 0 || i > 1000)) {
      const row = rowAgain(namesIn(list));
      for (const picture of formsOf(own(list))) {
        expect(fullIn(picture)).toEqual(cellsIn(row));
        const count = textOf(picture, "row 0") === "memory" ? "row 1" : "row 0";
        expect(textOf(picture, count)?.split(" ")[0]).toBe(`${cellsIn(row).length}`);
        for (const { name } of NAMES) {
          const numbers = numbersFor(name);
          if (namesIn(list).includes(name)) {
            expect(saysFor(picture, name)).toBe("in the list");
            expect(boxesOf(picture, "listed", name)).toEqual(numbers);
            expect(boxesOf(picture, "asked", name)).toEqual([]);
          } else {
            const [full, empty] = [true, false].map((is) =>
              numbers.filter((n) => row[n - 1] === is),
            );
            expect(boxesOf(picture, "asked", name)).toEqual(full);
            expect(hollowOf(picture, name)).toEqual(empty);
            expect(boxesOf(picture, "listed", name)).toEqual([]);
            expect(saysFor(picture, name)).toBe(empty?.length === 0 ? "perhaps" : "surely not");
          }
        }
      }
    }
  });

  it("shows which cell is empty, and who filled the cells of a false alarm", () => {
    for (const picture of formsOf(at("not"))) {
      expect(hollowOf(picture, "Otto")).toEqual([7]);
      expect(textOf(picture, "answer")).toBe("surely not");
      expect(textOf(picture, "reason")).toBe("cell 7 is empty");
      expect(
        picture.lines.filter(({ key }) => key.startsWith("proof")).map(({ key }) => key),
      ).toEqual(["proof 7"]);
    }
    const makers = {
      perhaps: ["Ada", "Bo", "Ida"],
      never: ["Kai", "Kai", "Kai"],
      again: ["Ada", "Mia", "Ida"],
    };
    const asked = { perhaps: "Lin", never: "Kai", again: "Otto" };
    for (const [shot, names] of Object.entries(makers)) {
      const numbers = numbersFor(asked[shot as keyof typeof asked]);
      for (const picture of formsOf(at(shot))) {
        expect(textOf(picture, "answer")).toBe("perhaps");
        const down = picture.lines.filter(({ key }) => key.startsWith("maker"));
        expect(down).toHaveLength(3);
        for (const [i, line] of down.entries()) {
          const box = boxOf(picture, `listed ${names[i]} ${numbers[i]}`);
          const cell = boxOf(picture, `cell ${numbers[i]}`);
          const { top, bottom } = boundsOf(line.points);
          expect(top).toBeCloseTo(box.bottom, 9);
          expect(bottom).toBeCloseTo(cell.top, 9);
        }
        // Only the numbers that explain the full cells are bright.
        const bright = picture.surfaces.filter(
          ({ key, light }) => key.startsWith("listed") && light === 1,
        );
        expect(bright.map(({ key }) => key).toSorted()).toEqual(
          names.map((name, i) => `listed ${name} ${numbers[i]}`).toSorted(),
        );
      }
    }
  });

  it("hides the list while only the row answers", () => {
    for (const name of ["away", "otto", "empty", "proof", "not", "lin", "tells", "said"]) {
      for (const picture of formsOf(at(name))) {
        expect(picture.surfaces.filter(({ key }) => key.startsWith("listed"))).toEqual([]);
        expect(textOf(picture, "closed words")).toBe("nobody reads the list now");
        for (const listed of NAMES.slice(0, FIRST)) {
          expect(shown(picture).some(({ key }) => key === `name ${listed.name}`)).toBe(false);
        }
      }
    }
  });

  it("has cream only for the sure answer and for the empty cell that proves it", () => {
    for (const p of [...FILM.names.map(at), own(0), own(77), own(ALL_NAMES)]) {
      for (const picture of formsOf(p)) {
        for (const text of shown(picture)) {
          const cream = text.parts.some(({ tone }) => tone === "sure");
          expect(cream, text.key).toBe(wordsOf(text) === "surely not");
        }
        const lines = picture.lines.filter(({ tone }) => tone === "sure");
        expect(lines.every(({ key }) => key === "proof 7")).toBe(true);
      }
    }
  });

  it("lets each number fall on its cell, and fills the cell only when it arrives", () => {
    for (const k of [0, 1] as const) {
      const last = new Map<string, number>();
      for (let shot = shotOf("numbers"); shot <= shotOf("kai"); shot += 0.005) {
        const picture = formsOf({ ...START, shot })[k];
        for (const part of picture.surfaces.filter(({ key }) => key.startsWith("falling"))) {
          const { top, bottom } = boxOf(picture, part.key);
          expect(top).toBeGreaterThanOrEqual((last.get(part.key) ?? -99) - 1e-9);
          last.set(part.key, top);
          const [, name, number] = part.key.split(" ");
          const cell = picture.surfaces.find(({ key }) => key === `full ${number}`);
          const other = NAMES.slice(0, FIRST).some(
            (one) => one.name !== name && one.numbers.includes(Number(number)),
          );
          if (!other && (cell?.strength ?? 0) > 0) {
            expect(bottom).toBeGreaterThan(boxOf(picture, `cell ${number}`).top);
          }
        }
      }
      expect(last.size).toBe(12);
    }
  });

  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p);
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  test.prop([params])("has no text on another text", (p) => {
    for (const picture of formsOf(p)) {
      expect(textsOnTexts(picture)).toEqual([]);
    }
  });

  it("has no text on another text at any moment of the film", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.05) {
      for (const picture of formsOf({ ...START, shot })) {
        expect(textsOnTexts(picture), `shot ${shot}`).toEqual([]);
      }
    }
  });

  it.each([0, 1] as const)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  test.prop([lists])("take one name in or out, and change no other name", (list) => {
    for (const { areas } of formsOf(own(list))) {
      expect(areas).toHaveLength(10);
      for (const [i, { set, label }] of areas.entries()) {
        const name = NAMES[i]?.name ?? "";
        const [before, after] = [namesIn(list), namesIn(set.list ?? -1)];
        const inside = before.includes(name);
        expect(after.includes(name)).toBe(!inside);
        expect(after.filter((one) => one !== name)).toEqual(before.filter((one) => one !== name));
        expect(label).toBe(inside ? `Take ${name} out of the list` : `Put ${name} into the list`);
      }
    }
  });

  it("lie on the line of the name, and only in the last step", () => {
    for (const picture of formsOf(own(341))) {
      for (const [i, { corners }] of picture.areas.entries()) {
        const { top, bottom, left } = boundsOf(corners);
        const text = shown(picture).find(({ key }) => key === `name ${NAMES[i]?.name}`);
        expect(text?.at[1]).toBeGreaterThan(top);
        expect(text?.at[1]).toBeLessThan(bottom);
        expect(text?.at[0]).toBeGreaterThan(left);
        const next = picture.areas[i + 1];
        if (next !== undefined) {
          expect(boundsOf(next.corners).top).toBeGreaterThanOrEqual(bottom - 1e-9);
        }
      }
    }
    for (const name of FILM.names.filter((one) => one !== "try")) {
      expect(model(at(name)).drawing.areas).toEqual([]);
    }
  });
});

describe("the words", () => {
  const captions = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
  const numbersIn = (text: string): readonly number[] => (text.match(/\d+/g) ?? []).map(Number);

  it("have the numbers of the names", () => {
    expect(captions).toContain("They fill the cells 3, 6 and 10.");
    expect(numbersFor("Ada")).toEqual([3, 6, 10]);
    expect(captions).toContain("Otto gets 6, 7 and 14.");
    expect(numbersFor("Otto")).toEqual([6, 7, 14]);
    expect(captions).toContain("Lin gets 6, 9 and 11. All full.");
    expect(numbersFor("Lin")).toEqual([6, 9, 11]);
    expect(captions).toContain("Kai: 4 and 10 are full already.");
    const before = rowAgain(["Ada", "Bo", "Ida"]);
    expect(numbersFor("Kai").filter((n) => before[n - 1])).toEqual([4, 10]);
    expect(NOTES.stays).toContain("Kai fills only cell 1.");
    expect(numbersIn(NOTES.own)).toEqual(numbersFor("Kai"));
  });

  it("have the right counts, and the right names for each cell", () => {
    expect(NOTES.three).toBe("Ada filled cell 6, Bo filled 9, and Ida filled 11.");
    const first = ["Ada", "Bo", "Ida", "Kai"];
    for (const [number, name] of [
      [6, "Ada"],
      [9, "Bo"],
      [11, "Ida"],
    ] as const) {
      expect(first.filter((one) => numbersFor(one).includes(number))).toEqual([name]);
    }
    expect(first.filter((one) => numbersFor(one).includes(7))).toEqual([]);
    const seven = NAMES.slice(0, OVER).map(({ name }) => name);
    expect(seven).toEqual([...first, "Mia", "Nora", "Omar"]);
    expect(seven.filter((one) => numbersFor(one).includes(7))).toEqual(["Mia"]);
    expect(NOTES.mia).toBe("Mia filled cell 7.");
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["yes", "no", "it cannot tell"]);
    const said = [{}, { says: 1 }, { says: 2 }, { says: 3 }].map(
      (answer) => scene.frame(51.5, answer).caption,
    );
    expect(said).toEqual([
      "The row cannot tell.",
      "No: it cannot tell.",
      "No: it cannot tell.",
      "Right: it cannot tell.",
    ]);
    // Two lists with the same three full cells: Lin is in one of them, and not in the other one.
    const without = rowAgain(["Ada", "Bo", "Ida", "Kai"]);
    const withLin = rowAgain(["Ada", "Bo", "Ida", "Kai", "Lin"]);
    expect(withLin).toEqual(without);
  });

  it("count the false alarms of the person, and say what is empty", () => {
    for (const list of EVERY_LIST) {
      const { caption } = scene.frame(scene.duration, { list });
      const others = 10 - namesIn(list).length;
      expect(caption).toBe(
        list === 127
          ? "Click a name: it goes in or out."
          : others === 0
            ? "All names are in the list."
            : `False alarms: ${falseAlarms(list).length} of ${others} other${others === 1 ? "" : "s"}.`,
      );
      const row = rowAgain(namesIn(list));
      const note = textOf(model(own(list)).drawing, "note own");
      const out = NAMES.slice(0, OVER).some(({ name }) => !namesIn(list).includes(name));
      if (list === 127) {
        expect(note).toBe("Rosa has two empty cells: 13 and 15.");
        expect(numbersFor("Rosa").filter((n) => !row[n - 1])).toEqual([13, 15]);
      } else if (row.every(Boolean)) {
        expect(note).toBe("The row is full. It says “perhaps” to everybody.");
      } else {
        expect(note).toBe(
          out
            ? "To take a name out, a new row is made from the list."
            : "One empty cell is enough for “surely not”.",
        );
      }
    }
  });
});

describe("the film", () => {
  it("rests at each shot", () => {
    const stops = new Set([...restsOf(scene)].map(([, shot]) => shot));
    expect(FILM.names.filter((name) => !stops.has(shotOf(name)))).toEqual([]);
  });
});
