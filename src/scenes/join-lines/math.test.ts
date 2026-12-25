import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose, expectCloseVector } from "../../test/approx";
import { anyNumber, between, real } from "../../test/arbitraries";
import {
  type Area,
  type Label,
  type Line,
  type Model,
  model,
  ORDER_MAX,
  type Params,
} from "./math";
import { type Place, path, strip } from "./math/path";

// ---- The tables, written here a second time ---------------------------------

const PILOTS = [
  [10, "Ada", "Oslo", 5200],
  [20, "Bo", "Lima", 3100],
  [30, "Chen", "Lima", 2800],
  [40, "Dara", "Oslo", 4400],
  [50, "Eli", "Kyiv", 6100],
] as const;
const FAY = [60, "Fay", "Kyiv", 1900] as const;
const FLIES = [
  [10, "OS1", "Mon"],
  [10, "OS2", "Fri"],
  [20, "LM7", "Mon"],
  [40, "OS1", "Fri"],
  [50, "KV3", "Tue"],
  [50, "KV4", "Fri"],
] as const;
const FOR_CHEN = [30, "LM9", "Tue"] as const;

/** The two tables and their join, with loops in place of the relational algebra. */
function expected(p: Params) {
  const pilots = [...PILOTS, ...(p.extraPilot >= 0.5 ? [FAY] : [])];
  const flies = [
    ...FLIES.filter(([, code]) => !(p.removeFlight >= 0.5 && code === "LM7")),
    ...(p.extraFlight >= 0.5 ? [FOR_CHEN] : []),
  ];
  const passes = (pilot: (typeof pilots)[number], flight: (typeof flies)[number]): boolean =>
    p.oslo >= 0.5 ? pilot[2] === "Oslo" : flight[0] === pilot[0];
  // The columns of the picture: the id is the last one of pilot, beside the id of flies.
  const rows = pilots.flatMap((pilot) =>
    flies
      .filter((flight) => passes(pilot, flight))
      .map((flight) => [pilot[1], pilot[2], pilot[3], pilot[0], ...flight].join()),
  );
  const linesOf = (pilot: (typeof pilots)[number]): number =>
    flies.filter((flight) => passes(pilot, flight)).length;
  const names = (test: (lines: number) => boolean): string[] =>
    pilots.filter((pilot) => test(linesOf(pilot))).map(([, name]) => name);
  return {
    pilots,
    flies,
    rows,
    missing: names((lines) => lines === 0),
    repeated: names((lines) => lines > 1),
  };
}

// ---- Parameters -------------------------------------------------------------

const START: Params = {
  ids: 0,
  operator: 0,
  draw: 0,
  spot: 0,
  search: 0,
  room: 0,
  fold: 0,
  repeat: 0,
  grid: 0,
  every: 0,
  oslo: 0,
  order: 0,
  extraPilot: 0,
  extraFlight: 0,
  removeFlight: 0,
  pickP: -1,
  pickF: -1,
  guess: -1,
};

const part = fc.oneof(fc.constantFrom(0, 1), between(0, 1));
const flag = fc.constantFrom(0, 1);
const data = {
  order: fc.integer({ min: 0, max: ORDER_MAX }),
  extraPilot: flag,
  extraFlight: flag,
  removeFlight: flag,
};
const picks = { pickP: fc.integer({ min: -1, max: 5 }), pickF: fc.integer({ min: -1, max: 6 }) };
const nothing = { pickP: fc.constant(-1), pickF: fc.constant(-1) };

const sane: fc.Arbitrary<Params> = fc
  .record({
    ids: part,
    operator: part,
    draw: part,
    spot: part,
    search: part,
    room: part,
    fold: part,
    repeat: part,
    grid: part,
    every: part,
    // The scene offers this condition only without the result table, which has no room for its rows.
    oslo: fc.constant(0),
    guess: fc.integer({ min: -1, max: 30 }),
    ...data,
    ...picks,
  })
  // In the scene, the result and the grid are never there at the same time.
  .map((p) => ({ ...p, grid: p.fold > 0 ? 0 : p.grid }));
const wild: fc.Arbitrary<Params> = fc.record(
  Object.fromEntries(Object.keys(START).map((key) => [key, anyNumber()])) as {
    [K in keyof Params]: fc.Arbitrary<number>;
  },
);

/** The lines are drawn, and the scene is at rest: two tables, the result below them, or the grid. */
const REST = [
  { room: 0, fold: 0, grid: 0 },
  { room: 1, fold: 1, grid: 0 },
  { room: 0, fold: 0, grid: 1 },
] as const;
const atRest = (kinds: readonly Partial<Params>[], more: object = {}): fc.Arbitrary<Params> =>
  fc
    .tuple(fc.constantFrom(...kinds), fc.record({ ...data, ...nothing, ...more }))
    .map(([kind, rest]) => ({ ...START, operator: 1, draw: 1, ...kind, ...rest }));
const TABLES = atRest([REST[0]]);
const RESULT = atRest([REST[1]]);
const GRID = atRest([REST[2]], { oslo: flag });
/** The two moments that show the lines or the cells of any condition. */
const PAIRS = atRest([REST[0], REST[2]], { oslo: flag, ...picks });

// ---- Reading the picture ----------------------------------------------------

const kind = (m: Model, prefix: string): Line[] =>
  m.lines.filter((line) => line.key.startsWith(prefix));
const passing = (m: Model) => kind(m, "pass-");
const first = (line: Line): Place => line.points[0] ?? [Number.NaN, Number.NaN];
const last = (line: Line): Place => line.points.at(-1) ?? [Number.NaN, Number.NaN];
const middle = (line: Line): Place =>
  line.points[(line.points.length - 1) / 2] ?? [Number.NaN, Number.NaN];

const same = ([a, b]: Place, [c, d]: Place): boolean => Math.hypot(a - c, b - d) < 1e-6;

/** The text of a value of a row, by the slot that is in the keys of its dot and its labels. */
function textOf(m: Model, side: "pilot" | "flies", slot: string, name: string): string | undefined {
  return m.labels.find((label) => label.key === `${side}-${slot}-${name}`)?.text;
}

/** The text of a label, or undefined if it is not there. */
function written(m: Model, key: string): string | undefined {
  return m.labels.find((label) => label.key === key)?.text;
}

function dotAt(m: Model, side: "pilot" | "flies", at: Place): string {
  const dots = m.dots.filter((dot) => dot.key.startsWith(side) && same(dot.at, at));
  expect(dots).toHaveLength(1);
  return dots[0]?.key.slice(side.length + 1) ?? "";
}

/** The name of a pilot, beside its dot or below it. */
function nameAt(m: Model, slot: string): string | undefined {
  return textOf(m, "pilot", slot, "name") ?? textOf(m, "pilot", slot, "name-below");
}

/** The rows of the result, read from the text of the picture: from the top down, each from left to right. */
function resultRows(m: Model): string[] {
  const rows = new Map<number, Label[]>();
  for (const label of m.labels) {
    if (/^result-\d/.test(label.key)) {
      const height = Math.round(label.at[1] * 1e6);
      rows.set(height, [...(rows.get(height) ?? []), label]);
    }
  }
  return [...rows.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, row]) =>
      row
        .sort((a, b) => a.at[0] - b.at[0])
        .map((label) => label.text)
        .join(),
    );
}

// ---- The line between two places --------------------------------------------

const place: fc.Arbitrary<Place> = fc.tuple(real(80), real(45));

describe("a path", () => {
  test.prop([place, place, part])("starts and ends at its two places", (a, b, bend) => {
    const points = path(a, b, bend);
    expectCloseVector(points[0] ?? [], a);
    expectCloseVector(points.at(-1) ?? [], b);
  });

  test.prop([place, place])("with full bend, it goes up or down, then along the row", (a, b) => {
    const points = path(a, b, 1);
    const half = (points.length - 1) / 2;
    expectCloseVector(points[half] ?? [], [a[0], b[1]]);
    for (const [i, [x, y]] of points.entries()) {
      expectClose(i <= half ? x : y, i <= half ? a[0] : b[1]);
    }
  });

  test.prop([place, place, part])("stays in the rectangle of its two places", (a, b, bend) => {
    for (const [x, y] of path(a, b, bend)) {
      expect(x).toBeGreaterThanOrEqual(Math.min(a[0], b[0]) - 1e-9);
      expect(x).toBeLessThanOrEqual(Math.max(a[0], b[0]) + 1e-9);
      expect(y).toBeGreaterThanOrEqual(Math.min(a[1], b[1]) - 1e-9);
      expect(y).toBeLessThanOrEqual(Math.max(a[1], b[1]) + 1e-9);
    }
  });
});

// ---- One line for each match ------------------------------------------------

describe("the lines", () => {
  test.prop([fc.oneof(atRest(REST, picks), PAIRS)])(
    "are as many as the tuples of the join",
    (p) => {
      const m = model(p);
      const { rows, pilots, flies } = expected(p);
      expect(passing(m)).toHaveLength(rows.length);
      expect(m.counts).toEqual({
        pilots: pilots.length,
        flights: flies.length,
        pairs: pilots.length * flies.length,
        lines: rows.length,
        failing: pilots.length * flies.length - rows.length,
        rows: rows.length,
        attributes: 7,
      });
    },
  );

  test.prop([atRest([REST[0], REST[2]])])("go between two rows with the same id", (p) => {
    const m = model(p);
    const pairs = passing(m).map((line) => {
      const pilot = dotAt(m, "pilot", first(line));
      const flight = dotAt(m, "flies", last(line));
      expect(textOf(m, "pilot", pilot, "id")).toBe(textOf(m, "flies", flight, "id"));
      return `${pilot},${flight}`;
    });
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  test.prop([sane])("of a pair that fails are there only during the test or on demand", (p) => {
    const m = model({ ...p, draw: 1, every: 0, search: 1 });
    expect(kind(m, "fail-")).toEqual([]);
    const all = model({ ...p, draw: 1, every: 1 });
    expect(kind(all, "fail-")).toHaveLength(all.counts.failing);
  });

  test.prop([TABLES, between(0, 1), between(0, 1)])("only become more", (p, a, b) => {
    const shown = (draw: number): number =>
      passing(model({ ...p, draw })).filter((line) => line.tone === "test").length;
    expect(shown(Math.min(a, b))).toBeLessThanOrEqual(shown(Math.max(a, b)));
    expect(shown(0)).toBe(0);
  });
});

describe("a pilot without a line", () => {
  test.prop([fc.oneof(atRest(REST, picks), PAIRS)])(
    "has an empty dot, and its name is in the list",
    (p) => {
      const m = model(p);
      const hollow = m.dots.filter((dot) => dot.hollow);
      expect(hollow.map((dot) => nameAt(m, dot.key.slice(6))).sort()).toEqual(
        [...m.missing].sort(),
      );
      expect(m.missing).toEqual(expected(p).missing);
    },
  );

  test.prop([TABLES])("is the only thing that the mark leaves strong", (p) => {
    const m = model({ ...p, spot: 1 });
    const notes = m.labels.filter((label) => label.key.startsWith("missing-"));
    expect(notes).toHaveLength(m.missing.length);
    for (const label of m.labels) {
      if (/^pilot-\d+-name$/.test(label.key) && m.missing.length > 0) {
        expect(label.strength === 1).toBe(m.missing.includes(label.text));
      }
    }
  });

  test.prop([TABLES])("tries all rows of flies again, and only the ids stay strong", (p) => {
    const m = model({ ...p, spot: 1, search: 0.4 });
    const lines = kind(m, "fail-");
    expect(lines).toHaveLength(m.missing.length * m.counts.flights);
    expect(new Set(lines.map((line) => nameAt(m, dotAt(m, "pilot", first(line)))))).toEqual(
      new Set(m.missing),
    );
    if (m.missing.length > 0) {
      for (const label of m.labels.filter(({ key }) => /^flies-\d/.test(key))) {
        expect(label.strength === 1).toBe(label.key.endsWith("-id"));
      }
      expect(Math.max(...passing(m).map((line) => line.strength))).toBeLessThan(0.5);
    }
    if (m.missing.length === 1) {
      const id = expected(p).pilots.find(([, name]) => name === m.missing[0])?.[0];
      expect(written(m, "condition-left")).toBe(String(id));
    }
  });

  it("is everyone who is not in Oslo, for the other condition", () => {
    const m = model({ ...START, oslo: 1 });
    expect(m.missing).toEqual(["Bo", "Chen", "Eli"]);
    expect(m.counts.lines).toBe(12);
  });

  it("is Chen in the example", () => {
    expect(model(START).missing).toEqual(["Chen"]);
    expect(model(START).repeated).toEqual(["Ada", "Eli"]);
  });
});

describe("a pilot with more than one line", () => {
  test.prop([PAIRS])("is in the list", (p) => {
    expect(model(p).repeated).toEqual(expected(p).repeated);
  });

  test.prop([RESULT])("is the only thing that its mark leaves strong", (p) => {
    const m = model({ ...p, repeat: 1 });
    const strong = resultRows({ ...m, labels: m.labels.filter((label) => label.strength === 1) });
    const { rows, repeated } = expected(p);
    expect([...strong].sort()).toEqual(
      rows.filter((row) => repeated.includes(row.split(",")[0] ?? "")).sort(),
    );
  });
});

describe("the words in the picture", () => {
  test.prop([TABLES, between(0, 1), flag])("count the lines that are drawn", (p, draw, every) => {
    const m = model({ ...p, draw, every });
    // A line counts from the moment when it has its color. A colored line that is not counted would look like an error.
    const drawn = passing(m).filter((line) => line.tone === "test").length;
    const text = written(m, "count-lines");
    if (draw > 0) {
      const one = every === 1 ? m.counts.pairs : drawn;
      const things = `${one} line${one === 1 ? "" : "s"}`;
      expect(text).toBe(every === 1 ? `${m.counts.lines} of ${things}` : things);
    } else {
      expect(text).toBeUndefined();
    }
  });

  test.prop([PAIRS])("count what belongs to the row that is pointed at", (p) => {
    const m = model(p);
    const [area] = m.areas.filter(({ pressed }) => pressed);
    const { rows, pilots, flies } = expected(p);
    const own = rows.filter((row) => area === undefined || rowIsIn(row, area)).length;
    if (p.grid === 1) {
      // A pilot is a column with one cell for each row of flies. A row of flies is a row of the grid.
      const place = { Pilot: flies.length, Flight: pilots.length, Cell: 1 }[
        area?.label.split(":")[0] ?? ""
      ];
      const all = place ?? m.counts.pairs;
      expect(written(m, "count-cells")).toBe(`${own} of ${all} cell${all === 1 ? "" : "s"}`);
      expect(written(m, "count-cells-pass")).toBe(
        own === 1 ? "passes the condition" : "pass the condition",
      );
    } else {
      expect(written(m, "count-lines")).toBe(
        area === undefined ? `${own} lines` : `${own} of ${rows.length} lines`,
      );
    }
  });

  const PICKED = atRest([REST[1]], picks);
  test.prop([PICKED, between(0.001, 1)])("count the rows that have arrived", (p, fold) => {
    const m = model({ ...p, fold });
    const [area] = m.areas.filter(({ pressed }) => pressed);
    const ids = m.labels.filter(({ key }) => /^result-\d.*pilot-id$/.test(key));
    const n = ids.length;
    // The first number is for the rows that are strong in the picture, not for the rows that come later.
    const own = area === undefined ? "" : `${ids.filter(({ strong }) => strong).length} of `;
    expect(written(m, "count-rows")).toBe(`${own}${n} row${n === 1 ? "" : "s"}`);
    const lines = expected(p).rows.filter((row) => area === undefined || rowIsIn(row, area)).length;
    expect(written(m, "count-from")).toBe(
      `${area === undefined ? "" : `${lines} of `}${m.counts.lines} lines`,
    );
  });

  test.prop([atRest([REST[0]], picks)])(
    "have the id of a pilot in the condition only if the picture is about this pilot",
    (p) => {
      const m = model({ ...p, spot: 1 });
      if (m.areas.some(({ pressed }) => pressed)) {
        // The count is the answer to a click, so it is as strong as the row.
        expect(m.labels.find(({ key }) => key === "count-lines")?.strength).toBe(1);
      }
      const left = written(m, "condition-left");
      if (left === "pilot.id") {
        return;
      }
      const [missing, ...others] = expected(p).missing;
      expect(others).toEqual([]);
      const strong = m.labels.filter(
        ({ key, strength }) => /^pilot-\d+-name$/.test(key) && strength === 1,
      );
      expect(strong.map(({ text }) => text)).toEqual([missing]);
      const slot = strong[0]?.key.split("-")[1] ?? "";
      expect(left).toBe(textOf(m, "pilot", slot, "id"));
    },
  );

  test.prop([TABLES, between(0.001, 0.999)])("have the id of the row in the test", (p, draw) => {
    const m = model({ ...p, draw });
    const strong = m.labels.filter((label) => label.strong && /^flies-\d+-id$/.test(label.key));
    expect(strong).toHaveLength(1);
    expect(written(m, "condition-right")).toBe(strong[0]?.text);
    // The lines that are tried now end at this row.
    for (const line of m.lines.filter(({ tone }) => tone === "muted")) {
      expect(textOf(m, "flies", dotAt(m, "flies", last(line)), "id")).toBe(strong[0]?.text);
    }
  });

  it("have the condition, and the attribute that it reads", () => {
    const rest = { ...START, operator: 1, draw: 1 };
    const read = (m: Model) =>
      ["left", "sign", "right"].map((side) => written(m, `condition-${side}`)).join(" ");
    expect(read(model(rest))).toBe("pilot.id = flies.id");
    expect(model(rest).condition).toBe("id");
    const other = model({ ...rest, oslo: 1, grid: 1 });
    expect(read(other)).toBe("base = “Oslo”");
    expect(other.condition).toBe("oslo");
    const below = (m: Model) =>
      m.labels.filter(({ key }) => /^pilot-0-/.test(key)).map(({ text }) => text);
    expect(below(other)).toEqual(["Ada", "Oslo"]);
    expect(below(model({ ...rest, grid: 1 }))).toEqual(["10", "Ada"]);
  });

  it("name the two ids of the result", () => {
    const m = model({ ...START, operator: 1, draw: 1, room: 1, fold: 1 });
    const heads = m.labels.filter(({ key }) => /^result-(pilot|flies)-/.test(key));
    expect(heads.sort((a, b) => a.at[0] - b.at[0]).map(({ text }) => text)).toEqual([
      "name",
      "base",
      "hours",
      "pilot.id",
      "flies.id",
      "code",
      "day",
    ]);
  });

  it("show the answer of the person, but not beside other tables", () => {
    const p = { ...START, operator: 1, draw: 1, guess: 5 };
    expect(written(model(p), "guess")).toBe("your answer: 5");
    expect(written(model({ ...p, extraFlight: 1 }), "guess")).toBeUndefined();
    expect(written(model({ ...p, guess: -1 }), "guess")).toBeUndefined();
  });

  test.prop([atRest([REST[0], REST[1]], { ids: flag })])(
    "put the two ids at the ends of a line",
    (p) => {
      const m = model(p);
      const ids = m.labels.filter(({ key }) => key.endsWith("-id"));
      for (const line of passing(m)) {
        const near = ([x, y]: Place) =>
          ids.filter(({ at }) => Math.abs(at[0] - x) < 6 && Math.abs(at[1] - y) < 0.1);
        const texts = [...near(first(line)), ...near(last(line))].map(({ text }) => text);
        expect(texts).toHaveLength(2);
        expect(texts[0]).toBe(texts[1]);
      }
    },
  );

  test.prop([atRest([REST[0]], { oslo: fc.constant(1) })])(
    "put “Oslo” at the end of each line for the condition base = “Oslo”",
    (p) => {
      const m = model(p);
      const nearest = passing(m).map((line) => {
        const [x, y] = first(line);
        const before = m.labels.filter(
          ({ key, at }) => key.startsWith("pilot-") && Math.abs(at[1] - y) < 0.1 && at[0] < x,
        );
        return before.sort((a, b) => b.at[0] - a.at[0])[0]?.text;
      });
      expect(nearest).toEqual(expected(p).rows.map(() => "Oslo"));
    },
  );
});

// ---- Each line becomes a row ------------------------------------------------

describe("the result", () => {
  test.prop([RESULT])("has the tuples of the join, one at each line", (p) => {
    const m = model(p);
    expect([...resultRows(m)].sort()).toEqual([...expected(p).rows].sort());
    const heights = passing(m).map((line) => {
      expectClose(first(line)[1], last(line)[1]);
      return Math.round(first(line)[1] * 1e6);
    });
    expect(new Set(heights).size).toBe(expected(p).rows.length);
  });

  test.prop([RESULT])("has the order of flies", (p) => {
    const m = model(p);
    const flies = m.labels
      .filter((label) => /^flies-\d+-id$/.test(label.key))
      .sort((a, b) => a.at[1] - b.at[1])
      .map(({ key, text }) => `${text},${textOf(m, "flies", key.split("-")[1] ?? "", "code")}`);
    expect(resultRows(m).map((row) => row.split(",").slice(4, 6).join())).toEqual(flies);
  });

  test.prop([sane])("has a ground below each text that moves", (p) => {
    const { plates, labels, lines } = model({ ...p, draw: 1, grid: 0 }).moving;
    expect(plates).toHaveLength(2 * lines.length);
    for (const label of labels) {
      const { left, right, top, bottom } = rectangle(label);
      const below = plates.filter(({ corners: [a, , c] }) =>
        a !== undefined && c !== undefined
          ? a[0] <= left && right <= c[0] && a[1] <= top + 0.1 && bottom - 0.1 <= c[1]
          : false,
      );
      expect(below.length).toBeGreaterThan(0);
    }
  });

  test.prop([RESULT, between(0, 1)])("gets its rows one after the other", (p, fold) => {
    expect(model({ ...p, fold }).moving.lines.length).toBeLessThanOrEqual(2);
  });

  test.prop([sane])("does not exist before the lines move", (p) => {
    expect(resultRows(model({ ...p, fold: 0 }))).toEqual([]);
  });
});

// ---- The lines bend into the grid -------------------------------------------

describe("the grid", () => {
  test.prop([GRID])(
    "has a cell of the result at the corner of each line, and nowhere else",
    (p) => {
      const m = model(p);
      const halves = m.boxes.filter((box) => box.tone === "pilot" || box.tone === "flies");
      expect(halves).toHaveLength(2 * m.counts.lines);
      for (const line of passing(m)) {
        const [x, y] = middle(line);
        expectClose(x, first(line)[0]);
        expectClose(y, last(line)[1]);
        const here = halves.filter(
          ({ center, size }) =>
            Math.abs(center[0] - x) < size[0] && Math.abs(center[1] + y) < size[1] / 2,
        );
        expect(here.map((box) => box.tone).sort()).toEqual(["flies", "pilot"]);
        // The half of pilot is on the left, as in the rows of the result.
        expect(here.find((box) => box.tone === "pilot")?.center[0]).toBeLessThan(x);
      }
    },
  );

  test.prop([GRID])("has a place for each pair", (p) => {
    const m = model(p);
    const edges = m.boxes.filter((box) => box.tone === "muted" || box.tone === "result");
    expect(edges).toHaveLength(4 * m.counts.pairs);
  });

  test.prop([sane])("has no box while the tables are apart", (p) => {
    expect(model({ ...p, grid: 0 }).boxes).toEqual([]);
  });
});

// ---- Pointing ---------------------------------------------------------------

/** True if the row of the result belongs to what the area names. */
function rowIsIn(row: string, { label }: Area): boolean {
  const [name = "", , , , , code = "", day = ""] = row.split(",");
  const flight = `${code} on ${day}`;
  const [what, thing] = label.split(": ");
  if (what === "Pilot") {
    return thing === name;
  }
  return what === "Flight" ? thing === flight : thing === `${name} and ${flight}`;
}

/** True if the point is inside the outline. */
function contains(corners: readonly Place[], [x, y]: Place): boolean {
  let inside = false;
  corners.forEach(([x0, y0], i) => {
    const [x1, y1] = corners[(i + 1) % corners.length] ?? [x0, y0];
    if (y0 > y !== y1 > y && x < x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)) {
      inside = !inside;
    }
  });
  return inside;
}

describe("an area", () => {
  test.prop([atRest(REST)])("lies on the row that it names", (p) => {
    const m = model(p);
    for (const { key, corners, label } of m.areas.filter((area) => !area.key.startsWith("pair"))) {
      const texts = m.labels.filter((text) => text.key.startsWith(`${key}-`));
      expect(texts.length).toBeGreaterThanOrEqual(2);
      expect(texts.every(({ at }) => contains(corners, at))).toBe(true);
      // The name of the pilot, or the code of the flight, is in the words of the area.
      expect(texts.some(({ text }) => label.includes(text))).toBe(true);
      const others = m.labels.filter(
        (text) => /^(pilot|flies|result)-\d/.test(text.key) && !text.key.startsWith(`${key}-`),
      );
      expect(others.some(({ at }) => contains(corners, at))).toBe(false);
    }
  });

  test.prop([atRest(REST)])(
    "lies on the line, the row of the result, or the cell that it names",
    (p) => {
      const m = model(p);
      for (const area of m.areas.filter(({ key }) => key.startsWith("pair"))) {
        const { key, corners, label, thin } = area;
        const [, i, j] = key.split("-");
        const line = passing(m).find(
          (other) =>
            (p.fold === 1 || dotAt(m, "pilot", first(other)) === i) &&
            (p.fold === 1 || dotAt(m, "flies", last(other)) === j) &&
            contains(corners, middle(other)),
        );
        if (line === undefined) {
          throw new Error(`There is no line below the area ${key}.`);
        }
        expect(thin).toBe(p.fold === 0 && p.grid === 0);
        expect(label.split(":")[0]).toBe(p.fold === 1 ? "Result row" : thin ? "Line" : "Cell");
        if (p.fold === 1) {
          // The line above, from which the row comes, is a part of the same area.
          const trace = kind(m, "trace-").find(
            (other) =>
              dotAt(m, "pilot", first(other)) === i && dotAt(m, "flies", last(other)) === j,
          );
          expect(area.raised.some((outline) => contains(outline, middle(trace ?? line)))).toBe(
            true,
          );
          const texts = m.labels.filter((text) => text.key.startsWith(`result-${i}-${j}-`));
          expect(texts).toHaveLength(7);
          expect(texts.every(({ at }) => contains(corners, at))).toBe(true);
        }
      }
    },
  );

  test.prop([RESULT, between(0.001, 0.999)])("lies on a row that is on its way", (p, fold) => {
    const m = model({ ...p, fold });
    const areas = m.areas.filter(({ label }) => label.startsWith("Result row"));
    for (const text of m.moving.labels) {
      const pair = text.key.replace(/^result-(\d+-\d+)-.*/, "pair-$1");
      const area = areas.find(({ key }) => key === pair);
      expect(contains(area?.corners ?? [], text.at)).toBe(true);
    }
    expect(areas.length).toBe(kind(m, "trace-").length);
  });

  test.prop([place, place, part])("along a line has one width, across the line", (a, b, bend) => {
    fc.pre(Math.abs(a[0] - b[0]) > 10 && Math.abs(a[1] - b[1]) > 10);
    const line = path(a, b, bend);
    const corners = strip(line, 1.3);
    expect(corners).toHaveLength(2 * line.length);
    for (const [i, [x, y]] of line.entries()) {
      const [x0, y0] = corners[i] ?? [0, 0];
      const [x1, y1] = corners[corners.length - 1 - i] ?? [0, 0];
      expectClose(Math.hypot(x1 - x0, y1 - y0), 2.6, 1e-6);
      expectCloseVector([(x0 + x1) / 2, (y0 + y1) / 2], [x, y], 1e-6);
      // The strip is square to the line. So a steep line is as easy to hit as a flat one.
      const before = line[i - 1] ?? [x, y];
      const after = line[i + 1] ?? [x, y];
      const along = (x1 - x0) * (after[0] - before[0]) + (y1 - y0) * (after[1] - before[1]);
      expectClose(along, 0, 1e-6);
    }
  });

  test.prop([sane])("is pressed when something is pointed at, and only then", (p) => {
    const m = model({ ...p, draw: 1, fold: 0, grid: p.grid < 0.5 ? 0 : 1 });
    const quiet = passing(m).some((line) => line.strength < 0.5);
    const pressed = m.areas.filter((area) => area.pressed);
    expect(pressed.length).toBeLessThanOrEqual(1);
    if (pressed.length === 0 && p.spot === 0 && p.repeat === 0) {
      expect(quiet).toBe(false);
    }
  });

  it("of a row that is not there any more points at nothing", () => {
    const pair = { pickP: 1, pickF: 2 };
    const rest = { ...START, operator: 1, draw: 1 };
    const pressed = (p: Params) => model(p).areas.filter((area) => area.pressed).length;
    expect(pressed({ ...rest, ...pair })).toBe(1);
    expect(pressed({ ...rest, ...pair, removeFlight: 1 })).toBe(0);
    expect(pressed({ ...rest, ...pair, oslo: 1 })).toBe(0);
  });

  test.prop([atRest([REST[0]])])("comes in the order of the rows", (p) => {
    for (const side of ["pilot-", "flies-"]) {
      const heights = model(p)
        .areas.filter((area) => area.key.startsWith(side))
        .map(({ corners }) => corners[0]?.[1] ?? 0);
      expect(heights).toEqual([...heights].sort((a, b) => a - b));
    }
  });
});

describe("a click", () => {
  test.prop([atRest(REST, picks), fc.nat()])(
    "marks the area, and a second click clears it",
    (p, n) => {
      const { areas } = model(p);
      const area = areas[n % areas.length];
      const pressed = { ...p, ...area?.set };
      const again = model(pressed).areas.find((other) => other.key === area?.key);
      expect(again?.pressed).toBe(!area?.pressed);
      const back = { ...pressed, ...again?.set };
      expect(model(back).areas.find((other) => other.key === area?.key)?.pressed).toBe(
        area?.pressed,
      );
    },
  );

  test.prop([atRest(REST)])("has one area for each row and each line", (p) => {
    const m = model(p);
    expect(m.areas).toHaveLength(m.counts.pilots + m.counts.flights + m.counts.lines);
  });

  test.prop([atRest(REST), fc.nat()])(
    "on a pilot keeps only the lines of this pilot strong",
    (p, n) => {
      const { areas } = model(p);
      const pilots = areas.filter((area) => area.key.startsWith("pilot-"));
      const area = pilots[n % pilots.length];
      const m = model({ ...p, ...area?.set });
      const name = area?.label.replace("Pilot: ", "");
      const own = expected(p).rows.filter((row) => row.split(",")[0] === name).length;
      const strengths = passing(m).map((line) => line.strength);
      const strong = strengths.filter((strength) => strength > 0.5);
      expect(strong).toHaveLength(own);
    },
  );
});

// ---- The whole picture ------------------------------------------------------

const SIZES: Readonly<Record<Label["style"], number>> = {
  value: 4,
  name: 3.1,
  title: 4.6,
  count: 5.2,
  note: 3.4,
  big: 8,
};

/** The rectangle of a text, with an estimate of its width: half a font size for each sign. */
function rectangle({ at: [x, y], text, style, anchor }: Label) {
  const width = text.length * SIZES[style] * 0.5;
  const left = anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2;
  // Small letters and digits do not fill the height of the font.
  const half = SIZES[style] * 0.38;
  return { left, right: left + width, top: y - half, bottom: y + half };
}

const seen = (m: Model): Label[] =>
  [...m.labels, ...m.moving.labels].filter((label) => label.strength > 0.05);

describe("the picture", () => {
  test.prop([wild])("has only finite numbers and strengths from 0 to 1, for any input", (p) => {
    const m = model(p);
    const numbers = [
      ...[...m.lines, ...m.moving.lines].flatMap((line) => [line.width, ...line.points.flat()]),
      ...m.moving.plates.flatMap((plate) => plate.corners.flat()),
      ...m.dots.flatMap((dot) => [dot.radius, ...dot.at]),
      ...[...m.labels, ...m.moving.labels].flatMap((label) => [...label.at]),
      ...m.boxes.flatMap((box) => [...box.center, ...box.size]),
      ...m.areas.flatMap((area) => area.corners.flat()),
    ];
    expect(numbers.every(Number.isFinite)).toBe(true);
    const shares = [
      ...m.lines.map((line) => line.strength),
      ...m.dots.map((dot) => dot.strength),
      ...[...m.labels, ...m.moving.labels].map((label) => label.strength),
      ...m.boxes.map((box) => box.fade),
    ];
    expect(shares.every((share) => share >= 0 && share <= 1)).toBe(true);
  });

  test.prop([sane])("has a different key for each part", (p) => {
    const m = model(p);
    for (const list of [
      [...m.lines, ...m.moving.lines],
      m.dots,
      [...m.labels, ...m.moving.labels],
      m.moving.plates,
      m.areas,
    ]) {
      expect(new Set(list.map((item) => item.key)).size).toBe(list.length);
    }
  });

  test.prop([sane])("has all its text inside", (p) => {
    for (const label of seen(model(p))) {
      const { left, right, top, bottom } = rectangle(label);
      expect(Math.min(left + 88.9, 88.9 - right, top + 49, 49 - bottom)).toBeGreaterThanOrEqual(0);
    }
  });

  test.prop([atRest(REST, { spot: flag, guess: fc.integer({ min: -1, max: 30 }) })])(
    "has no text on another text when it is at rest",
    (p) => {
      const texts = seen(model(p)).map((label) => ({ label, r: rectangle(label) }));
      const crossing = texts.flatMap(({ label, r }, i) =>
        texts
          .slice(i + 1)
          .filter(
            ({ r: o }) =>
              r.left < o.right && o.left < r.right && r.top < o.bottom && o.top < r.bottom,
          )
          .map((other) => `${label.key} on ${other.label.key}`),
      );
      expect(crossing).toEqual([]);
    },
  );
});
