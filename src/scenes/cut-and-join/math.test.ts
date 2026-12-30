import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, inkOn, type Place, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { boxOf, doubleKeys, labelsOf, outsideOf, textOf } from "../../test/picture";
import { CUTS, type CutParams, model, type Tone } from "./math";
import { LIGHTS, lightOf } from "./math/story";
import { scene } from "./scene";

/** The data of the scene, written one more time: name, base, id, code, day. */
const ROWS = [
  "Ada Oslo 10 OS1 Mon",
  "Ada Oslo 10 OS2 Fri",
  "Bo Lima 20 LM7 Mon",
  "Bo Lima 20 OS1 Tue",
  "Dara Oslo 40 OS1 Fri",
  "Eli Kyiv 50 KV3 Tue",
  "Eli Kyiv 50 KV4 Fri",
].map((row) => row.split(" "));
const PLACE = { name: 0, base: 1, id: 2 } as const;
type Column = keyof typeof PLACE;
const inOne = (rows: readonly (readonly string[])[]) => rows.map((row) => row.join(" ")).sort();

/** The rows that a join gives after a cut at this column: each flight with each pilot that has an equal value. */
function joinAt(column: Column): readonly (readonly string[])[] {
  const place = PLACE[column];
  const pilots = [...new Set(ROWS.map((row) => row.slice(0, 3).join(" ")))].map((p) =>
    p.split(" "),
  );
  return ROWS.flatMap((row) =>
    pilots
      .filter((pilot) => pilot[place] === row[place])
      .map((pilot) => [...pilot, ...row.slice(3)]),
  );
}
const isTrue = (row: readonly string[]) => inOne(ROWS).includes(row.join(" "));

const share = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const upTo = (most: number) => fc.oneof(fc.nat(most), between(0, most));
const params: fc.Arbitrary<CutParams> = fc
  .record({
    round: fc.nat(2),
    split: upTo(3),
    looked: upTo(7),
    copied: share,
    home: share,
    order: share,
    light: upTo(Object.keys(LIGHTS).length - 1),
    note: share,
    count: share,
    away: share,
    pick: fc.constant(0),
  })
  // The motions of a round follow one after the other, as in the steps.
  .map((p) => {
    const looked = p.split < 3 ? 0 : p.looked;
    const copied = looked < 7 ? 0 : p.copied;
    return {
      ...p,
      split: p.round * 3 + p.split,
      looked: p.round * 7 + looked,
      copied: p.round + copied,
      home: copied < 1 ? 0 : p.home,
      order: p.split > 0 ? 1 : p.order,
    };
  });

/** The table before the first cut. */
const START: CutParams = {
  round: 0,
  split: 0,
  looked: 0,
  copied: 0,
  home: 0,
  order: 0,
  light: lightOf("parts"),
  note: 0,
  count: 0,
  away: 0,
  pick: 0,
};
/** A round after its last motion. */
const afterRound = (round: number, copied = 1): CutParams => ({
  ...START,
  round,
  split: 3 * (round + 1),
  looked: 7 * (round + 1),
  copied: round + copied,
  order: 1,
  light: lightOf("end"),
});
const END = afterRound(2, 0);
const COLUMNS = ["id", "base", "id"] as const;

type Picture = Drawing<Tone>;
const formsOf = (p: CutParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const keysOf = (picture: Picture, start: string) =>
  picture.surfaces.map(({ key }) => key).filter((key) => key.startsWith(start));

/** The surface with this side at a place, in the middle of its height. */
function rowAt(picture: Picture, side: "left" | "right", [x, y]: Place): string | undefined {
  return picture.surfaces
    .map(({ key }) => ({ key, box: boxOf(picture, key) }))
    .find(
      ({ box }) =>
        Math.abs(box[side] - x) < 1e-6 && Math.abs((box.top + box.bottom) / 2 - y) < 1e-6,
    )?.key;
}
const cellsIn = (picture: Picture, key: string | undefined, columns: readonly string[]) =>
  columns.map((column) => textOf(picture, `${key}-${column}`) ?? "");

/** The two ends of each line: the row of the pilot, and the row of the flight. */
const linesIn = (picture: Picture) =>
  picture.lines
    .filter(({ key }) => /^line-\d/.test(key))
    .map(({ points }) => ({
      pilot: rowAt(picture, "right", points[0] ?? [0, 0]),
      flight: rowAt(picture, "left", points.at(-1) ?? [0, 0]),
    }));

describe("the look-ups", () => {
  test.prop([fc.nat(2)])(
    "connect equal values, and each flight with all of its pilots",
    (round) => {
      const column = COLUMNS[round] ?? "id";
      for (const picture of formsOf(afterRound(round, 0))) {
        const pairs = linesIn(picture).map(({ pilot, flight }) => {
          expect(textOf(picture, `${pilot}-${column}`)).toBe(
            textOf(picture, `${flight}-${column}`),
          );
          return [
            ...cellsIn(picture, pilot, ["name", "base", "id"]),
            ...cellsIn(picture, flight, ["code", "day"]),
          ];
        });
        expect(inOne(pairs)).toEqual(inOne(joinAt(column)));
      }
    },
  );

  it("start with one flight that finds two pilots, after the cut at the base", () => {
    const p = { ...afterRound(1, 0), looked: 8, light: lightOf("two") };
    for (const picture of formsOf(p)) {
      const ends = linesIn(picture);
      expect(new Set(ends.map(({ flight }) => flight)).size).toBe(1);
      const found = ends.map(({ pilot }) => cellsIn(picture, pilot, ["name", "base"]));
      expect(found).toEqual([
        ["Ada", "Oslo"],
        ["Dara", "Oslo"],
      ]);
      expect(cellsIn(picture, ends[0]?.flight, ["base", "code"])).toEqual(["Oslo", "OS2"]);
      // The two pilots, this flight and its lines are bright, and nothing else.
      const bright = picture.surfaces.filter(({ light }) => light > 0.5).map(({ key }) => key);
      const names = bright.map((key) => textOf(picture, `${key}-name`)).filter(Boolean);
      expect(names).toEqual(["Ada", "Dara"]);
      expect(bright.filter((key) => key.startsWith("flight-"))).toEqual([
        "flight-1-0",
        "flight-1-1",
      ]);
    }
  });
});

describe("the join", () => {
  test.prop([fc.nat(2)])("gives one row for each look-up: a pilot beside a flight", (round) => {
    const column = COLUMNS[round] ?? "id";
    for (const picture of formsOf(afterRound(round))) {
      const rows = keysOf(picture, "copy-").map((key) => {
        const box = boxOf(picture, key);
        const flight = rowAt(picture, "left", [box.right, (box.top + box.bottom) / 2]);
        const other = boxOf(picture, flight ?? "");
        expectClose(other.top + 100, box.top + 100);
        expectClose(other.bottom + 100, box.bottom + 100);
        expect(textOf(picture, `${flight}-${column}`)).toBe(textOf(picture, `${key}-${column}`));
        return [
          ...cellsIn(picture, key, ["name", "base", "id"]),
          ...cellsIn(picture, flight, ["code", "day"]),
        ];
      });
      expect(inOne(rows)).toEqual(inOne(joinAt(column)));
      expect(keysOf(picture, "flight-")).toHaveLength(rows.length);
    }
  });

  test.prop([fc.nat(2)])("begins and ends without a jump of a copy", (round) => {
    // Just before the end, the last copy is on its way. At the end, it is a row beside its flight.
    const [before, end] = [1 - 1e-4, 1].map((copied) => formsOf(afterRound(round, copied)));
    before?.forEach((picture, i) => {
      const last = `copy-${joinAt(COLUMNS[round] ?? "id").length - 1}`;
      expect((picture.moving?.surfaces ?? []).map(({ key }) => key)).toContain(last);
      for (const name of ["name", "base", "id"]) {
        const from = labelsOf(picture).find(({ key }) => key === `${last}-${name}`);
        const to = labelsOf(end?.[i] ?? picture).find(({ key }) => key === `${last}-0-${name}`);
        expect(from).toBeDefined();
        expect(from?.at.map((x) => x.toFixed(2))).toEqual(to?.at.map((x) => x.toFixed(2)));
        expect(from?.size.toFixed(2)).toBe(to?.size.toFixed(2));
      }
    });
  });

  test.prop([fc.nat(1), between(0, 1)])(
    "hides a line behind a copy that has arrived",
    (round, copied) => {
      for (const picture of formsOf(afterRound(round, copied))) {
        const boxes = keysOf(picture, "copy-").map((key) => boxOf(picture, key));
        for (const [x, y] of picture.lines.flatMap(({ points }) => points)) {
          const over = boxes.filter(
            ({ left, right, top, bottom }) =>
              x > left + 1e-6 && x < right - 1e-6 && y > top + 1e-6 && y < bottom - 1e-6,
          );
          expect(over).toEqual([]);
        }
      }
    },
  );

  it("has exactly the rows that the table did not have in the light of the false rows", () => {
    for (const picture of formsOf({ ...afterRound(1), light: lightOf("false") })) {
      const bright = picture.surfaces.filter(
        ({ key, light }) => key.startsWith("copy-") && light > 0.5,
      );
      const names = bright.map(({ key }) => {
        const box = boxOf(picture, key);
        const flight = rowAt(picture, "left", [box.right, (box.top + box.bottom) / 2]);
        return [
          ...cellsIn(picture, key, ["name", "base", "id"]),
          ...cellsIn(picture, flight, ["code", "day"]),
        ];
      });
      expect(inOne(names)).toEqual(inOne(joinAt("base").filter((row) => !isTrue(row))));
    }
  });

  test.prop([fc.nat(1), share])(
    "has the number of its rows, in the color of the answer",
    (round, count) => {
      for (const picture of formsOf({ ...afterRound(round), count })) {
        const cream = [...picture.surfaces, ...picture.lines, ...picture.dots, ...labelsOf(picture)]
          .filter((part) => JSON.stringify(part).includes('"answer"'))
          .map(({ key }) => key);
        expect(cream).toEqual(count > 0 ? ["count"] : []);
        if (count > 0) {
          expect(textOf(picture, "count")).toBe(`${joinAt(COLUMNS[round] ?? "id").length}`);
        }
      }
    },
  );
});

describe("from one round to the next one", () => {
  /** What a person sees: each bright or quiet surface with words, by its place. */
  const seen = (picture: Picture) =>
    labelsOf(picture)
      .filter(({ strength }) => strength > 0.02)
      .map((text) => `${wordsOf(text)} ${text.at.map((x) => x.toFixed(6)).join(" ")} ${text.size}`)
      .sort();

  it("the joined rows are the one table again", () => {
    const home = { ...afterRound(0), home: 1, light: lightOf("again") };
    const next = { ...home, round: 1, order: 0 };
    formsOf(home).forEach((picture, i) => {
      const table = formsOf(next)[i] ?? picture;
      expect(seen(picture)).toEqual(seen(table));
      expect(seen(picture)).toEqual(seen(formsOf(START)[i] ?? picture));
      const edges = (of: Picture) => {
        const boxes = of.surfaces.map(({ key }) => boxOf(of, key));
        return [
          Math.min(...boxes.map(({ left }) => left)),
          Math.max(...boxes.map(({ right }) => right)),
        ].map((x) => x.toFixed(6));
      };
      expect(edges(picture)).toEqual(edges(table));
    });
  });

  test.prop([params])("nothing shows while the picture is away", (p) => {
    for (const picture of formsOf({ ...p, away: 1 })) {
      const { surfaces, lines, dots, labels, moving } = picture;
      expect([...surfaces, ...lines, ...dots, ...labels]).toEqual([]);
      expect([
        ...(moving?.surfaces ?? []),
        ...(moving?.lines ?? []),
        ...(moving?.labels ?? []),
      ]).toEqual([]);
    }
  });

  test.prop([fc.nat(1)])(
    "the copies of the column come from the pilots to the flights",
    (round) => {
      const column = COLUMNS[round] ?? "id";
      const at = (split: number) =>
        formsOf({
          ...afterRound(round),
          split: 3 * round + split,
          looked: 7 * round,
          copied: round,
        });
      at(1.7).forEach((picture, i) => {
        const [last, end] = [at(2 - 1e-4)[i] ?? picture, at(2)[i] ?? picture];
        ROWS.forEach((row, j) => {
          const word = row[PLACE[column]];
          const way = [picture, last].map((of) =>
            labelsOf(of).find(({ key }) => key.startsWith(`key-${j}`)),
          );
          expect(way.map((copy) => copy && wordsOf(copy))).toEqual([word, word]);
          // On the way, the word is between its column of the pilots and its flight. At the end, it is the word of the flight.
          const pilot = labelsOf(picture).find(
            (copy) => /^pilot-\d-0-/.test(copy.key) && wordsOf(copy) === word,
          );
          const flight = labelsOf(end).find(({ key }) => key === `flight-${j}-0-${column}`);
          const [from = 0, on = 0, to = 0] = [pilot, way[0], flight].map((copy) => copy?.at[0]);
          expect(from < on && on < to).toBe(true);
          expect(flight && wordsOf(flight)).toBe(word);
          expect(way[1]?.at.map((x) => x.toFixed(2))).toEqual(flight?.at.map((x) => x.toFixed(2)));
          // The pilots keep the word all the time.
          expect(textOf(end, pilot?.key ?? "")).toBe(word);
        });
      });
    },
  );

  it("the column goes to the cut, and all words of the table stay", () => {
    for (const order of [0, 0.3, 0.5, 0.8, 1]) {
      for (const picture of formsOf({
        ...afterRound(0),
        copied: 1,
        looked: 7,
        split: 3,
        round: 1,
        order,
      })) {
        const words = labelsOf(picture).filter(({ strength }) => strength > 0);
        const all = words.map(wordsOf);
        for (const word of ROWS.flat()) {
          const right = ROWS.flat().filter((other) => other === word).length;
          expect(
            all.filter((other) => other === word),
            `${word} at ${order}`,
          ).toHaveLength(right);
        }
      }
    }
  });
});

describe("a cut of the person", () => {
  test.prop([fc.integer({ min: 1, max: 3 })])("has its look-ups and its count", (pick) => {
    const column = CUTS[pick - 1] ?? "id";
    const joined = joinAt(column);
    const { picked } = model({ ...END, pick });
    expect(picked).toEqual({
      column,
      rows: joined.length,
      false: joined.filter((row) => !isTrue(row)).length,
      // Another pilot can have the same name. The rule of the data is only about the id.
      byLuck: column === "name",
    });
    for (const picture of formsOf({ ...END, pick })) {
      expect(textOf(picture, "count")).toBe(`${joined.length}`);
      expect(linesIn(picture)).toHaveLength(joined.length);
      for (const { pilot, flight } of linesIn(picture)) {
        expect(textOf(picture, `${pilot}-${column}`)).toBe(textOf(picture, `${flight}-${column}`));
      }
      // The warning about luck is only for the cut that is good by luck.
      expect(textOf(picture, "luck-0") !== undefined).toBe(column === "name");
    }
  });

  test.prop([fc.nat(3)])(
    "has a click area on each column, and a second click goes back",
    (pick) => {
      for (const picture of formsOf({ ...END, pick })) {
        expect(picture.areas.map(({ set }) => set)).toEqual(
          [1, 2, 3].map((n) => ({ pick: n === pick ? 0 : n })),
        );
        picture.areas.forEach(({ label, corners, pressed }, i) => {
          const column = CUTS[i] ?? "id";
          expect(label).toContain(`"${column}"`);
          expect(pressed).toBe(i === pick - 1);
          // The words of this column are in the area, and no words of another column.
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          const inside = labelsOf(picture).filter(
            ({ key, at }) =>
              key.startsWith("pilot-") &&
              at[0] > Math.min(...xs) &&
              at[0] < Math.max(...xs) &&
              at[1] > Math.min(...ys) &&
              at[1] < Math.max(...ys),
          );
          const names = new Set(inside.map(({ key }) => key.split("-").at(-1)));
          expect([...names]).toEqual([column]);
        });
      }
    },
  );
});

describe("the picture", () => {
  test.prop([params, fc.nat(3)])("stays inside of its edges in both forms", (p, pick) => {
    for (const { drawing, tall } of [model(p), model({ ...END, pick })]) {
      expect(outsideOf(drawing, 800 / 9)).toEqual([]);
      expect(outsideOf(tall, 40)).toEqual([]);
    }
  });

  test.prop([params, fc.nat(3)])("shows the same rows and words in both forms", (p, pick) => {
    for (const all of [p, { ...END, pick }]) {
      const [wide, tall] = formsOf(all).map((picture) => ({
        surfaces: picture.surfaces.map(({ key, light }) => [key, light]),
        labels: picture.labels
          .filter(({ key }) => !/^(note|luck)-/.test(key))
          .map(({ key, parts, strength }) => [key, parts, strength]),
        notes: ["note", "luck"].map((start) =>
          picture.labels
            .filter(({ key }) => key.startsWith(`${start}-`))
            .map(wordsOf)
            .join(" "),
        ),
        areas: picture.areas.map(({ label, pressed, set }) => [label, pressed, set]),
      }));
      expect(tall).toEqual(wide);
    }
  });

  test.prop([params])("has one name for each part", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  test.prop([params])("has dark words on a bright row, and light words on a quiet row", (p) => {
    for (const picture of formsOf(p)) {
      for (const { key, light } of picture.surfaces) {
        for (const { parts } of picture.labels.filter((text) => text.key.startsWith(`${key}-`))) {
          expect(parts.map(({ tone }) => tone)).toEqual([inkOn(light)]);
        }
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
    const p = values as CutParams;
    return { t: i / RATE, caption, p, forms: formsOf(p) };
  });
  const lastWith = (words: string) => {
    const found = moments.filter(({ caption }) => caption.includes(words)).at(-1);
    if (found === undefined) {
      throw new Error(`No caption has the words "${words}".`);
    }
    return found;
  };
  const twice = ROWS.filter((row) => ROWS.some((o) => o[1] === row[1] && o[2] !== row[2]));

  it("say the numbers of the join", () => {
    const [good, bad] = [joinAt("id"), joinAt("base")];
    const all = new Set(moments.map(({ caption }) => caption));
    expect(all).toContain(`One table with ${ROWS.length} rows.`);
    expect(all).toContain(`So the join gives ${good.length} rows.`);
    expect(all).toContain(`So the join gives ${bad.length} rows.`);
    expect(all).toContain(
      `${bad.filter((row) => !isTrue(row)).length} of them were not in the table.`,
    );
    expect(all).toContain(`${twice.length} flights find two pilots each.`);
    expect(all).toContain("It finds two: Ada and Dara.");
    expect(textOf(lastWith("were not in the table").forms[0] as Picture, "count")).toBe("10");
    expect(textOf(lastWith("the same rows as before").forms[0] as Picture, "count")).toBe("7");
  });

  it("never change the light when the second round starts", () => {
    // The light of each word, by its place. The picture before has the long rows, and the picture after has the table.
    const lightOfWords = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ key, strength }) => strength > 0.02 && !key.startsWith("head-"))
        .map(({ at, parts }) => `${at.map((x) => x.toFixed(4)).join(" ")} ${parts[0]?.tone}`)
        .sort();
    const start = moments.findIndex(({ p }) => p.round === 1);
    const [before, next] = [moments[start - 1], moments[start]];
    expect(before?.p.home).toBe(1);
    before?.forms.forEach((picture, i) => {
      expect(lightOfWords(next?.forms[i] ?? picture).length).toBe(lightOfWords(picture).length);
      const quiet = (of: Picture) => of.surfaces.filter(({ light }) => light < 0.99);
      expect([...quiet(picture), ...quiet(next?.forms[i] ?? picture)]).toEqual([]);
    });
  });

  it("never let a word jump", () => {
    // The way of a word between two moments, in hundredths of the picture height.
    const far = 4;
    const jumps = moments.slice(1).flatMap(({ t, forms }, i) => {
      const before = moments[i]?.forms ?? [];
      return forms.flatMap((picture, form) => {
        const old = new Map(
          labelsOf(before[form] ?? picture)
            .filter(({ strength }) => strength > 0.2)
            .map((text) => [text.key, text.at]),
        );
        return (
          labelsOf(picture)
            // A copy goes fast over the whole picture. Another test looks at its end.
            .filter(({ key, strength }) => strength > 0.2 && !key.startsWith("copy-"))
            .filter(({ key, at }) => {
              const from = old.get(key);
              return from !== undefined && Math.hypot(at[0] - from[0], at[1] - from[1]) > far;
            })
            .map(({ key }) => `${key} at ${t}`)
        );
      });
    });
    expect(jumps).toEqual([]);
  });

  it("never have more than two copies on their way", () => {
    // Only a few copies are on their way at the same time, so that a person can follow them.
    // On a phone, they lie on the other rows, so there is only one of them.
    const most = [0, 1].map((form) =>
      Math.max(
        ...moments.map(
          ({ forms }) =>
            (forms[form]?.moving?.surfaces ?? []).filter(({ key }) => /^copy-\d+$/.test(key))
              .length,
        ),
      ),
    );
    expect(most).toEqual([2, 1]);
  });
});
