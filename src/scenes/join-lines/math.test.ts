import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { expectClose, expectCloseVector } from "../../test/approx";
import { anyNumber, between, real } from "../../test/arbitraries";
import { type Label, type Line, type Model, model, ORDER_MAX, type Params } from "./math";
import { type Place, path } from "./path";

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
  const rows = pilots.flatMap((pilot) =>
    flies.filter((flight) => passes(pilot, flight)).map((flight) => [...pilot, ...flight].join()),
  );
  const missing = pilots.filter((pilot) => !flies.some((flight) => passes(pilot, flight)));
  return { pilots, flies, rows, missing: missing.map(([, name]) => name) };
}

// ---- Parameters -------------------------------------------------------------

const START: Params = {
  operator: 0,
  draw: 0,
  spot: 0,
  room: 0,
  fold: 0,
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

const sane: fc.Arbitrary<Params> = fc.record({
  operator: part,
  draw: part,
  spot: part,
  room: part,
  fold: part,
  grid: part,
  every: part,
  // The scene offers this condition only without the result table, which has no room for its rows.
  oslo: fc.constant(0),
  guess: fc.integer({ min: -1, max: 30 }),
  ...data,
  ...picks,
});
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

/** The text of the value k of a row, by the slot that is in the keys of its dot and its labels. */
function textOf(m: Model, side: "pilot" | "flies", slot: string, k: number): string | undefined {
  return m.labels.find((label) => label.key === `${side}-${slot}-${k}`)?.text;
}

function dotAt(m: Model, side: "pilot" | "flies", at: Place): string {
  const dots = m.dots.filter((dot) => dot.key.startsWith(side) && same(dot.at, at));
  expect(dots).toHaveLength(1);
  return dots[0]?.key.slice(side.length + 1) ?? "";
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
        tuples: rows.length,
        attributes: 7,
      });
    },
  );

  test.prop([atRest([REST[0], REST[2]])])("go between two rows with the same id", (p) => {
    const m = model(p);
    const pairs = passing(m).map((line) => {
      const pilot = dotAt(m, "pilot", first(line));
      const flight = dotAt(m, "flies", last(line));
      expect(textOf(m, "pilot", pilot, 0)).toBe(textOf(m, "flies", flight, 0));
      return `${pilot},${flight}`;
    });
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  test.prop([sane])("of a pair that fails are there only during the test or on demand", (p) => {
    const m = model({ ...p, draw: 1, every: 0 });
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
      expect(hollow.map((dot) => textOf(m, "pilot", dot.key.slice(6), 1)).sort()).toEqual(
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
      if (/^pilot-\d+-1$/.test(label.key) && m.missing.length > 0) {
        expect(label.strength === 1).toBe(m.missing.includes(label.text));
      }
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
      .filter((label) => /^flies-\d+-0$/.test(label.key))
      .sort((a, b) => a.at[1] - b.at[1])
      .map(({ key, text }) => `${text},${textOf(m, "flies", key.split("-")[1] ?? "", 1)}`);
    expect(resultRows(m).map((row) => row.split(",").slice(4, 6).join())).toEqual(flies);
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
    const edges = m.boxes.filter((box) => box.tone === "line" || box.tone === "result");
    expect(edges).toHaveLength(4 * m.counts.pairs);
  });

  test.prop([sane])("has no box while the tables are apart", (p) => {
    expect(model({ ...p, grid: 0 }).boxes).toEqual([]);
  });
});

// ---- Pointing ---------------------------------------------------------------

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
      const own = expected(p).rows.filter((row) => row.split(",")[1] === name).length;
      const strengths = passing(m).map((line) => line.strength);
      const strong = strengths.filter((strength) => strength > 0.5);
      expect(strong).toHaveLength(own);
      expect(m.picked.lines).toBe(own);
      expect(m.picked.pilot?.name).toBe(name);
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

const seen = (m: Model): Label[] => m.labels.filter((label) => label.strength > 0.05);

describe("the picture", () => {
  test.prop([wild])("has only finite numbers and strengths from 0 to 1, for any input", (p) => {
    const m = model(p);
    const numbers = [
      ...m.lines.flatMap((line) => [line.width, ...line.points.flat()]),
      ...m.dots.flatMap((dot) => [dot.radius, ...dot.at]),
      ...m.labels.flatMap((label) => [...label.at]),
      ...m.boxes.flatMap((box) => [...box.center, ...box.size]),
      ...m.areas.flatMap((area) => area.corners.flat()),
    ];
    expect(numbers.every(Number.isFinite)).toBe(true);
    const shares = [
      ...m.lines.map((line) => line.strength),
      ...m.dots.map((dot) => dot.strength),
      ...m.labels.map((label) => label.strength),
      ...m.boxes.map((box) => box.fade),
    ];
    expect(shares.every((share) => share >= 0 && share <= 1)).toBe(true);
  });

  test.prop([sane])("has a different key for each part", (p) => {
    const m = model(p);
    for (const list of [m.lines, m.dots, m.labels, m.areas]) {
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
