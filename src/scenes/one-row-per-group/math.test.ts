import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, inkOn, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import { boxOf, doubleKeys, flashesIn, labelsOf, outsideOf, textOf } from "../../test/picture";
import { ANSWERS, FLIES, type GroupParams, GUESSES, KEYS, lightOf, model, type Tone } from "./math";
import { scene } from "./scene";

/** The data of the scene, written one more time. */
const ROWS = [
  "10 OS1 Mon 3",
  "20 LM7 Mon 4",
  "50 KV3 Tue 6",
  "10 OS2 Fri 5",
  "40 OS1 Fri 3",
  "50 KV4 Fri 3",
];
const COLUMNS = ["id", "code", "day", "hours"] as const;
const cellOf = (row: string, column: number): string => row.split(" ")[column] ?? "";

/** The result of the query in a second way: one time through the rows, and a line for each new value. */
function resultOf(
  rows: readonly string[],
  column: number,
): ReadonlyMap<string, readonly [number, number]> {
  const lines = new Map<string, readonly [number, number]>();
  for (const row of rows) {
    const [sum, count] = lines.get(cellOf(row, column)) ?? [0, 0];
    lines.set(cellOf(row, column), [sum + Number(cellOf(row, 3)), count + 1]);
  }
  return lines;
}

const START: GroupParams = {
  guess: 0,
  which: 0,
  together: 0,
  melt: 0,
  low: 0,
  refused: 0,
  made: 0,
  result: 0,
  total: 0,
  alone: 0,
  open: 0,
  light: lightOf("all"),
  by: 0,
  pick: 0,
};
const LOW: GroupParams = { ...START, together: 1, melt: 1, low: 1, total: 1 };
const RESULT: GroupParams = { ...LOW, refused: 2, made: 3, result: 1 };
const OPEN: GroupParams = { ...RESULT, low: 0, refused: 0, result: 0, open: 1 };

const by = fc.nat(KEYS.length - 1);
const pick = fc.nat(ROWS.length);
/** Each moment of the scene, with each choice of the person. */
const moment: fc.Arbitrary<GroupParams> = fc
  .record({ t: between(0, scene.duration), by, pick })
  .map(({ t, ...choice }) => scene.frame(t, choice).params as GroupParams);

type Picture = Drawing<Tone>;
const formsOf = (p: GroupParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const has = (picture: Picture, key: string): boolean =>
  picture.surfaces.some((surface) => surface.key === key);

/** The words of a row in the picture. The cells of the key show their word only one time for each group. */
const shownRow = (picture: Picture, i: number, key: number): readonly (string | undefined)[] =>
  COLUMNS.filter((_, c) => c !== key).map((name) => textOf(picture, `${name}-${i}-${name}`));

/** The results that the picture shows: for each group, the word of its key and its functions. */
const shownResult = (picture: Picture, key: number): readonly (readonly (string | undefined)[])[] =>
  [...ROWS.keys()].flatMap((g) => {
    const sum = textOf(picture, `sum-${g}-sum`);
    if (sum === undefined) {
      return [];
    }
    const cell = boxOf(picture, `sum-${g}`);
    const name = COLUMNS[key] ?? "id";
    const words = labelsOf(picture).filter(
      (text) => new RegExp(`^${name}-\\d-${name}$`).test(text.key) && text.strength > 0.5,
    );
    const own = words.filter(({ at: [, y] }) => y > cell.top && y < cell.bottom);
    expect(own).toHaveLength(1);
    return [[own.map(wordsOf)[0], sum, textOf(picture, `count-${g}-count`)]];
  });

describe("the groups", () => {
  test.prop([by, pick])("give one row for each value, with the sum and the count", (key, away) => {
    const rows = ROWS.filter((_, i) => i !== away - 1);
    const expected = [...resultOf(rows, key)].map(([value, made]) => [value, ...made.map(String)]);
    for (const picture of formsOf({ ...OPEN, by: key, pick: away })) {
      // The order of the groups has no meaning.
      expect([...shownResult(picture, key)].sort()).toEqual(expected.sort());
      expect(textOf(picture, "count-rows")).toBe(`${expected.length}`);
      ROWS.forEach((row, i) => {
        expect(shownRow(picture, i, key)).toEqual(row.split(" ").filter((_, c) => c !== key));
      });
    }
  });

  test.prop([by, pick])(
    "have their rows beside each other, and beside their functions",
    (key, away) => {
      for (const picture of formsOf({ ...OPEN, by: key, pick: away })) {
        const boxes = ROWS.map((row, i) => {
          const name = key === 0 ? "code" : "id";
          const cell = `${name}-${i}`;
          return {
            value: cellOf(row, key),
            ...boxOf(picture, i === away - 1 ? `${cell}-empty` : cell),
          };
        });
        const spans = [...new Set(boxes.map(({ value }) => value))].map((value) => {
          const own = boxes.filter((box) => box.value === value);
          return [
            Math.min(...own.map(({ top }) => top)),
            Math.max(...own.map(({ bottom }) => bottom)),
          ];
        });
        // No other group is between two rows of a group.
        const sorted = [...spans].sort(([a = 0], [b = 0]) => a - b);
        sorted.slice(1).forEach(([top = 0], n) => {
          expect(top).toBeGreaterThan(sorted[n]?.[1] ?? 0);
        });
        const made = picture.surfaces.filter(({ key: name }) => name.startsWith("sum-"));
        for (const { key: name } of made) {
          const { top, bottom } = boxOf(picture, name);
          expect(
            spans.some(([a = 0, b = 0]) => Math.abs(a - top) < 1e-6 && Math.abs(b - bottom) < 1e-6),
          ).toBe(true);
        }
      }
    },
  );

  it("are all as high as one row, when each of them must be one row", () => {
    for (const picture of formsOf(LOW)) {
      const heights = ROWS.map((row) => {
        const own = ROWS.flatMap((other, i) => (cellOf(other, 0) === cellOf(row, 0) ? [i] : []));
        const boxes = own.map((i) => boxOf(picture, `code-${i}`));
        // Two codes share the room of one code.
        expect(new Set(own.map((i) => textOf(picture, `code-${i}-code`))).size).toBe(own.length);
        return (
          Math.max(...boxes.map(({ bottom }) => bottom)) - Math.min(...boxes.map(({ top }) => top))
        );
      });
      for (const height of heights) {
        expectClose(height, heights[0] ?? 0);
      }
    }
  });

  it("have only the id and the functions in the result", () => {
    for (const picture of formsOf(RESULT)) {
      expect(textOf(picture, "count-rows-word")).toBe("rows");
      expect(picture.surfaces.filter(({ key }) => /^(code|day|hours)-/.test(key))).toEqual([]);
      expect(shownResult(picture, 0)).toHaveLength(resultOf(ROWS, 0).size);
    }
  });
});

describe("a group with one row", () => {
  it("is gone with its row, and no row says 0", () => {
    const away = { ...OPEN, open: 0, alone: 1 };
    for (const picture of formsOf(away)) {
      const rows = ROWS.filter((row) => cellOf(row, 0) !== "20");
      expect(shownResult(picture, 0)).toHaveLength(resultOf(rows, 0).size);
      expect(textOf(picture, "count-rows")).toBe(`${resultOf(rows, 0).size}`);
      expect(labelsOf(picture).map(wordsOf)).not.toContain("0");
    }
  });
});

describe("a click", () => {
  test.prop([by, pick])("groups by a column, or takes a row away", (key, away) => {
    for (const picture of formsOf({ ...OPEN, by: key, pick: away })) {
      const [columns, rows] = [
        picture.areas.filter(({ set }) => "by" in set),
        picture.areas.filter(({ set }) => "pick" in set),
      ];
      expect(columns.map(({ label, pressed, set }) => [label, pressed, set.by]).sort()).toEqual(
        KEYS.map((name, k) => [`Group by ${name}`, k === key, k === key ? 0 : k])
          // The first column is there from the start, so a click on it would change nothing.
          .slice(key === 0 ? 1 : 0)
          .sort(),
      );
      expect(rows.map(({ label, pressed, set }) => [label, pressed, set.pick])).toEqual(
        ROWS.map((row, i) => [
          `Take away the row ${row}`,
          i === away - 1,
          i === away - 1 ? 0 : i + 1,
        ]),
      );
      rows.forEach(({ corners }, i) => {
        const cell = boxOf(picture, i === away - 1 ? `hours-${i}-empty` : `hours-${i}`);
        expectClose(Math.max(...corners.map(([x]) => x)) + 100, cell.right + 100);
        expectClose(Math.min(...corners.map(([, y]) => y)) + 100, cell.top + 100);
      });
    }
  });

  it("has a place only in the last step", () => {
    for (const p of [START, LOW, RESULT, { ...OPEN, open: 0.9 }]) {
      const pictures = formsOf({ ...p, by: 2, pick: 2 });
      // A choice of the last step changes nothing in the other steps.
      expect(pictures).toEqual(formsOf(p));
      expect(pictures.flatMap(({ areas }) => areas)).toEqual([]);
    }
  });
});

/** The cells that lie on each other. The parts of one key do this when they melt. */
function crossingsIn(picture: Picture, p: GroupParams): readonly string[] {
  const name = KEYS[p.open >= 1 ? p.by : 0];
  const cells = picture.surfaces
    .filter(({ key }) => !key.endsWith("-empty"))
    .map(({ key }) => ({ key, ...boxOf(picture, key) }));
  const melts = (a: string, b: string) =>
    [a, b].every((key) => key.startsWith(`${name}-`)) && p.melt > 0;
  const small = 1e-6;
  return cells.flatMap((a, n) =>
    cells
      .slice(n + 1)
      .filter((b) => !melts(a.key, b.key))
      .filter(
        (b) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > small &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > small,
      )
      .map((b) => `${a.key} on ${b.key}`),
  );
}

describe("the picture", () => {
  test.prop([moment])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  test.prop([moment])("never lets one cell lie on another one", (p) => {
    expect(formsOf(p).flatMap((picture) => crossingsIn(picture, p))).toEqual([]);
  });

  test.prop([moment])("shows the same story in both forms", (p) => {
    const [wide, tall] = formsOf(p).map((picture) => ({
      surfaces: picture.surfaces.map(({ key, light, strength }) => [key, light, strength]),
      labels: picture.labels.map(({ key, parts, strength }) => [key, parts, strength]),
      areas: picture.areas.map(({ label, pressed, set }) => [label, pressed, set]),
    }));
    expect(tall).toEqual(wide);
  });

  test.prop([moment])("has one name for each part", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
    }
  });

  test.prop([moment])("has dark words on a bright cell, and light words on a quiet cell", (p) => {
    for (const picture of formsOf(p)) {
      for (const { key, light } of picture.surfaces.filter((s) => !s.key.endsWith("-empty"))) {
        if (has(picture, `${key}-empty`)) {
          continue;
        }
        for (const { parts } of picture.labels.filter((text) => text.key.startsWith(`${key}-`))) {
          expect(parts.map(({ tone }) => tone)).toEqual([inkOn(light)]);
        }
      }
    }
  });

  test.prop([moment])("has a name above each column that is there, and above no other", (p) => {
    const kinds = [...COLUMNS, "sum", "count"] as const;
    const words = { id: "id", code: "code", day: "day", hours: "hours", sum: "sum of hours" };
    for (const picture of formsOf(p)) {
      const strong = [...picture.surfaces, ...labelsOf(picture)].filter((x) => x.strength > 0.5);
      const cells = kinds.filter((kind) =>
        strong.some(({ key }) => new RegExp(`^${kind}-\\d+(-empty)?$`).test(key)),
      );
      const heads = kinds.filter((kind) => {
        const own = { count: "count", ...words }[kind];
        return labelsOf(picture).some(
          (text) => /^(head|tab)-/.test(text.key) && wordsOf(text) === own && text.strength > 0.5,
        );
      });
      // While the names become places for a click, their old and their new form are both weak.
      if (p.open === 0 || p.open === 1) {
        expect(heads).toEqual(cells);
      }
    }
  });

  test.prop([by, pick])(
    "lights only the result, and the name of its key, at the end",
    (key, away) => {
      const end = { ...OPEN, light: lightOf("end"), by: key, pick: away };
      const name = COLUMNS[key] ?? "id";
      for (const picture of formsOf(end)) {
        const bright = picture.surfaces.filter((s) => s.light > 0.5 && !s.key.endsWith("-empty"));
        const kinds = new Set(bright.map((s) => s.key.replace(/-\d+$/, "")));
        expect([...kinds].sort()).toEqual([name, `tab-${name}`, "sum", "count"].sort());
        // The quiet cells are the other columns.
        const quiet = picture.surfaces.filter((s) => s.light < 0.5 && !s.key.endsWith("-empty"));
        expect(quiet.filter((s) => new RegExp(`^(${name}|sum|count)-`).test(s.key))).toEqual([]);
      }
    },
  );

  test.prop([moment])("has cream only for the number of the groups", (p) => {
    for (const picture of formsOf(p)) {
      const cream = [...picture.surfaces, ...labelsOf(picture)]
        .filter((part) => JSON.stringify(part).includes('"answer"'))
        .map(({ key }) => key);
      expect(cream).toEqual(p.total > 0 ? ["count-rows"] : []);
    }
  });

  test.prop([moment, moment])("depends only on the parameters", (p, other) => {
    const before = JSON.stringify(model(p));
    model(other);
    expect(JSON.stringify(model({ ...p }))).toBe(before);
  });
});

describe("the steps", () => {
  // The scene for a person who changes nothing, twenty times in each second.
  const RATE = 20;
  const moments = Array.from({ length: Math.floor(scene.duration * RATE) }, (_, i) => {
    const { params, caption } = scene.frame(i / RATE, {});
    const p = params as GroupParams;
    return { t: i / RATE, caption, p, forms: formsOf(p) };
  });
  const captions = new Set(moments.map(({ caption }) => caption));

  it("say the numbers of the table and of the result", () => {
    const result = resultOf(ROWS, 0);
    const [sum, count] = result.get("10") ?? [];
    const own = ROWS.filter((row) => cellOf(row, 0) === "10");
    expect(captions).toContain(`${result.size} groups give ${result.size} rows.`);
    expect(captions).toContain(
      `The hours, too: id 10 has ${own.map((row) => cellOf(row, 3)).join(" and ")}.`,
    );
    expect(captions).toContain(`But id 10 has ${own.length} codes.`);
    expect(captions).toContain(
      `Add the hours: ${own.map((row) => cellOf(row, 3)).join(" + ")} = ${sum}.`,
    );
    expect(captions).toContain(`Count the flights: ${count}.`);
    expect(captions).toContain(`${ROWS.length} flights became ${result.size} rows.`);
    // The id of the example with one row is the id of one row only.
    expect(captions).toContain("Only the id or a function fits here.");
    expect(captions).toContain("Group by code or day: click on it.");
    expect(captions).toContain("Now id 20 loses its only flight.");
    expect(result.get("20")?.[1]).toBe(1);
    expect(FLIES.map((row) => Object.values(row).join(" "))).toEqual(ROWS);
  });

  it("say the groups of each choice in the last step, and no two choices have the same words", () => {
    const seen = new Set<string>();
    for (const key of KEYS.keys()) {
      for (const away of [0, ...ROWS.keys()].map((_, n) => n)) {
        const { params, caption } = scene.frame(scene.duration - 0.1, { by: key, pick: away });
        const { size } = resultOf(
          ROWS.filter((_, i) => i !== away - 1),
          key,
        );
        const [id, code] = (ROWS[away - 1] ?? "").split(" ");
        const without = away === 0 ? "" : `, without ${id} ${code}`;
        expect(caption).toBe(
          key === 0 && away === 0
            ? "Or click on a row to take it away."
            : `By ${COLUMNS[key]}${without}: ${size} groups.`,
        );
        for (const picture of formsOf(params as GroupParams)) {
          expect(textOf(picture, "count-rows")).toBe(`${size}`);
          expect(textOf(picture, "count-rows-word")).toBe("groups");
        }
        seen.add(caption);
      }
    }
    expect(seen.size).toBe(KEYS.length * (ROWS.length + 1));
  });

  it("show in the picture what the words say", () => {
    const at = (words: string) => moments.filter(({ caption }) => caption.includes(words));
    const last = (words: string) => at(words).at(-1)?.forms ?? [];
    // Each group gets as high as one row.
    for (const picture of last("must fit in one row")) {
      const highs = ["0", "3"].map((i) => boxOf(picture, `code-${i}`));
      const one = boxOf(picture, "code-1");
      const both =
        Math.max(...highs.map(({ bottom }) => bottom)) - Math.min(...highs.map(({ top }) => top));
      expectClose(both, one.bottom - one.top);
    }
    // The sum shows its parts, and then its value.
    for (const form of [0, 1]) {
      const words = at("Add the hours").map(({ forms }) =>
        textOf(forms[form] as Picture, "sum-0-sum"),
      );
      expect([...new Set(words)]).toEqual([undefined, "3 + 5", "8"]);
    }
    // When each place has one value, no place with two values is there.
    for (const picture of last("each place has")) {
      expect(picture.surfaces.filter(({ key }) => /^(code|day|hours)-/.test(key))).toEqual([]);
    }
  });

  it("answer each guess", () => {
    const right = `${resultOf(ROWS, 0).size}`;
    const after = (scene.steps[0]?.end ?? 0) - 0.5;
    expect(scene.frame(after, {}).caption).toBe("Let us see.");
    GUESSES.forEach((rows, n) => {
      const reply = scene.frame(after, { guess: n + 1 }).caption;
      expect(reply.startsWith(rows === right ? "Yes" : "It is not")).toBe(true);
      expect(reply).toContain(` ${rows}.`);
    });
  });

  it("answer which code can stand in the row", () => {
    const codes = ROWS.filter((row) => cellOf(row, 0) === "10").map((row) => cellOf(row, 1));
    expect(ANSWERS).toEqual([...codes, "none"]);
    const replies = [{}, ...ANSWERS.map((_, n) => ({ which: n + 1 }))].map((answer) => {
      const texts = moments.map(({ t }) => scene.frame(t, answer).caption);
      return [...new Set(texts)].filter((text) => text.includes("which one"));
    });
    expect(replies).toEqual([
      ["None: no rule says which one."],
      ...codes.map((code) => [`Why ${code}? No rule says which one.`]),
      ["Yes, none: no rule says which one."],
    ]);
  });

  it("light what the words name", () => {
    const every = (name: string) => ROWS.map((_, i) => `${name}-${i}`);
    const groups = [...resultOf(ROWS, 0).keys()].map((_, g) => g);
    const made = groups.flatMap((g) => [`sum-${g}`, `count-${g}`]);
    const all = COLUMNS.flatMap(every);
    // For the last moment of each caption: the bright cells.
    const cases: readonly [words: string, cells: readonly string[]][] = [
      ["groups give", all],
      ["But id 10 has 2 codes.", ["code-0", "code-3"]],
      ["Which code", ["code-0", "code-3"]],
      ["It can get more", ["code-1"]],
      ["does not take a code", []],
      ["The day has", []],
      ["The hours, too", ["hours-0", "hours-3"]],
      ["Add the hours", ["hours-0", "hours-3", "sum-0"]],
      ["Count the flights", ["hours-0", "hours-3", "count-0"]],
      ["each place has", [...every("id"), ...made]],
      ["Only the id", [...every("id"), ...made]],
      ["flights became", [...every("id"), ...made]],
      ["Go back", ["id-1", "code-1", "day-1", "hours-1", "sum-1", "count-1"]],
      ["Without a row", []],
      ["all flights are back", [...all, ...made]],
    ];
    for (const [words, cells] of cases) {
      const found = moments.findLast(({ caption }) => caption.includes(words));
      expect(found, words).toBeDefined();
      for (const picture of found?.forms ?? []) {
        const bright = picture.surfaces.filter(
          ({ key, light, strength }) => light > 0.5 && strength > 0.5 && !key.endsWith("-empty"),
        );
        expect([words, bright.map(({ key }) => key).sort()]).toEqual([words, [...cells].sort()]);
      }
    }
    // A column is bright as long as the words refuse it.
    for (const [words, name] of [
      ["does not take a code", "code"],
      ["The day has", "day"],
    ] as const) {
      const bright = moments
        .filter(({ caption }) => caption.includes(words))
        .map(({ forms }) =>
          (forms[0]?.surfaces ?? []).filter((s) => s.light > 0.5).map(({ key }) => key),
        );
      expect(bright).toContainEqual(every(name));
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

  it("never let one cell cross another one", () => {
    const crossed = moments.flatMap(({ t, p, forms }) =>
      forms.flatMap((picture) => crossingsIn(picture, p).map((names) => `${names} at ${t}`)),
    );
    expect(crossed).toEqual([]);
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
