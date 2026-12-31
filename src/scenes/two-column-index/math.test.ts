import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, type Label, wordsOf } from "../../math/drawing";
import { isIn, lengthOf, rangeAfter, rangeOf } from "../../math/range";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
} from "../../test/picture";
import { model, OWN, type PairParams, shotOf, type Tone } from "./math";
import { ASKED, ASKS, FILM, groupRowsOf, NOTES, piecesFor } from "./math/film";
import {
  COLUMNS,
  type Column,
  countOf,
  indexOn,
  otherOf,
  piecesOf,
  type Question,
  type Row,
  rowsFor,
  VALUES,
  wants,
} from "./math/grid";
import { scene } from "./scene";

const DAYS = "Mon Tue Wed Thu Fri".split(" ");
const HOURS = "9 10 11 12 13 14".split(" ");

const START: PairParams = { shot: 0, guess: 0, ...OWN };
const at = (shot: string): PairParams => ({ ...START, shot: shotOf(shot) });
type Picture = Drawing<Tone>;
const formsOf = (p: PairParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);
const wordsIn = (picture: Picture, key: RegExp): readonly string[] =>
  shown(picture)
    .filter((text) => key.test(text.key))
    .map(wordsOf);
/** The number of the pieces and its unit. */
const countIn = (picture: Picture): string => wordsIn(picture, /count|unit/).join(" ");
const nameOf = ({ day, hour }: Row): string => `${DAYS[day - 1]} ${HOURS[hour - 1]}`;
const brightIn = (picture: Picture, key: RegExp): readonly string[] =>
  picture.surfaces
    .filter((surface) => key.test(surface.key) && surface.light > 0.99 && surface.strength > 0.99)
    .map((surface) => surface.key.replace(/^\w+ /, ""));

const first = fc.constantFrom<Column>(...COLUMNS);
const rangeIn = (count: number) =>
  fc
    .tuple(fc.integer({ min: 1, max: count }), fc.integer({ min: 1, max: count }))
    .map(([a, b]) => rangeOf(a, b));
const question: fc.Arbitrary<Question> = fc.record({ day: rangeIn(5), hour: rangeIn(6) });
const ofPerson = (column: Column, { day, hour }: Question): PairParams => ({
  ...at("try"),
  first: COLUMNS.indexOf(column),
  dayFrom: day.from,
  dayTo: day.to,
  hourFrom: hour.from,
  hourTo: hour.to,
});
const own = fc.tuple(first, question).map(([column, asked]) => ofPerson(column, asked));
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<PairParams> = fc.oneof(film, own);

describe("the index", () => {
  it("has each row one time, in the order of a dictionary", () => {
    for (const column of COLUMNS) {
      const rows = indexOn(column);
      const all = DAYS.flatMap((_, d) => HOURS.map((_, h) => nameOf({ day: d + 1, hour: h + 1 })));
      expect(rows.map(nameOf).sort()).toEqual([...all].sort());
      const keys = rows.map((row) => 100 * row[column] + row[otherOf(column)]);
      expect(keys).toEqual([...keys].sort((a, b) => a - b));
    }
    expect(VALUES).toEqual({ day: DAYS, hour: HOURS });
  });

  test.prop([first, question])(
    "has the rows of a question in these pieces, and no others",
    (column, asked) => {
      const rows = indexOn(column);
      const pieces = piecesOf(rows, asked);
      const found = pieces.flatMap(({ from, to }) => rows.slice(from - 1, to));
      expect(found).toEqual(rows.filter((row) => wants(asked, row)));
      expect(found).toHaveLength(rowsFor(asked));
      for (const [i, { from, to }] of pieces.entries()) {
        expect(from).toBeLessThanOrEqual(to);
        // Between two pieces is at least one row that the question does not want.
        expect(from).toBeGreaterThan((pieces[i - 1]?.to ?? -1) + 1);
      }
    },
  );

  test.prop([first, question])(
    "has one piece for each value of the first column",
    (column, asked) => {
      const second = otherOf(column);
      const isAll = lengthOf(asked[second]) === countOf(second);
      expect(piecesOf(indexOn(column), asked)).toHaveLength(isAll ? 1 : lengthOf(asked[column]));
    },
  );

  // The table of the scene has each pair one time. The rule must also be true without this.
  const some = fc.array(
    fc.record({ day: fc.integer({ min: 1, max: 5 }), hour: fc.integer({ min: 1, max: 6 }) }),
    { minLength: 1, maxLength: 40 },
  );
  test.prop([some, first, question])(
    "has never more pieces than values of the first column, also if pairs are missing or double",
    (table, column, asked) => {
      const second = otherOf(column);
      const index = [...table].sort((x, y) => x[column] - y[column] || x[second] - y[second]);
      const pieces = piecesOf(index, asked);
      const wanted = index.filter((row) => wants(asked, row));
      expect(pieces.flatMap(({ from, to }) => index.slice(from - 1, to))).toEqual(wanted);
      const values = new Set(wanted.map((row) => row[column])).size;
      expect(pieces.length).toBeLessThanOrEqual(values);
      // One value of the first column: one piece, if there are rows at all.
      if (values === 1) {
        expect(pieces).toHaveLength(1);
      }
    },
  );
});

describe("the film", () => {
  it("asks four questions, and the order of the columns changes the pieces", () => {
    const numbers = ASKS.map((ask) => [piecesFor(ask, "day"), piecesFor(ask, "hour")]);
    expect(numbers).toEqual([
      [1, 3],
      [1, 6],
      [5, 1],
      [2, 3],
    ]);
    expect(ASKS.map((ask) => rowsFor(ASKED[ask]))).toEqual([3, 6, 5, 6]);
    // All rows of two days, and all rows of three hours.
    expect(COLUMNS.map((column) => groupRowsOf(column, ASKED.both))).toEqual([12, 15]);
  });

  it("counts the pieces", () => {
    const counts = {
      "one found": "1 piece for 3 rows",
      "whole found": "1 piece for 6 rows",
      "each found": "5 pieces for 5 rows",
      "both found": "2 pieces for 6 rows",
      over: "1 jump, and then 12 rows",
      "each again": "5 pieces for 5 rows",
      bright: "5 pieces for 5 rows",
      "each in one": "1 piece for 5 rows",
      rule: "1 piece for 5 rows",
      "one in three": "3 pieces for 3 rows",
      "both in three": "3 pieces for 6 rows",
      end: "3 pieces for 6 rows",
      try: "3 pieces for 6 rows",
    };
    for (const name of FILM.names) {
      const words = counts[name as keyof typeof counts] ?? "";
      expect(formsOf(at(name)).map(countIn), name).toEqual([words, words]);
    }
  });

  it("has a number only for the question of the caption", () => {
    // The old number does not come back while a new question comes.
    for (let shot = shotOf("many"); shot <= shotOf("both"); shot += 0.02) {
      expect(countIn(model({ ...START, shot }).drawing), `shot ${shot}`).toBe("");
    }
  });

  it("has these notes", () => {
    const { table, level, group, piece, only, price, few, depends, rule, hours, ranges } = NOTES;
    const notes = {
      ...{ table, index: level, groups: group, "one found": piece, "whole found": only },
      ...{ "each found": piece, many: price, all: few, over: depends, rule },
      ...{ "one in three": hours, "both in three": hours, end: ranges, try: NOTES.own },
    };
    for (const name of FILM.names) {
      const words = notes[name as keyof typeof notes];
      for (const picture of formsOf(at(name))) {
        expect(wordsIn(picture, /^note/), name).toEqual(words === undefined ? [] : [words]);
      }
    }
    // The notes speak about the groups of the index that is in the picture then.
    expect(group).toBe("Each day is one group, in the order of the hours.");
    expect(hours).toBe("Here it is one piece for each hour.");
    for (const ask of ["one", "both"] as const) {
      expect(piecesFor(ask, "hour")).toBe(lengthOf(ASKED[ask].hour));
      expect(piecesFor(ask, "hour")).toBeLessThan(countOf("hour"));
    }
  });

  it("has the rows of the question bright in the table, and in the index only when they are found", () => {
    const wanted = {
      one: ["Tue 10", "Tue 11", "Tue 12"],
      whole: HOURS.map((hour) => `Tue ${hour}`),
      each: DAYS.map((day) => `${day} 10`),
      both: ["Tue", "Wed"].flatMap((day) => [`${day} 10`, `${day} 11`, `${day} 12`]),
    };
    for (const ask of ASKS) {
      for (const picture of formsOf(at(ask))) {
        expect(brightIn(picture, /^row/)).toEqual(wanted[ask]);
        expect(brightIn(picture, /^(entry|piece)/)).toEqual([]);
        expect(picture.lines).toEqual([]);
      }
      for (const picture of formsOf(at(`${ask} found`))) {
        const pieces = piecesFor(ask, "day");
        expect(brightIn(picture, /^piece/)).toHaveLength(pieces);
        expect(picture.lines.filter(({ key }) => key.startsWith("jump"))).toHaveLength(pieces);
      }
    }
  });

  it("takes the same bright rows from one order into the other one", () => {
    for (const shot of ["bright", "other index"]) {
      for (const picture of formsOf(at(shot))) {
        expect([...brightIn(picture, /^row/)].sort()).toEqual(
          DAYS.map((day) => `${day} 10`).sort(),
        );
        expect([...brightIn(picture, /^entry/)].sort()).toEqual(
          DAYS.map((day) => `${day} 10`).sort(),
        );
      }
    }
    // While the order changes, only the table is there.
    for (const shot of ["away", "turned"]) {
      for (const picture of formsOf(at(shot))) {
        expect(picture.surfaces.filter(({ key }) => !key.startsWith("row"))).toEqual([]);
        expect(wordsIn(picture, /^(name|group|value)/)).toEqual([]);
      }
    }
  });

  it("lets the days fall one after the other, and the first one is on top", () => {
    for (const [from, to, groups] of [
      ["table", "index", DAYS.map((day) => `${day} 9`)],
      ["turned", "other index", HOURS.map((hour) => `Mon ${hour}`)],
    ] as const) {
      const shot = (shotOf(from) + shotOf(to)) / 2;
      const picture = model({ ...START, shot }).drawing;
      const [start, end] = [model(at(from)), model(at(to))].map(({ drawing }) => drawing) as [
        Picture,
        Picture,
      ];
      const wayOf = (row: string): number => {
        const key = `entry ${row}`;
        const [top, bottom] = [boxOf(start, `row ${row}`).top, boxOf(end, key).top];
        const now = picture.surfaces.some((surface) => surface.key === key);
        return now ? (boxOf(picture, key).top - top) / (bottom - top) : 0;
      };
      const ways = groups.map(wayOf);
      expect(ways).toEqual([...ways].sort((a, b) => b - a));
      expect(ways[0]).toBeGreaterThan(0.9);
      expect(ways.at(-1)).toBeLessThan(0.1);
      const places = groups.map((row) =>
        end.surfaces.findIndex(({ key }) => key === `entry ${row}`),
      );
      expect(places).toEqual([...places].sort((a, b) => b - a));
    }
  });

  it("jumps from the end of a piece to the next one, and reads after the jump", () => {
    const end = shotOf("both found");
    for (let shot = end - 1; shot <= end; shot += 0.02) {
      const [picture] = formsOf({ ...START, shot }) as [Picture];
      const [first, second] = [1, 2].map((i) =>
        picture.lines.find(({ key }) => key === `jump both ${i}`),
      );
      const read = picture.surfaces.find(({ key }) => key === "piece both 2");
      if (second !== undefined) {
        expectClose(second.points[0]?.[0] ?? 0, boxOf(picture, "piece both 1").right);
        expectClose(boxOf(picture, "piece both 1").right, boxOf(picture, "entry Tue 12").right);
        expect(first?.points[0]?.[0]).toBeLessThan(boxOf(picture, "entry Mon 9").left);
      }
      if (read !== undefined && read.strength > 0) {
        const target = boxOf(picture, "entry Wed 10");
        expect(second?.points.at(-1)?.[0]).toBeGreaterThan(target.left);
      }
    }
  });

  it("never counts down for the same question", () => {
    const before = new Map<string, number>();
    for (let shot = 0; shot <= shotOf("away"); shot += 0.04) {
      const picture = model({ ...START, shot }).drawing;
      for (const text of shown(picture).filter(({ key }) => key.endsWith("count"))) {
        const count = Number(wordsOf(text));
        expect(count, `${text.key} at ${shot}`).toBeGreaterThanOrEqual(before.get(text.key) ?? 1);
        before.set(text.key, count);
      }
    }
    before.delete("over both count");
    expect([...before.values()]).toEqual(ASKS.map((ask) => piecesFor(ask, "day")));
  });

  it("keeps the wanted rows bright on their way into the other order", () => {
    const wanted = DAYS.map((day) => `entry ${day} 10`);
    for (let shot = shotOf("each again"); shot <= shotOf("bright") + 0.5; shot += 0.02) {
      const { surfaces } = model({ ...START, shot }).drawing;
      for (const [i, key] of wanted.entries()) {
        const entry = surfaces.find((surface) => surface.key === key)?.light ?? 0;
        const piece = surfaces.find((surface) => surface.key === `piece each ${i + 1}`);
        expect(Math.max(entry, piece?.strength ?? 0), `${key} at ${shot}`).toBeGreaterThan(0.99);
      }
    }
  });

  it("has dark words on the bright rows on their way into the other order", () => {
    for (const shot of ["bright", "other index", "each in one"]) {
      const { drawing } = model(at(shot));
      const dark = labelsOf(drawing).filter(({ parts }) => parts[0]?.tone === "dark");
      expect(dark.map(({ key }) => key).sort(), shot).toEqual(
        DAYS.map((day) => `value ${day} 10`).sort(),
      );
    }
  });

  it("shows a value only when its row is nearly at its place in the index", () => {
    const start = shotOf("table");
    for (let shot = start; shot <= shotOf("index"); shot += 0.02) {
      const [wide] = formsOf({ ...START, shot }) as [Picture];
      for (const text of shown(wide).filter(({ key }) => key.startsWith("value"))) {
        const { top } = boxOf(wide, text.key.replace("value", "entry"));
        const end = boxOf(model(at("index")).drawing, "entry Mon 9").top;
        expect(end - top).toBeLessThan(4);
      }
    }
  });

  it("has its jumps above the index, and the first one comes from the left", () => {
    for (const shot of ["one found", "each found", "both found", "over", "both in three"]) {
      for (const picture of formsOf(at(shot))) {
        const { left, top } = boxOf(picture, "entry Mon 9");
        const jumps = picture.lines.filter(({ key }) => key.includes("jump"));
        expect(jumps[0]?.points[0]?.[0]).toBeLessThan(left - 4);
        for (const { points } of jumps) {
          expect(Math.max(...points.map(([, y]) => y))).toBeLessThan(top);
          expect(Math.min(...points.map(([, y]) => y))).toBeLessThan(top - 2);
        }
      }
    }
  });

  it("says how many rows there are when all pieces are found", () => {
    const end = shotOf("each found");
    const counts = [0.35, 0.5, 0.65, 0.8, 1].map((k) =>
      countIn(model({ ...START, shot: end - 1 + k }).drawing),
    );
    expect(counts.at(-1)).toBe("5 pieces for 5 rows");
    expect(counts[1]).toMatch(/^[1-4] pieces?$/);
  });

  it("has one jump and all rows of the two days as the other way", () => {
    const rows = ["Tue", "Wed"].flatMap((day) => HOURS.map((hour) => `${day} ${hour}`));
    expect(model(at("over")).all).toBe(rows.length);
    for (const picture of formsOf(at("over"))) {
      expect(picture.lines.map(({ key }) => key)).toEqual(["over jump", "over read"]);
      const [jump, line] = picture.lines;
      const start = boxOf(picture, "entry Tue 9");
      const landed = jump?.points.at(-1)?.[0] ?? 0;
      expect(landed).toBeGreaterThan(start.left);
      expect(landed).toBeLessThan(start.right);
      expectClose(line?.points[0]?.[0] ?? 0, start.left);
      expectClose(line?.points[1]?.[0] ?? 0, boxOf(picture, "entry Wed 14").right);
      // The line is between the rows and the names below them.
      const y = line?.points[0]?.[1] ?? 0;
      expect(line?.points[1]?.[1]).toBe(y);
      expect(y).toBeGreaterThan(boxOf(picture, "entry Tue 9").bottom);
      const name = labelsOf(picture).find(({ key }) => key === "group Tue") as Label<Tone>;
      expect(y).toBeLessThan(lettersOf(name)[0][1]);
      const read = picture.surfaces.filter(
        ({ key, light }) => key.startsWith("entry") && light > 0,
      );
      expect(read.map(({ key }) => key).sort()).toEqual(rows.map((row) => `entry ${row}`).sort());
    }
    // First the jump, and then the line grows from the left.
    const wayAt = (part: number) =>
      model({ ...START, shot: shotOf("over") - 1 + part }).drawing.lines.map(({ key, points }) => ({
        key,
        long: (points.at(-1)?.[0] ?? 0) - (points[0]?.[0] ?? 0),
      }));
    const early = wayAt(0.45);
    const [middle, end] = [wayAt(0.65), wayAt(1)].map((lines) =>
      lines.find(({ key }) => key === "over read"),
    );
    expect(early.map(({ key }) => key)).toContain("over jump");
    expect(early.map(({ key }) => key)).not.toContain("over read");
    expect(middle?.long).toBeGreaterThan(0);
    expect(middle?.long).toBeLessThan(0.9 * (end?.long ?? 0));
    // It does not run back when the next question comes.
    for (const part of [1.2, 1.4, 1.6]) {
      const { lines } = model({ ...START, shot: shotOf("over") - 1 + part }).drawing;
      const line = lines.find(({ key }) => key === "over read");
      expect((line?.points.at(-1)?.[0] ?? 0) - (line?.points[0]?.[0] ?? 0)).toBe(end?.long);
      expect(line?.strength).toBeLessThan(1);
    }
    const next = model(at("each again")).drawing.lines.map(({ key }) => key);
    expect(next).toEqual(DAYS.map((_, i) => `jump each ${i + 1}`));
  });

  it("has no number while the caption speaks about 365 days", () => {
    for (const picture of formsOf(at("many"))) {
      expect(countIn(picture)).toBe("");
      expect(brightIn(picture, /^piece/)).toHaveLength(5);
    }
  });

  it("does not show the answer before the person has answered", () => {
    for (const picture of formsOf(at("each"))) {
      expect(countIn(picture)).toBe("");
    }
  });

  it("counts with a white number, and makes it cream when it has all pieces", () => {
    const toneAt = (shot: number) => {
      const [picture] = formsOf({ ...START, shot });
      return labelsOf(picture as Picture).find(({ key }) => key === "each count")?.parts[0]?.tone;
    };
    const end = shotOf("each found");
    expect(toneAt(end)).toEqual({ from: "text", to: "answer", k: 1 });
    expect(toneAt(end - 0.4)).toEqual({ from: "text", to: "answer", k: 0 });
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (shot: number) => model({ ...START, shot })[form];
      expect(jumpsOf(pictureAt, shotOf("try"), "lines too"), form).toEqual([]);
    }
  });

  it("starts the last step with the picture of the film", () => {
    // Only the text at the lower edge is another one, and the names have a line for the click.
    const partsOf = (picture: Picture) => ({
      ...picture,
      labels: picture.labels.filter(({ key }) => !key.startsWith("note")),
      lines: picture.lines.filter(({ key }) => !key.startsWith("mark")),
      areas: [],
    });
    expect(formsOf(at("try")).map(partsOf)).toEqual(formsOf(at("both in three")).map(partsOf));
  });
});

describe("the picture of a question", () => {
  test.prop([first, question])("has one box for each piece, over its rows", (column, asked) => {
    const p = ofPerson(column, asked);
    const rows = indexOn(column);
    const pieces = piecesOf(rows, asked);
    expect(model(p).own).toEqual({ pieces: pieces.length, rows: rowsFor(asked) });
    for (const picture of formsOf(p)) {
      expect(textOf(picture, "both count")).toBe(`${pieces.length}`);
      const boxes = picture.surfaces.filter(({ key }) => key.startsWith("piece"));
      expect(boxes).toHaveLength(pieces.length);
      for (const [i, { from, to }] of pieces.entries()) {
        const box = boxOf(picture, `piece both ${i + 1}`);
        const [start, end] = [rows[from - 1], rows[to - 1]].map((row) =>
          boxOf(picture, `entry ${row === undefined ? "" : nameOf(row)}`),
        );
        expectClose(box.left, start?.left ?? 0);
        expectClose(box.right, end?.right ?? 0);
        expectClose(box.top, start?.top ?? 0);
        // The jump ends on the first row of the piece.
        const jump = picture.lines.find(({ key }) => key === `jump both ${i + 1}`);
        const landed = jump?.points.at(-1)?.[0] ?? 0;
        expect(landed).toBeGreaterThan(start?.left ?? 0);
        expect(landed).toBeLessThan(start?.right ?? 0);
      }
    }
  });

  test.prop([own])("has bright names and dark words where the question is", (p) => {
    const asked = { day: rangeOf(p.dayFrom, p.dayTo), hour: rangeOf(p.hourFrom, p.hourTo) };
    const [wide] = formsOf(p) as [Picture];
    const kOf = (key: string): number => {
      const tone = labelsOf(wide).find((text) => text.key === key)?.parts[0]?.tone;
      return typeof tone === "object" && tone.from === "muted" && tone.to === "text" ? tone.k : -1;
    };
    for (const column of COLUMNS) {
      for (const [i, name] of VALUES[column].entries()) {
        const isWanted = isIn(asked[column], i + 1) ? 1 : 0;
        expect(kOf(`head ${name}`)).toBe(isWanted);
        expect(kOf(`group ${name}`)).toBe(column === COLUMNS[p.first] ? isWanted : -1);
      }
    }
    for (const row of indexOn("day")) {
      const text = labelsOf(wide).find(({ key }) => key === `value ${nameOf(row)}`);
      expect(text?.parts[0]?.tone).toBe(wants(asked, row) ? "dark" : "text");
    }
  });

  test.prop([own])("has the rows of the index from left to right in its order", (p) => {
    const column = COLUMNS[p.first] ?? "day";
    for (const picture of formsOf(p)) {
      const lefts = indexOn(column).map((row) => boxOf(picture, `entry ${nameOf(row)}`));
      for (const [i, box] of lefts.entries()) {
        expect(box.left).toBeGreaterThan(lefts[i - 1]?.right ?? Number.NEGATIVE_INFINITY);
      }
      expect(wordsIn(picture, /^group/)).toEqual(VALUES[column]);
      expect(wordsIn(picture, /^name/).join(" ")).toBe(`index on ${column}, ${otherOf(column)}`);
    }
    const letters = column === "day" ? HOURS : ["Mo", "Tu", "We", "Th", "Fr"];
    const [wide, tall] = formsOf(p) as [Picture, Picture];
    expect(wordsIn(wide, /^value/)).toEqual(
      Array.from({ length: countOf(column) }, () => letters).flat(),
    );
    expect(wordsIn(wide, /^(least|most)|found/)).toEqual([]);
    // A phone has no room for each value. Each group of the question has the names of its found rows.
    const asked = { day: rangeOf(p.dayFrom, p.dayTo), hour: rangeOf(p.hourFrom, p.hourTo) };
    const { from, to } = asked[otherOf(column)];
    const names = from === to ? letters[from - 1] : `${letters[from - 1]}-${letters[to - 1]}`;
    const found = shown(tall).filter(({ key }) => key.startsWith("both found"));
    expect(found.map(wordsOf)).toEqual(
      Array.from({ length: lengthOf(asked[column]) }, () => names),
    );
    for (const [i, text] of found.entries()) {
      const value = VALUES[column][asked[column].from - 1 + i];
      const [left, right] = [from, to].map((place) => {
        const second = VALUES[otherOf(column)][place - 1];
        return boxOf(
          tall,
          `entry ${column === "day" ? `${value} ${second}` : `${second} ${value}`}`,
        );
      });
      const middle = ((left?.left ?? 0) + (right?.right ?? 0)) / 2;
      const [start, end] = edgesOf(text);
      expect(Math.abs((start + end) / 2 - middle)).toBeLessThan(0.2);
    }
    expect(wordsIn(tall, /^(least|most)/)).toEqual([]);
  });

  it("names the first and the last row of the first group on a phone, before a question comes", () => {
    for (const [shot, ends] of [
      ["index", ["9", "14"]],
      ["one", []],
      ["one found", []],
    ] as const) {
      expect(wordsIn(model(at(shot)).tall, /^(least|most)/)).toEqual(ends);
    }
    const { tall } = model(at("index"));
    const [least, most] = ["least", "most"].map((key) => labelsOf(tall).find((t) => t.key === key));
    expectClose(edgesOf(least as Label<Tone>)[0], boxOf(tall, "entry Mon 9").left);
    expectClose(edgesOf(most as Label<Tone>)[1], boxOf(tall, "entry Mon 14").right);
  });

  it("does not show the names of the found rows before the search finds them", () => {
    const end = shotOf("each found");
    const namesAt = (shot: number) => wordsIn(model({ ...START, shot }).tall, /^each found/);
    expect(namesAt(end - 1)).toEqual([]);
    const now = namesAt(end - 0.5);
    expect(now.length).toBeGreaterThan(0);
    expect(now.length).toBeLessThan(5);
    expect(namesAt(end)).toEqual(DAYS.map(() => "10"));
  });

  it("does not depend on the order of the two ends in a link", () => {
    const { dayFrom, dayTo, hourFrom, hourTo } = OWN;
    const turned = { dayFrom: dayTo, dayTo: dayFrom, hourFrom: hourTo, hourTo: hourFrom };
    expect(model({ ...at("try"), ...turned }).own).toEqual(model(at("try")).own);
  });

  test.prop([own])("has a place for a click on the name of each day and each hour", (p) => {
    const before = { day: rangeOf(p.dayFrom, p.dayTo), hour: rangeOf(p.hourFrom, p.hourTo) };
    for (const picture of formsOf(p)) {
      expect(picture.areas).toHaveLength(11);
      for (const { key, set, corners, label } of picture.areas) {
        const [column = "day", name = ""] = key.split(" ") as [Column, string];
        const value = VALUES[column].indexOf(name) + 1;
        const { from, to } = rangeAfter(before[column], value, countOf(column));
        expect(set).toEqual({ [`${column}From`]: from, [`${column}To`]: to });
        const names = [from, to].map((place) => VALUES[column][place - 1]);
        expect(label).toBe(
          from === to
            ? `Ask for the ${column} ${names[0]}`
            : `Ask for the ${column}s ${names.join(" to ")}`,
        );
        // The area is on the name.
        const text = labelsOf(picture).find((one) => one.key === `head ${name}`) as Label<Tone>;
        const [upper, lower] = lettersOf(text);
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        expect(Math.min(...xs)).toBeLessThanOrEqual(upper[0]);
        expect(Math.max(...xs)).toBeGreaterThanOrEqual(lower[0]);
        expect(Math.min(...ys)).toBeLessThanOrEqual(upper[1]);
        expect(Math.max(...ys)).toBeGreaterThanOrEqual(lower[1]);
      }
    }
  });

  it("has a line below each name that a person can click, and only in the last step", () => {
    for (const shot of FILM.names) {
      for (const picture of formsOf(at(shot))) {
        const marks = picture.lines.filter(({ key }) => key.startsWith("mark"));
        expect(marks.map(({ key }) => key.replace("mark head ", ""))).toEqual(
          shot === "try" ? [...DAYS, ...HOURS] : [],
        );
        for (const { key, points } of marks) {
          const text = labelsOf(picture).find((one) => `mark ${one.key}` === key) as Label<Tone>;
          expect(points.map(([x]) => x)).toEqual([...edgesOf(text)]);
          expect(points[0]?.[1]).toBeGreaterThan(text.at[1]);
        }
      }
    }
  });

  it("has places for a click only in the last step", () => {
    for (const shot of FILM.names) {
      const areas = formsOf(at(shot)).flatMap((picture) => picture.areas);
      expect(areas.length > 0).toBe(shot === "try");
    }
  });
});

describe("the picture", () => {
  it("has the name of each day above its rows, and the name of each hour beside its rows", () => {
    for (const picture of formsOf(at("table"))) {
      const nameAt = (name: string) => {
        const text = labelsOf(picture).find(({ key }) => key === `head ${name}`) as Label<Tone>;
        const [[left, top], [right, bottom]] = lettersOf(text);
        return { x: (left + right) / 2, y: (top + bottom) / 2, right, bottom };
      };
      for (const row of indexOn("day")) {
        const box = boxOf(picture, `row ${nameOf(row)}`);
        const [day, hour] = [nameAt(DAYS[row.day - 1] ?? ""), nameAt(HOURS[row.hour - 1] ?? "")];
        expect(day.x).toBeGreaterThan(box.left);
        expect(day.x).toBeLessThan(box.right);
        expect(day.bottom).toBeLessThan(box.top);
        expect(hour.y).toBeGreaterThan(box.top);
        expect(hour.y).toBeLessThan(box.bottom);
        expect(hour.right).toBeLessThan(box.left);
      }
      // The days go to the right, and the hours go down.
      const [xs, ys] = [DAYS.map((day) => nameAt(day).x), HOURS.map((hour) => nameAt(hour).y)];
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      expect(ys).toEqual([...ys].sort((a, b) => a - b));
    }
  });

  test.prop([params])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  /** The pairs of texts that lie on each other. */
  const pairsOf = (picture: Picture): readonly string[] => {
    const texts = shown(picture).map((text) => ({ key: text.key, box: lettersOf(text) }));
    return texts.flatMap(({ key, box: [from, to] }, i) =>
      texts.slice(i + 1).flatMap(({ key: other, box: [start, end] }) => {
        const across = Math.min(to[0], end[0]) - Math.max(from[0], start[0]);
        const down = Math.min(to[1], end[1]) - Math.max(from[1], start[1]);
        return Math.min(across, down) > 0.01 ? [`${key} on ${other}`] : [];
      }),
    );
  };
  it("has no text on another text, also while the picture moves", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.05) {
      expect(formsOf({ ...START, shot }).flatMap(pairsOf), `shot ${shot}`).toEqual([]);
    }
  });
  test.prop([own])("has no text on another text for each question", (p) => {
    expect(formsOf(p).flatMap(pairsOf)).toEqual([]);
  });

  test.prop([own])(
    "has each value on its row, and the columns of the index beside the rows",
    (p) => {
      const [wide] = formsOf(p) as [Picture];
      for (const text of shown(wide)) {
        const [left, right] = edgesOf(text);
        if (text.key.startsWith("value")) {
          const box = boxOf(wide, text.key.replace("value", "entry"));
          expect(left).toBeGreaterThan(box.left);
          expect(right).toBeLessThan(box.right);
        }
        if (text.key.startsWith("name")) {
          expect(right).toBeLessThan(boxOf(wide, "entry Mon 9").left);
        }
      }
    },
  );

  test.prop([params])(
    "has one name for each part, and cream only for the number of the pieces",
    (p) => {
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
        expect(picture.surfaces.every(({ tone }) => tone === "row")).toBe(true);
      }
    },
  );

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = model(p);
    model(other);
    expect(model(p)).toEqual(before);
  });
});

describe("the captions", () => {
  const captions = (id: string, overrides: Record<string, number> = {}): readonly string[] => {
    const step = scene.steps.find((one) => one.id === id);
    const all: string[] = [];
    for (let t = (step?.start ?? 0) + 0.05; t < (step?.end ?? 0); t += 0.1) {
      const { caption } = scene.frame(t, overrides);
      if (all.at(-1) !== caption) {
        all.push(caption);
      }
    }
    return all;
  };

  it("say the numbers of the film", () => {
    expect(captions("one").slice(-2)).toEqual([
      "They are neighbours: 1 piece.",
      "All of Tuesday is also 1 piece.",
    ]);
    expect(captions("each")).toContain("So we find 5 pieces.");
    expect(captions("both").slice(1)).toEqual([
      "One piece for each day.",
      "Or 1 jump, and read all 12 rows.",
    ]);
    expect(captions("swap").filter((text) => text.includes("piece"))).toEqual([
      "Back to each day at 10: 5 pieces.",
      "Each day at 10: now 1 piece.",
      "3 pieces now, and 1 before.",
      "3 pieces now, and 2 before.",
    ]);
  });

  it("say the order of the index that is in the picture then", () => {
    const said = new Map([
      ["First the day, then the hour.", "index on day, hour"],
      ["First the hour, then the day.", "index on hour, day"],
      ["First the column with one value.", "index on hour, day"],
    ]);
    const seen = new Set<string>();
    for (let t = 0; t < scene.duration; t += 0.1) {
      const { caption, params } = scene.frame(t, {});
      const name = said.get(caption);
      if (name !== undefined) {
        seen.add(caption);
        expect(wordsIn(model(params as PairParams).drawing, /^name/).join(" "), caption).toBe(name);
      }
    }
    expect([...seen]).toEqual([...said.keys()]);
    // The rule is about the question in the picture: one hour, and more than one day.
    expect([lengthOf(ASKED.each.hour), lengthOf(ASKED.each.day)]).toEqual([1, 5]);
  });

  it("answer the person", () => {
    expect(captions("each", { guess: 7 })).toContain("You said 7. It is 5.");
  });

  test.prop([own])("say how many pieces the question of the person has", (p) => {
    const { shot: _, guess: __, ...values } = p;
    const { caption } = scene.frame((scene.steps.at(-1)?.end ?? 0) - 0.01, values);
    const { rows, pieces } = model(p).own;
    const isOld = Object.entries(OWN).every(([key, value]) => p[key as keyof typeof OWN] === value);
    expect(caption).toBe(
      isOld
        ? "Find a question with 1 piece."
        : rows === 1
          ? "1 row is always 1 piece."
          : `${rows} rows: ${pieces} ${pieces === 1 ? "piece" : "pieces"}.`,
    );
  });

  it("shows the question of each step at its stop, and the last step has the picture of the person", () => {
    const shots = scene.steps.map(
      ({ start }) => (scene.frame(start, {}).params as PairParams).shot,
    );
    const names = ["table", "one", "each", "both", "each again", "try"];
    expect(shots).toEqual(names.map(shotOf));
    // The controls of the person come with this picture, and not before it.
    const { start } = scene.steps.at(-1) as (typeof scene.steps)[number];
    const early = [0.25, 0.2, 0.05].map((before) => scene.frame(start - before, {}).controls);
    expect(early).toEqual([[], [], []]);
    expect(scene.frame(start, {}).controls).toHaveLength(5);
  });
});
