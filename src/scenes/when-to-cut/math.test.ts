import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { AnyColumn } from "../../math/cut/table";
import { type Drawing, inkOn, type Label, type Place, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { boxOf, doubleKeys, labelsOf, outsideOf, textOf } from "../../test/picture";
import { lightOf, model, PICKS, SECONDS, type Tone, type WhenParams } from "./math";
import { mustBeEqual, resultOf, secondFor, type Values } from "./math/rules";
import { LIGHTS } from "./math/story";
import { scene } from "./scene";

/** The data and the rules of the scene, written one more time. */
const COLUMNS = ["name", "base", "id", "code", "day"] as const;
const ROWS = [
  "Ada Oslo 10 OS1 Mon",
  "Ada Oslo 10 OS2 Fri",
  "Bo Lima 20 LM7 Mon",
  "Bo Lima 20 OS1 Tue",
  "Dara Oslo 40 OS1 Fri",
  "Eli Kyiv 50 KV3 Tue",
  "Eli Kyiv 50 KV4 Fri",
];
const valuesOf = (row: string | undefined): Values => {
  const [name = "", base = "", id = "", code = "", day = ""] = (row ?? "").split(" ");
  return { name, base, id, code, day };
};
const inOne = (row: Values): string => COLUMNS.map((column) => row[column]).join(" ");
const FIRST = valuesOf(ROWS[0]);
const isAllowed = (a: Values, b: Values): boolean => {
  const one = a.id !== b.id || (a.name === b.name && a.base === b.base);
  const two = a.code !== b.code || a.day !== b.day || a.id === b.id;
  return one && two;
};
/** All sets of columns. */
const STARTS = Array.from({ length: 2 ** COLUMNS.length }, (_, bits) =>
  COLUMNS.filter((_, i) => bits & (2 ** i)),
);
const isIn = (part: readonly AnyColumn[], all: readonly AnyColumn[]) =>
  part.every((column) => all.includes(column));

/**
 * What must be equal, without any use of a rule one after the other: look at each
 * way in which two rows can be equal, keep the allowed ones, and take what all of
 * them have.
 */
function closureOf(start: readonly AnyColumn[]): readonly AnyColumn[] {
  const zero: Values = { name: "0", base: "0", id: "0", code: "0", day: "0" };
  const ways = STARTS.filter((equal) => isIn(start, equal)).filter((equal) => {
    const other = Object.fromEntries(COLUMNS.map((c) => [c, equal.includes(c) ? "0" : "1"]));
    return isAllowed(zero, other as unknown as Values);
  });
  return COLUMNS.filter((column) => ways.every((equal) => equal.includes(column)));
}

const START: WhenParams = {
  light: 0,
  guest: 0,
  renumber: 0,
  names: 0,
  ids: 0,
  zoom: 0,
  pair: 0,
  code: 0,
  day: 0,
  id: 0,
  rest: 0,
  cut: 0,
  lines: 0,
  answer: 0,
  pickName: 0,
  pickBase: 0,
  pickId: 0,
  pickCode: 0,
  pickDay: 0,
};
/** The two parts after the cut. */
const PARTS: WhenParams = {
  ...START,
  light: lightOf("end"),
  zoom: 1,
  pair: 1,
  id: 1,
  rest: 1,
  cut: 2,
  lines: 1,
};
const TRY: WhenParams = { ...START, zoom: 1, pair: 2, light: lightOf("quiet") };
const pick = (start: readonly AnyColumn[]): WhenParams => ({
  ...TRY,
  ...Object.fromEntries(start.map((column) => [PICKS[column], 1])),
});

const share = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const upTo = (most: number) => fc.oneof(fc.nat(most), between(0, most));
/** The lights of the table, and the lights of the two rows alone. */
const inTable = upTo(lightOf("two"));
const alone = between(lightOf("two"), Object.keys(LIGHTS).length - 1);
/** The moments of the scene: the table with the new row, the two rows alone, and the two parts. */
const params: fc.Arbitrary<WhenParams> = fc.oneof(
  fc
    .record({ light: inTable, guest: upTo(2), renumber: share, names: upTo(2), ids: upTo(2) })
    .map((some) => ({
      ...START,
      ...some,
      names: some.guest < 1 ? Math.min(some.names, 1) : some.names,
      ids: some.guest < 1 ? Math.min(some.ids, 1) : some.ids,
    })),
  fc
    .record({
      light: alone,
      zoom: share,
      pair: upTo(2),
      code: share,
      day: share,
      id: share,
      rest: share,
      answer: share,
    })
    .map((some) => ({
      ...START,
      ...some,
      ...(some.zoom < 1 ? { code: 0, day: 0, id: 0, rest: 0, answer: 0 } : {}),
    })),
  fc
    .record({ light: alone, cut: upTo(2), lines: share })
    .map((some) => ({ ...PARTS, ...some, lines: some.cut < 2 ? 0 : some.lines })),
  fc.constantFrom(...STARTS).map(pick),
);

type Picture = Drawing<Tone>;
const formsOf = (p: WhenParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const partOf = (column: AnyColumn) => (column === "code" || column === "day" ? "flight" : "pilot");
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);
/** The words of a row of the table, or of the new row. */
const rowIn = (picture: Picture, j: number): string =>
  COLUMNS.map((column) => textOf(picture, `${partOf(column)}-${j}-${column}`)).join(" ");
/** The words of a column from the top to the bottom. */
const columnIn = (picture: Picture, column: AnyColumn): readonly string[] =>
  shown(picture)
    .filter(({ key }) => new RegExp(`^${partOf(column)}-\\d+-${column}$`).test(key))
    .map(wordsOf);
/** The surface on which a word stands. */
function under(picture: Picture, word: Label<Tone> | undefined) {
  const [x, y] = word?.at ?? [0, 0];
  const found = picture.surfaces.filter(({ outline }) => {
    const [xs, ys] = [outline.map((at) => at[0]), outline.map((at) => at[1])];
    return x > Math.min(...xs) && x < Math.max(...xs) && y > Math.min(...ys) && y < Math.max(...ys);
  });
  return found.at(-1);
}
/** The columns with a bright word. */
const brightIn = (picture: Picture): readonly AnyColumn[] =>
  COLUMNS.filter((column) => {
    const words = shown(picture).filter(({ key }) => key.endsWith(`-${column}`));
    const cells = words.filter(({ key }) => /^(pilot|flight)-\d/.test(key));
    return cells.length > 0 && cells.every((word) => (under(picture, word)?.light ?? 0) > 0.5);
  });
/** The columns with a bright name. */
const startIn = (picture: Picture): readonly AnyColumn[] =>
  COLUMNS.filter((column) => {
    const head = picture.labels.find(({ key }) => key === `head-${partOf(column)}-${column}`);
    const tone = head?.parts[0]?.tone;
    return typeof tone === "object" && tone.k > 0.5;
  });
const WORDS = { nothing: "no copy", everything: "a key", some: "a copy" } as const;
/** The id decides the name and the base. Only code and day together decide all of the row. */
const resultFor = (start: readonly AnyColumn[]) =>
  start.includes("code") && start.includes("day")
    ? "everything"
    : start.includes("id")
      ? "some"
      : "nothing";

describe("the rules", () => {
  it.each(STARTS)("say what must be equal, for the start %s %s %s %s %s", (...start) => {
    const columns = COLUMNS.filter((column) => start.includes(column));
    expect(mustBeEqual(columns)).toEqual(closureOf(columns));
    expect(resultOf(columns).result).toBe(resultFor(columns));
    expect([...columns, ...resultOf(columns).more].sort()).toEqual([...closureOf(columns)].sort());
  });

  it("make a copy only for a start with the id, and without the code or the day", () => {
    const copies = STARTS.filter((start) => resultOf(start).result === "some");
    const right = STARTS.filter(
      (start) => start.includes("id") && !(start.includes("code") && start.includes("day")),
    );
    expect(copies).toEqual(right);
    // The two rows are then equal in the id and in all that it decides, but they are two rows.
    for (const start of copies) {
      const same = closureOf(start);
      expect(["name", "base", "id"].every((column) => same.includes(column as AnyColumn))).toBe(
        true,
      );
      expect(same.length).toBeLessThan(COLUMNS.length);
    }
  });

  it("have a second row for each start that is equal only where it must be", () => {
    for (const start of STARTS) {
      const second = secondFor(start);
      expect(COLUMNS.filter((column) => second[column] === FIRST[column])).toEqual(
        closureOf(start),
      );
      expect(ROWS.every((row) => isAllowed(second, valuesOf(row)))).toBe(true);
    }
  });

  it("are not the only patterns in the table: the name decides the base there, by luck", () => {
    const rows = ROWS.map(valuesOf);
    const sameName = (all: readonly Values[]) =>
      all.every((a) => all.every((b) => a.name !== b.name || a.base === b.base));
    expect(sameName(rows)).toBe(true);
    const picture = model({ ...START, guest: 2 }).drawing;
    const guest = valuesOf(rowIn(picture, ROWS.length));
    expect(sameName([...rows, guest])).toBe(false);
    // The new row is allowed. With the id of the first pilot, it is not.
    expect(rows.every((row) => isAllowed(row, guest))).toBe(true);
    const again = valuesOf(rowIn(model({ ...START, guest: 1, renumber: 1 }).drawing, ROWS.length));
    expect(again).toEqual({ ...guest, id: FIRST.id });
    expect(rows.filter((row) => !isAllowed(row, again)).map(inOne)).toEqual(ROWS.slice(0, 2));
  });
});

describe("the table", () => {
  test.prop([inTable, upTo(2)])("has the rows of the data", (number, guest) => {
    for (const picture of formsOf({ ...START, light: number, guest })) {
      expect(ROWS.map((_, j) => rowIn(picture, j))).toEqual(ROWS);
    }
  });

  it("takes the new row, so that it stands as near as the other rows", () => {
    const spaceOf = (picture: Picture, j: number) =>
      boxOf(picture, `pilot-${j}-name`).top - boxOf(picture, `pilot-${j - 1}-name`).bottom;
    for (const [i, picture] of formsOf({ ...START, guest: 2 }).entries()) {
      expectClose(spaceOf(picture, ROWS.length) + 100, spaceOf(picture, 1) + 100);
      const before = formsOf({ ...START, guest: 1 })[i] ?? picture;
      expect(spaceOf(before, ROWS.length)).toBeGreaterThan(3 * spaceOf(before, 1));
    }
  });

  test.prop([share, fc.constantFrom("name", "id")])(
    "has lines only between rows with an equal name, or an equal id",
    (renumber, column) => {
      const lines = column === "name" ? { names: 2 } : { ids: 2, renumber: 1 };
      for (const picture of formsOf({ ...START, guest: 1, renumber, ...lines })) {
        const ends = picture.lines
          .filter(({ key }) => key.startsWith("link-"))
          .map(({ points }) =>
            [points[0], points.at(-1)].map((at) => {
              const side = column === "name" ? "left" : "right";
              return [...ROWS.keys(), ROWS.length].find((j) => {
                const key = `pilot-${j}-name`;
                const box = boxOf(picture, key);
                const [x, y] = at ?? [0, 0];
                return (
                  Math.abs(box[side] - x) < 1e-6 && Math.abs((box.top + box.bottom) / 2 - y) < 1e-6
                );
              });
            }),
          );
        expect(ends).toEqual([
          [0, 1],
          [1, ROWS.length],
        ]);
        for (const [a = -1, b = -1] of ends) {
          const [one, other] = [a, b].map((j) => valuesOf(rowIn(picture, j))[column as "name"]);
          expect(one).toBe(other);
        }
      }
    },
  );
});

describe("two rows that are equal in some columns", () => {
  it.each(STARTS.slice(1))(
    "melt where they must be equal, for the start %s %s %s %s %s",
    (...some) => {
      const start = COLUMNS.filter((column) => some.includes(column));
      const all = closureOf(start);
      const p = pick(start);
      const second = secondFor(start);
      for (const picture of formsOf(p)) {
        for (const column of COLUMNS) {
          const words = columnIn(picture, column);
          expect(words).toEqual(
            all.includes(column) ? [FIRST[column]] : [FIRST[column], second[column]],
          );
        }
        expect(brightIn(picture)).toEqual(all);
        expect(startIn(picture)).toEqual(start);
        expect(textOf(picture, "answer")).toBe(WORDS[resultFor(start)]);
      }
      // The sentence names the columns that must be equal, too.
      const { caption } = scene.frame(scene.duration - 1, p);
      const more = all.filter((column) => !start.includes(column));
      const result = resultFor(start);
      // If the person clicked all that the id decides, the sentence says why this is a copy.
      // If the person clicked more than a key needs, the sentence names the key.
      const isMore = result === "everything" && start.length > 2;
      const named: readonly AnyColumn[] = isMore
        ? ["code", "day"]
        : result !== "some"
          ? []
          : more.length > 0
            ? more
            : ["name", "base", "id"];
      expect(
        COLUMNS.filter((column) => caption.toLowerCase().includes(column)),
        caption,
      ).toEqual(COLUMNS.filter((column) => named.includes(column)));
      expect(/^Nothing else/.test(caption)).toBe(result === "nothing");
      expect(/^All must/.test(caption)).toBe(result === "everything" && !isMore);
    },
  );

  test.prop([fc.constantFrom(...STARTS)])("have a place for a click on each column", (start) => {
    for (const picture of formsOf(pick(start))) {
      expect(picture.areas).toHaveLength(COLUMNS.length);
      for (const [i, { corners, label, pressed, set }] of picture.areas.entries()) {
        const column = COLUMNS[i] ?? "name";
        expect(label).toContain(`"${column}"`);
        expect(pressed).toBe(start.includes(column));
        // A second click gives the column free again. The other columns stay as they are.
        expect(set).toEqual({ [PICKS[column]]: start.includes(column) ? 0 : 1 });
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        const inside = labelsOf(picture).filter(
          ({ at: [x, y] }) =>
            x > Math.min(...xs) &&
            x < Math.max(...xs) &&
            y > Math.min(...ys) &&
            y < Math.max(...ys),
        );
        expect([...new Set(inside.map(({ key }) => key.split("-").at(-1)))]).toEqual([column]);
      }
    }
  });
});

describe("the two parts", () => {
  it("both have the id, and a line between equal ids", () => {
    for (const picture of formsOf(PARTS)) {
      const box = (key: string) => boxOf(picture, key);
      const side = (key: string, name: "left" | "right"): Place => [
        box(key)[name],
        (box(key).top + box(key).bottom) / 2,
      ];
      expect(COLUMNS.slice(0, 3).map((column) => columnIn(picture, column))).toEqual([
        ["Ada"],
        ["Oslo"],
        ["10"],
      ]);
      const flights = shown(picture).filter(({ key }) => /^flight-\d-/.test(key));
      expect(flights.map(wordsOf)).toEqual(["10", "10", "OS1", "OS2", "Mon", "Fri"]);
      // The one pilot is a row as high as each of the two flights.
      const heights = ["pilot-0-name", "flight-0-id"].map((key) => box(key).bottom - box(key).top);
      expectClose(heights[0] ?? 0, heights[1] ?? 0);
      const ends = picture.lines.map(({ points }) => [points[0], points.at(-1)]);
      expect(ends).toHaveLength(2);
      ends.forEach(([from, to], i) => {
        const key = ["flight-0-id", "flight-3-id"][i] ?? "";
        const right = [side("pilot-0-name", "right"), side(key, "left")];
        for (const [end, at] of [from, to].map((end, e) => [end, right[e]] as const)) {
          expectClose((end?.[0] ?? 0) + 100, (at?.[0] ?? 0) + 100);
          expectClose((end?.[1] ?? 0) + 100, (at?.[1] ?? 0) + 100);
        }
      });
    }
  });
});

describe("the picture", () => {
  test.prop([params])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  // The copy of an id shows when it is out of its word. This is not the same moment in the two forms.
  test.prop([params])("shows the same in both forms", (p) => {
    const [wide, tall] = formsOf(p).map(({ surfaces, labels, areas }) => ({
      surfaces: surfaces.map(({ key, light: own }) => [key, own]),
      labels: labels.map(({ key, parts, strength }) => [key, parts, strength]),
      areas: areas.map(({ label, pressed, set }) => [label, pressed, set]),
    }));
    expect(tall).toEqual(wide);
  });

  test.prop([params])("has one name for each part, and only the answer is cream", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      const { labels, ...others } = picture;
      const cream = labels.filter(({ parts }) => parts.some(({ tone }) => tone === "answer"));
      expect(cream).toEqual(labels.filter(({ key }) => key === "answer"));
      expect(JSON.stringify(others)).not.toContain('"answer"');
    }
  });

  test.prop([params])("has dark words on a bright cell, and light words on a quiet cell", (p) => {
    for (const picture of formsOf(p)) {
      const words = picture.labels.filter(({ key }) => /^(pilot|flight)-\d/.test(key));
      for (const word of words) {
        const own = under(picture, word);
        expect(
          word.parts.map(({ tone }) => tone),
          word.key,
        ).toEqual([inkOn(own?.light ?? -1)]);
      }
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
    const p = values as WhenParams;
    return { t: i / RATE, caption, p, forms: formsOf(p) };
  });
  const lastWith = (words: string) => {
    const found = moments.filter(({ caption }) => caption.includes(words)).at(-1);
    if (found === undefined) {
      throw new Error(`No caption has the words "${words}".`);
    }
    return { ...found, picture: found.forms[0] as Picture };
  };

  it("show what must be equal, each time when a result stands there", () => {
    const results = moments.filter(({ p }) => p.answer === 1);
    const words = new Set(results.map(({ forms }) => textOf(forms[0] as Picture, "answer")));
    expect([...words]).toEqual(["no copy", "a key", "a copy"]);
    for (const { forms, caption } of results) {
      for (const picture of forms) {
        const start = startIn(picture);
        const all = closureOf(start);
        expect(textOf(picture, "answer"), caption).toBe(WORDS[resultFor(start)]);
        const melted = COLUMNS.filter((column) => columnIn(picture, column).length === 1);
        expect(melted, caption).toEqual(all);
      }
    }
    // The lights at the end of a result are on what must be equal.
    for (const caption of ["Equal values alone are not a copy", "are a key", "this is a copy"]) {
      const { picture } = lastWith(caption);
      expect(brightIn(picture), caption).toEqual(closureOf(startIn(picture)));
    }
  });

  it("take the row that is allowed, and refuse the other one", () => {
    const all = (picture: Picture) => [...ROWS.keys(), ROWS.length].map((j) => rowIn(picture, j));
    const taken = lastWith("must take this row");
    expect(taken.p.guest).toBe(2);
    expect(all(taken.picture).at(-1)).toBe("Ada Lima 60 LM7 Fri");
    const two = lastWith("has two bases");
    expect(all(two.picture).at(-1)).toBe("Ada Lima 10 LM7 Fri");
    const refused = lastWith("must refuse this row");
    expect(labelsOf(refused.picture).some(({ key }) => key.startsWith("pilot-7-"))).toBe(false);
  });

  it("say what the rows show", () => {
    expect(ROWS.filter((row) => row.startsWith("Ada")).every((row) => row.includes("Oslo"))).toBe(
      true,
    );
    expect(startIn(lastWith("The same name, the same base").picture)).toEqual(["name"]);
    expect(brightIn(lastWith("The same name, the same base").picture)).toEqual(["name", "base"]);
    expect(startIn(lastWith("The id decides the base").picture)).toEqual(["id"]);
    expect(brightIn(lastWith("The id decides the base").picture)).toEqual(["base", "id"]);
    const name = lastWith("the id decides the name").picture;
    expect(startIn(name)).toEqual(["id"]);
    expect(brightIn(name)).toEqual(closureOf(["id"]));
    // The two rows with the same code, and the two rows with the same id, are rows of the table.
    expect(SECONDS.map(inOne).every((row) => ROWS.includes(row))).toBe(true);
    expect(SECONDS[0]?.code).toBe(FIRST.code);
    expect(SECONDS[1]?.id).toBe(FIRST.id);
    const { picture: parts } = lastWith("In this part, the id is a key");
    expect(brightIn(parts)).toEqual(["name", "base"]);
    // The id is a key only of the pilots. So its name is quiet at the flights.
    const lightOfHead = (part: string) => {
      const tone = parts.labels.find(({ key }) => key === `head-${part}-id`)?.parts[0]?.tone;
      return typeof tone === "object" ? tone.k : Number.NaN;
    };
    expect(["pilot", "flight"].map(lightOfHead)).toEqual([1, 0]);
    expect(startIn(lastWith("code and day are").picture)).toEqual(["code", "day"]);
  });

  it("never let a word jump, or change while a person sees it", () => {
    // The way of a word between two moments, in hundredths of the picture height.
    const far = 4;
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
              (wordsOf(from) !== wordsOf(text) ||
                Math.hypot(text.at[0] - from.at[0], text.at[1] - from.at[1]) > far)
            );
          })
          .map(({ key }) => `${key} at ${t}`);
      }),
    );
    expect(jumps).toEqual([]);
  });

  it("change only the light that comes next, so no other light shows on the way", () => {
    const numbers = moments.map(({ p }) => p.light);
    const stops = numbers.filter((n, i) => Number.isInteger(n) && n !== numbers[i - 1]);
    for (const [i, n] of stops.entries()) {
      expect(i === 0 || n - (stops[i - 1] ?? 0) === 1 || n === stops[i - 1]).toBe(true);
    }
  });
});
