import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import {
  CAPTION,
  type Drawing,
  edgesOf,
  type Label,
  type Paint,
  typeset,
  wordsOf,
} from "../../math/drawing";
import { between } from "../../test/arbitraries";
import { areasOnAreas, boundsOf } from "../../test/area";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, model, START as OWN, shotOf, type Tone, type TotalsParams } from "./math";
import { FILM, GOES, ROWS, type Row, WALLS } from "./math/film";
import { AT_FLIGHT, levelled } from "./math/squares";
import {
  averageOf,
  averageOfAverages,
  FLIGHTS,
  GAPS,
  HOURS,
  machinesOf,
  readAgain,
  together,
  totalsOf,
  wordsFor,
} from "./math/totals";
import { scene } from "./scene";
import { tones } from "./symbols";

const START: TotalsParams = { shot: 0, says: 0, ...OWN };
const at = (shot: string): TotalsParams => ({ ...START, shot: shotOf(shot) });
const own = (walls: number, gone: number): TotalsParams => ({ ...at("try"), walls, gone });
type Picture = Drawing<Tone>;
const formsOf = (p: TotalsParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);
const everyState = Array.from({ length: 2 ** GAPS.length }, (_, walls) =>
  [0, ...FLIGHTS.map((flight) => flight + 1)].map((gone) => ({ walls, gone })),
).flat();

const hoursOf = (flights: readonly number[]): readonly number[] =>
  flights.map((flight) => HOURS[flight] ?? 0);
const add = (all: readonly number[]): number => all.reduce((sum, one) => sum + one, 0);
/** The numbers of a set of flights, in the words of the picture. Calculated here in another way than in the model. */
function wordsBy(hours: readonly number[]): Readonly<Record<Row, string>> {
  const { length } = hours;
  const [least] = hours.toSorted((a, b) => a - b);
  const average = Math.round((10 * add(hours)) / length) / 10;
  return {
    sum: `${add(hours)}`,
    count: `${length}`,
    average: length === 0 ? "none" : `${average}`,
    shortest: length === 0 ? "none" : `${least}`,
  };
}

const lists = fc.array(fc.array(fc.integer({ min: 0, max: 9 }), { maxLength: 5 }), {
  minLength: 1,
  maxLength: 5,
});

describe("the totals", () => {
  it("have the numbers of the example", () => {
    expect(HOURS).toEqual([4, 6, 8, 1, 2, 3]);
    expect(machinesOf(WALLS).map(hoursOf)).toEqual([[4, 6], [8], [1, 2, 3]]);
    const parts = machinesOf(WALLS).map((flights) => totalsOf(hoursOf(flights)));
    expect(parts).toEqual([
      { sum: 10, count: 2, shortest: 4 },
      { sum: 8, count: 1, shortest: 8 },
      { sum: 6, count: 3, shortest: 1 },
    ]);
    expect(parts.map(averageOf)).toEqual([5, 8, 2]);
    expect(together(parts)).toEqual({ sum: 24, count: 6, shortest: 1 });
    expect([averageOf(together(parts)), averageOfAverages(parts)]).toEqual([4, 5]);
  });

  test.prop([lists])("of the parts give the total of all rows", (parts) => {
    const all = together(parts.map(totalsOf));
    expect(all).toEqual(totalsOf(parts.flat()));
    const average = averageOf(all);
    expect(average === null).toBe(parts.flat().length === 0);
    if (average !== null) {
      expect(average).toBeCloseTo(add(parts.flat()) / parts.flat().length, 9);
    }
    expect(all.shortest).toBe(parts.flat().toSorted((a, b) => a - b)[0] ?? null);
  });

  test.prop([lists, fc.nat(4)])("need no other row to take a sum back", (parts, i) => {
    const [first, ...rest] = parts[i] ?? [];
    if (first !== undefined) {
      const [before, after] = [totalsOf([first, ...rest]), totalsOf(rest)];
      expect([before.sum - first, before.count - 1]).toEqual([after.sum, after.count]);
    }
  });

  test.prop([lists])("give the right average of averages for equal counts", (parts) => {
    const filled = parts.filter(({ length }) => length > 0);
    const least = Math.min(...filled.map(({ length }) => length));
    const equal = filled.map((hours) => totalsOf(hours.slice(0, least)));
    expect(averageOfAverages(equal) ?? -1).toBeCloseTo(averageOf(together(equal)) ?? -1, 9);
    // An empty machine has no average, so it does not count.
    expect(averageOfAverages([...equal, totalsOf([])])).toBe(averageOfAverages(equal));
  });

  it("put a machine between two walls", () => {
    for (const { walls } of everyState) {
      const machines = machinesOf(walls);
      expect(machines.flat()).toEqual(FLIGHTS);
      expect(machines.every(({ length }) => length > 0)).toBe(true);
      const ends = machines.slice(0, -1).map((flights) => flights.at(-1));
      expect(add(ends.map((end) => 2 ** (end ?? 0)))).toBe(walls);
    }
  });

  it("need the rows again only if the shortest one of a machine goes", () => {
    for (const { walls, gone } of everyState) {
      for (const flights of machinesOf(walls)) {
        const hours = hoursOf(flights);
        const one = HOURS[gone - 1];
        const isLost = one !== undefined && one === Math.min(...hours);
        expect(hoursOf(readAgain(flights, gone > 0 ? gone - 1 : null))).toEqual(
          isLost ? hours.filter((other) => other !== one) : [],
        );
      }
    }
  });

  it("have at most one digit after the point", () => {
    expect([null, 4, 4.6, 11 / 3, 25 / 6, 0].map(wordsFor)).toEqual([
      "none",
      "4",
      "4.6",
      "3.7",
      "4.2",
      "0",
    ]);
  });
});

describe("the squares", () => {
  const heightsOf = (squares: typeof AT_FLIGHT): readonly number[] =>
    FLIGHTS.map((column) => squares.filter((square) => square.column === column).length);
  it("level on each machine, and then on all", () => {
    const machine = levelled(AT_FLIGHT, machinesOf(WALLS));
    const all = levelled(machine, [FLIGHTS]);
    expect([AT_FLIGHT, machine, all].map(heightsOf)).toEqual([
      [4, 6, 8, 1, 2, 3],
      [5, 5, 8, 2, 2, 2],
      [4, 4, 4, 4, 4, 4],
    ]);
    for (const [before, after, level] of [
      [AT_FLIGHT, machine, [5, 5, 8, 2, 2, 2]],
      [machine, all, [4, 4, 4, 4, 4, 4]],
    ] as const) {
      // No place has two squares, and no column has a hole.
      expect(new Set(after.map(({ column, high }) => `${column} ${high}`)).size).toBe(24);
      expect(after.every(({ column, high }) => high >= 0 && high < (level[column] ?? 0))).toBe(
        true,
      );
      // Only a square above the level moves.
      after.forEach((square, i) => {
        const { column = 0, high = 0 } = before[i] ?? {};
        expect(square === before[i]).toBe(high < (level[column] ?? 0));
      });
    }
  });
  it("cannot level if they do not fill the columns", () => {
    expect(() => levelled(AT_FLIGHT, [[1, 2, 3, 4]])).toThrow("17 squares");
  });
});

/** The color of a text: a tone, or "mixed" while it changes. */
const inkOf = (tone: Paint<Tone> | undefined): string =>
  typeof tone !== "object" ? (tone ?? "?") : ([tone.from, tone.to][tone.k] ?? "mixed");
const toneOf = (picture: Picture, key: string): string =>
  inkOf(labelsOf(picture).find((label) => label.key === key)?.parts[0]?.tone);
const surfaceOf = (picture: Picture, key: string) =>
  picture.surfaces.find((surface) => surface.key === key);
type Sides = ReturnType<typeof boxOf>;
function boundsIn(picture: Picture, key: string): Sides {
  const text = labelsOf(picture).find((one) => one.key === key);
  if (text === undefined) {
    throw new Error(`The picture has no text "${key}".`);
  }
  return boundsOf(lettersOf(text));
}
const isInside = (inner: Sides, outer: Sides): boolean =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;
const middleOf = ({ left, right }: Sides): number => (left + right) / 2;
const midway = ({ top, bottom }: Sides): number => (top + bottom) / 2;

/** What a picture at rest shows. */
interface State {
  readonly walls: number;
  /** The flight that is gone, or null. */
  readonly gone: number | null;
  /** The heights of the columns. */
  readonly heights: readonly number[];
  /** The hours of the bright flights. */
  readonly bright: readonly number[];
  readonly rows: readonly Row[];
  readonly totals: readonly Row[];
  /** The bright messages: the row, and the numbers of the machines. */
  readonly sends: Readonly<Partial<Record<Row, readonly number[]>>>;
  /** The totals that are not known: the row, and the machine or "all". */
  readonly unknown?: readonly string[];
  readonly isOpen?: true;
}

/** The one text of a place that has some words. The key ends with the words. */
const textAt = (picture: Picture, place: string): string | undefined => {
  const found = labelsOf(picture).filter(({ key }) => key.startsWith(`${place} `));
  expect(found.length, place).toBeLessThan(2);
  const [text] = found;
  return text === undefined ? undefined : wordsOf(text);
};

/** The left end of the first machine and the right end of the last one, in each form. */
const ENDS = formsOf(at("start")).map((picture) => ({
  left: boxOf(picture, "machine 0").left,
  right: boxOf(picture, "machine 2").right,
}));

/** The columns, the walls, the machines, their messages and the totals. */
function expectPicture(picture: Picture, state: State, about: string, k: number): void {
  const { walls, gone, heights, bright, rows, totals, sends, unknown = [], isOpen } = state;
  const machines = machinesOf(walls);
  const isLevel = heights.join() !== HOURS.join();
  const squares = picture.surfaces.filter(({ key }) => key.startsWith("square "));
  const there = heights.map((height, flight) => (flight === gone ? 0 : height));
  expect(squares, about).toHaveLength(add(there));
  const ground = boxOf(picture, "machine 0").top;
  /** The box below the machine of a flight. */
  const trayOf = (flight: number): Sides => {
    const machine = machines.findIndex((flights) => flights.includes(flight));
    return boxOf(picture, `machine ${machine}`);
  };
  // Each column has its squares, one above the other, on the ground.
  const lefts = [...new Set(squares.map(({ key }) => Math.round(1e4 * boxOf(picture, key).left)))];
  expect(lefts).toHaveLength(there.filter((height) => height > 0).length);
  const counted = lefts
    .toSorted((a, b) => a - b)
    .map((left) => {
      const boxes = squares
        .map(({ key }) => boxOf(picture, key))
        .filter((box) => Math.round(1e4 * box.left) === left)
        .toSorted((a, b) => b.bottom - a.bottom);
      expect(ground - (boxes[0]?.bottom ?? 0)).toBeGreaterThan(0);
      expect(ground - (boxes[0]?.bottom ?? 0)).toBeLessThan(1.2);
      boxes.slice(1).forEach((box, i) => {
        const space = (boxes[i]?.top ?? 0) - box.bottom;
        expect(space).toBeGreaterThan(0.2);
        expect(space).toBeLessThan(0.5);
      });
      return boxes.length;
    });
  expect(counted, about).toEqual(there.filter((height) => height > 0));

  FLIGHTS.forEach((flight) => {
    const hours = HOURS[flight] ?? 0;
    const isBright = bright.includes(hours);
    for (let high = 0; high < hours; high += 1) {
      const square = surfaceOf(picture, `square ${flight} ${high}`);
      if (flight === gone) {
        expect(square, about).toBeUndefined();
      } else {
        expect([square?.tone, square?.light, square?.strength], `${about}, ${hours}`).toEqual([
          "hours",
          isBright ? 1 : 0,
          1,
        ]);
      }
    }
    const foot = `hours ${flight}`;
    expect(textOf(picture, foot)).toBe(flight === gone || isLevel ? undefined : `${hours}`);
    if (flight !== gone && !isLevel) {
      expect(isInside(boundsIn(picture, foot), boxOf(picture, `square ${flight} 0`))).toBe(true);
      expect(toneOf(picture, foot)).toBe(isBright ? "dark" : "text");
      // The columns stand at equal distances, each over the box of its machine.
      const [tray, box] = [trayOf(flight), boxOf(picture, `square ${flight} 0`)];
      expect(box.left).toBeGreaterThanOrEqual(tray.left - 1e-6);
      expect(box.right).toBeLessThanOrEqual(tray.right + 1e-6);
      const [first, last] = [trayOf(0).left, trayOf(5).right - (box.right - box.left)];
      expect(box.left).toBeCloseTo(first + (flight * (last - first)) / 5, 6);
    }
  });

  // The machines, from left to right, with a wall between two of them.
  const trays = machines.map((_, i) => boxOf(picture, `machine ${i}`));
  trays.forEach((tray, i) => {
    expect(textOf(picture, `machine ${i}`)).toBe(`${i + 1}`);
    expect(isInside(boundsIn(picture, `machine ${i}`), tray)).toBe(true);
    expect(surfaceOf(picture, `machine ${i}`)).toMatchObject({
      tone: "machine",
      light: 1,
      strength: 1,
    });
    const next = trays[i + 1];
    if (next !== undefined && isOpen) {
      expect(next.left).toBeCloseTo(tray.right, 6);
    }
  });
  expect(trays[0]?.left).toBeCloseTo(ENDS[k]?.left ?? 0, 6);
  expect(trays.at(-1)?.right).toBeCloseTo(ENDS[k]?.right ?? 0, 6);
  expect(surfaceOf(picture, `machine ${machines.length}`)).toBeUndefined();
  expect(picture.lines).toHaveLength(isOpen ? 0 : machines.length - 1);
  const top = Math.min(...squares.map(({ key }) => boxOf(picture, key).top));
  if (!isOpen) {
    trays.slice(1).forEach((tray, i) => {
      const { left, right, top: high, bottom } = boundsOf(picture.lines[i]?.points ?? []);
      const middle = ((trays[i]?.right ?? 0) + tray.left) / 2;
      expect(left).toBeCloseTo(middle, 6);
      expect(right).toBeCloseTo(middle, 6);
      expect(high).toBeLessThanOrEqual(top);
      expect(bottom).toBeCloseTo(tray.bottom, 6);
      expect(picture.lines[i]).toMatchObject({ tone: "machine", strength: 1 });
    });
  }

  // The messages and the totals.
  const rest = FLIGHTS.filter((flight) => flight !== gone);
  let last = trays[0]?.bottom ?? 0;
  for (const row of ROWS) {
    const isRow = rows.includes(row);
    expect(textOf(picture, `name ${row}`), about).toBe(isRow ? row : undefined);
    machines.forEach((flights, i) => {
      const key = `${row} ${i}`;
      const words = unknown.includes(`${row} ${i}`)
        ? "?"
        : wordsBy(hoursOf(flights.filter((flight) => flight !== gone)))[row];
      expect(textAt(picture, key), `${about}: ${key}`).toBe(isRow ? words : undefined);
      const surface = surfaceOf(picture, key);
      const isBright = sends[row]?.includes(i + 1) === true;
      if (!isRow) {
        expect(surface).toBeUndefined();
        return;
      }
      expect([surface?.tone, surface?.light, surface?.strength], `${about}: ${key}`).toEqual([
        "hours",
        isBright ? 1 : 0,
        1,
      ]);
      const box = boxOf(picture, key);
      expect(toneOf(picture, `${key} ${words}`)).toBe(isBright ? "dark" : "text");
      expect(isInside(boundsIn(picture, `${key} ${words}`), box), `${about}: ${key}`).toBe(true);
      // The message stands below its machine, and below the row before.
      expect(middleOf(box)).toBeCloseTo(
        isOpen ? middleOf(boundsIn(picture, `machine ${i}`)) : middleOf(trays[i] ?? box),
        isOpen ? 0 : 6,
      );
      expect(box.top).toBeGreaterThan(last);
      expect(midway(boundsIn(picture, `name ${row}`))).toBeCloseTo(midway(box), 0);
    });
    const isTotal = totals.includes(row);
    const all = unknown.includes(`${row} all`) ? "?" : wordsBy(hoursOf(rest))[row];
    expect(textAt(picture, `all ${row}`), `${about}: all ${row}`).toBe(isTotal ? all : undefined);
    if (isTotal) {
      expect(toneOf(picture, `all ${row} ${all}`)).toBe("answer");
      const text = boundsIn(picture, `all ${row} ${all}`);
      expect(text.left).toBeGreaterThan(trays.at(-1)?.right ?? 0);
      expect(midway(text)).toBeCloseTo(midway(boxOf(picture, `${row} 0`)), 0);
      expect(middleOf(text)).toBeCloseTo(middleOf(boundsIn(picture, "name all")), 0);
    }
    const isAdded = isTotal && (row === "sum" || row === "count");
    const plus = labelsOf(picture).filter(({ key }) => key.startsWith(`plus ${row} `));
    expect(plus.map(wordsOf)).toEqual(isAdded ? machines.slice(1).map(() => "+") : []);
    plus.forEach(({ key }, i) => {
      const { left, right } = boundsIn(picture, key);
      expect(left).toBeGreaterThan(boxOf(picture, `${row} ${i}`).right - 0.3);
      expect(right).toBeLessThan(boxOf(picture, `${row} ${i + 1}`).left + 0.3);
    });
    if (isRow) {
      last = boxOf(picture, `${row} 0`).bottom;
    }
  }
  expect(textOf(picture, "name machine")).toBe("machine");
  expect(textOf(picture, "name all")).toBe(totals.length > 0 ? "all" : undefined);
}

const RAW = [4, 6, 8, 1, 2, 3];
const film: Readonly<Record<string, Partial<State>>> = {
  start: {},
  sum: { rows: ["sum"], totals: ["sum"], sends: { sum: [1, 2, 3] } },
  level: {
    rows: ["sum", "average"],
    totals: ["sum"],
    sends: { average: [1, 2, 3] },
    heights: [5, 5, 8, 2, 2, 2],
  },
  ask: {
    rows: ["sum", "average"],
    totals: ["sum", "average"],
    sends: { average: [1, 2, 3] },
    heights: [5, 5, 8, 2, 2, 2],
    unknown: ["average all"],
  },
  said: {
    rows: ["sum", "average"],
    totals: ["sum", "average"],
    heights: [4, 4, 4, 4, 4, 4],
    isOpen: true,
  },
  why: {
    rows: ["sum", "count", "average"],
    totals: ["sum", "average"],
    sends: { count: [1, 2, 3] },
    heights: [5, 5, 8, 2, 2, 2],
  },
  send: {
    rows: ["sum", "count", "average"],
    totals: ["sum", "count", "average"],
    sends: { sum: [1, 2, 3], count: [1, 2, 3] },
    heights: [5, 5, 8, 2, 2, 2],
  },
  shortest: { rows: ROWS, totals: ROWS, sends: { shortest: [1, 2, 3] } },
  drop: {
    rows: ROWS,
    totals: ROWS,
    gone: GOES,
    bright: [],
    sends: { sum: [3], count: [3] },
    unknown: ["shortest 2", "shortest all"],
  },
  lost: {
    rows: ROWS,
    totals: ROWS,
    gone: GOES,
    bright: [],
    sends: { shortest: [3] },
    unknown: ["shortest 2", "shortest all"],
  },
  read: { rows: ROWS, totals: ROWS, gone: GOES, bright: [2, 3], sends: { shortest: [3] } },
  back: {
    rows: ROWS,
    totals: ROWS,
    sends: { sum: [1, 2, 3], count: [1, 2, 3], shortest: [1, 2, 3] },
  },
  try: {
    rows: ROWS,
    totals: ROWS,
    sends: { sum: [1, 2, 3], count: [1, 2, 3], shortest: [1, 2, 3] },
  },
};
const stateOf = (some: Partial<State> | undefined): State => ({
  walls: WALLS,
  gone: null,
  heights: RAW,
  bright: RAW,
  rows: [],
  totals: [],
  sends: {},
  ...some,
});

describe("the picture", () => {
  it("has the right squares, walls, messages and totals at each rest of the film", () => {
    expect(Object.keys(film)).toEqual(FILM.names);
    for (const name of FILM.names) {
      for (const [k, picture] of formsOf(at(name)).entries()) {
        expectPicture(picture, stateOf(film[name]), name, k);
      }
    }
  });

  it("has the right squares, walls, messages and totals for each choice of the person", () => {
    for (const { walls, gone } of everyState) {
      const machines = machinesOf(walls);
      const flight = gone > 0 ? gone - 1 : null;
      const one = machines.findIndex((flights) => flights.includes(flight ?? -1)) + 1;
      const hours = hoursOf(machines[one - 1] ?? []);
      const isLost = flight !== null && HOURS[flight] === Math.min(...hours) && hours.length > 1;
      const every = machines.map((_, i) => i + 1);
      const sends: State["sends"] =
        flight === null
          ? { sum: every, count: every, shortest: every }
          : { sum: [one], count: [one], ...(isLost ? { shortest: [one] } : {}) };
      const bright =
        flight === null ? RAW : isLost ? hours.filter((other) => other !== HOURS[flight]) : [];
      for (const [k, picture] of formsOf(own(walls, gone)).entries()) {
        expectPicture(
          picture,
          stateOf({ walls, gone: flight, rows: ROWS, totals: ROWS, sends, bright }),
          `walls ${walls}, gone ${gone}`,
          k,
        );
      }
    }
  });

  it("has clear texts at each rest", () => {
    const states = everyState.map(({ walls, gone }) => own(walls, gone));
    for (const p of [...FILM.names.map(at), ...states]) {
      for (const [k, picture] of formsOf(p).entries()) {
        for (const { key, size, strength } of labelsOf(picture)) {
          expect(strength, key).toBe(1);
          const isNumber = /^(all|machine|sum|count|average|shortest) .*[0-9?]$/.test(key);
          const least = isNumber ? [4.6, 4] : [3.4, 2.9];
          expect(size, key).toBeGreaterThanOrEqual(least[k] ?? 0);
        }
      }
    }
  });

  it("keeps all squares, and moves them only after the walls are away", () => {
    for (let shot = shotOf("sum"); shot <= shotOf("shortest"); shot += 0.02) {
      const hasLeft = shot > shotOf("ask") && shot < shotOf("why");
      for (const [k, picture] of formsOf({ ...START, shot }).entries()) {
        const squares = picture.surfaces.filter(({ key }) => key.startsWith("square "));
        expect(squares).toHaveLength(24);
        expect(squares.every(({ strength }) => strength === 1)).toBe(true);
        // The number of hours is away before its column changes.
        const start = formsOf(at("sum"))[k] ?? picture;
        const column = boxOf(start, "square 1 0").left - boxOf(start, "square 0 0").left;
        const way = boxOf(start, "square 1 5").left - boxOf(picture, "square 1 5").left;
        if (way > column / 2) {
          expect(shown(picture).some(({ key }) => key.startsWith("hours "))).toBe(false);
        }
        const before = formsOf(at("ask"))[k] ?? picture;
        const { bottom } = boxOf(picture, "machine 0");
        if (picture.lines.length > 0) {
          // A wall gets shorter before it is away, and it gets longer when it comes back.
          const [wall] = picture.lines;
          const [now, whole] = [wall, before.lines[0]].map(
            (line) => bottom - boundsOf(line?.points ?? []).top,
          );
          expect(now).toBeLessThanOrEqual((whole ?? 0) + 1e-9);
          expect((wall?.strength ?? 0) < 1 && (now ?? 0) > 0.5 * (whole ?? 0)).toBe(false);
        }
        if (hasLeft && picture.lines.length === 0) {
          const moved = squares.filter(
            ({ key }) => boxOf(picture, key).left !== boxOf(before, key).left,
          );
          expect([0, 6]).toContain(moved.length);
        }
        if (hasLeft && picture.lines.length > 0) {
          for (const { key } of squares) {
            expect(boxOf(picture, key), `${shot}: ${key}`).toEqual(boxOf(before, key));
          }
        }
      }
    }
  });

  it("draws a square that moves over the others", () => {
    for (const picture of formsOf(at("level"))) {
      const order = picture.surfaces.map(({ key }) => key);
      const first = order.indexOf("square 1 5");
      expect(first).toBeGreaterThan(order.indexOf("square 5 1"));
      expect(order.indexOf("square 2 7")).toBeGreaterThan(order.indexOf("square 5 1"));
      // From column 1 to column 0, and from column 5 to column 3.
      const [from, to] = [boxOf(picture, "square 1 5"), boxOf(picture, "square 0 3")];
      expect(from.left).toBeCloseTo(to.left, 6);
      expect(from.bottom).toBeLessThan(to.top);
      expect(boxOf(picture, "square 5 2").left).toBeCloseTo(boxOf(picture, "square 3 0").left, 6);
    }
  });

  it("has cream only for the totals of all flights", () => {
    const states = everyState.map(({ walls, gone }) => own(walls, gone));
    for (const p of [...FILM.names.map(at), ...states]) {
      for (const picture of formsOf(p)) {
        const cream = shown(picture).filter(({ parts }) =>
          parts.some(({ tone }) => inkOf(tone) === "answer"),
        );
        expect(cream.every(({ key }) => /^all /.test(key))).toBe(true);
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
    expect([tones.machine, tones.hours, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
  });

  const params: fc.Arbitrary<TotalsParams> = fc.oneof(
    between(0, shotOf("try")).map((shot) => ({ ...START, shot })),
    fc.constantFrom(...everyState).map(({ walls, gone }) => own(walls, gone)),
  );
  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p);
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  it("has no text on another text at any moment", () => {
    const moments = Array.from({ length: shotOf("try") * 25 + 1 }, (_, i) => ({
      ...START,
      shot: i / 25,
    }));
    for (const p of [...moments, ...everyState.map(({ walls, gone }) => own(walls, gone))]) {
      for (const picture of formsOf(p)) {
        expect(textsOnTexts(picture), `${p.shot}, ${p.walls}, ${p.gone}`).toEqual([]);
      }
    }
  });

  it.each([0, 1] as const)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });

  it("changes a number only when the old one is away", () => {
    for (let shot = shotOf("shortest"); shot <= shotOf("back"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const place of ["sum 2", "count 2", "shortest 2", "all sum", "all shortest"]) {
          const texts = shown(picture).filter(({ key }) => key.startsWith(`${place} `));
          expect(texts.length, `${shot} ${place}`).toBeLessThan(2);
        }
        // A number that does not change stays.
        for (const key of ["sum 0 10", "count 1 1", "shortest 0 4", "average 1 8"]) {
          const text = labelsOf(picture).find((label) => label.key === key);
          expect(text?.strength, `${shot} ${key}`).toBe(1);
        }
      }
    }
  });
});

describe("the clicks", () => {
  it("delete a flight, or change a wall", () => {
    for (const { walls, gone } of everyState) {
      for (const picture of formsOf(own(walls, gone))) {
        const { areas } = picture;
        const bits = GAPS.map((gap) => 2 ** gap);
        const flip = (bit: number) =>
          Math.floor(walls / bit) % 2 === 1 ? walls - bit : walls + bit;
        expect(areas.map(({ label, set }) => [label, set])).toEqual([
          ["Delete the flight of 4 hours", { gone: 1 }],
          ["Delete the flight of 6 hours", { gone: 2 }],
          ["Delete the flight of 8 hours", { gone: 3 }],
          ["Delete the flight of 1 hour", { gone: 4 }],
          ["Delete the flight of 2 hours", { gone: 5 }],
          ["Delete the flight of 3 hours", { gone: 6 }],
          ...bits.map((bit, gap) => [`Wall after flight ${gap + 1}`, { walls: flip(bit) }]),
        ]);
        // A pressed area takes the choice of the person away.
        const pressed = areas.filter((area) => area.pressed).map(({ set }) => set);
        const goesBack = bits.some((bit) => flip(bit) === OWN.walls);
        expect(pressed).toEqual([
          ...(gone > 0 ? [{ gone }] : []),
          ...(goesBack ? [{ walls: OWN.walls }] : []),
        ]);
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
        for (const [name, value] of areas.flatMap(({ set }) => Object.entries(set ?? {}))) {
          const control = scene.controls.find((one) => one.key === name);
          const [min, max] =
            control !== undefined && "min" in control ? [control.min, control.max] : [];
          expect(value >= (min ?? 99) && value <= (max ?? -1), `${name} ${value}`).toBe(true);
        }
        expect(areasOnAreas(areas)).toEqual([]);
        areas.forEach(({ corners }, i) => {
          const area = boundsOf(corners);
          if (i < FLIGHTS.length) {
            for (let high = 0; high < (i + 1 === gone ? 0 : (HOURS[i] ?? 0)); high += 1) {
              const box = boxOf(picture, `square ${i} ${high}`);
              expect(area.left).toBeCloseTo(box.left, 6);
              expect(area.right).toBeCloseTo(box.right, 6);
              expect(box.top).toBeGreaterThan(area.top - 1e-6);
              expect(box.bottom).toBeLessThan(area.bottom + 1e-6);
            }
          } else {
            const gap = i - FLIGHTS.length;
            const mark = boxOf(picture, `mark ${gap}`);
            expect(isInside(mark, area)).toBe(true);
            expect(middleOf(mark)).toBeCloseTo(middleOf(area), 6);
            const isWall = Math.floor(walls / 2 ** gap) % 2 === 1;
            expect(surfaceOf(picture, `mark ${gap}`)).toMatchObject({
              tone: "machine",
              light: isWall ? 1 : 0,
              strength: 1,
            });
            const line = picture.lines.find(({ key }) => key === `wall ${gap}`);
            expect(line !== undefined).toBe(isWall);
            if (line !== undefined) {
              const wall = boundsOf(line.points);
              expect(middleOf(wall)).toBeCloseTo(middleOf(mark), 6);
              expect(wall.top).toBeGreaterThan(mark.bottom - 1e-6);
            }
          }
        });
      }
    }
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        expect(picture.areas.length > 0).toBe(name === "try");
        expect(surfaceOf(picture, "mark 0") !== undefined).toBe(/^(back|try)$/.test(name));
      }
    }
  });
});

describe("the words", () => {
  const says: Readonly<Record<string, readonly [caption: string, note: string]>> = {
    start: ["Six flights lie on three machines.", "Each square is one hour."],
    sum: [
      "Each machine sends only its sum.",
      "10 + 8 + 6 = 24 hours. No flight leaves its machine.",
    ],
    level: ["Now each machine levels its hours.", "The level is the average: 5, 8 and 2."],
    ask: ["What is the average of all six?", "The machines send 5, 8 and 2."],
    said: ["It is 4: take the walls away.", "Without walls, all 24 squares would level at 4."],
    why: ["5 counts each machine one time.", "(5 + 8 + 2) / 3 = 5. But the counts are 2, 1 and 3."],
    send: [
      "So send the sum and the count.",
      "24 / 6 = 4. The middle value still needs all flights.",
    ],
    shortest: ["The shortest needs one number.", "The shortest of 4, 8 and 1 is 1."],
    drop: [
      "Now delete the flight of 1 hour.",
      "Sum 24 − 1 = 23, count 6 − 1 = 5. No flight is read.",
    ],
    lost: ["But what is the shortest now?", "For the shortest, machine 3 sent only the 1."],
    read: ["Machine 3 reads its flights again.", "The shortest of 4, 8 and 2 is 2."],
    back: ["Click a flight, or a mark on top.", "With any walls: sum 24, count 6, shortest 1."],
    try: ["Click a flight, or a mark on top.", "With any walls: sum 24, count 6, shortest 1."],
  };

  it("stand at the right picture, also while it is on its way", () => {
    expect(Object.keys(says)).toEqual(FILM.names);
    for (const [name, [, note]] of Object.entries(says)) {
      for (const picture of formsOf(at(name))) {
        const texts = shown(picture).filter(({ key }) => key.startsWith("note "));
        expect(texts.map(wordsOf), name).toEqual([note]);
      }
    }
    // The words of a shot start with the motion to it, and stay until the next motion.
    const heard = new Map<string, Set<string>>();
    for (let t = 0; t < scene.duration; t += 0.05) {
      const { params, caption } = scene.frame(t, {});
      const name = FILM.names[Math.ceil((params as TotalsParams).shot)] ?? "?";
      heard.set(name, (heard.get(name) ?? new Set()).add(caption));
    }
    expect([...heard].map(([name, captions]) => [name, ...captions])).toEqual(
      Object.entries(says).map(([name, [caption]]) => [name, caption]),
    );
  });

  it("have the numbers of the model", () => {
    const note = (name: string) => says[name]?.[1] ?? "";
    const machines = machinesOf(WALLS).map(hoursOf);
    const words = (row: Row) => machines.map((hours) => wordsBy(hours)[row]);
    const list = ([a, b, c]: readonly string[]) => `${a}, ${b} and ${c}`;
    const [all, rest] = [wordsBy(HOURS), wordsBy(HOURS.filter((_, i) => i !== GOES))];
    expect([HOURS.length, machines.length, HOURS[GOES]]).toEqual([6, 3, 1]);
    expect(note("sum")).toContain(`${words("sum").join(" + ")} = ${all.sum} hours.`);
    for (const name of ["level", "ask"]) {
      expect(note(name)).toContain(` ${list(words("average"))}.`);
    }
    expect(note("said")).toBe(
      `Without walls, all ${all.sum} squares would level at ${all.average}.`,
    );
    const averages = words("average");
    const wrong = add(averages.map(Number)) / averages.length;
    expect(note("why")).toBe(
      `(${averages.join(" + ")}) / 3 = ${wrong}. But the counts are ${list(words("count"))}.`,
    );
    expect(says.why?.[0]).toContain(`${wrong} counts`);
    expect(note("send")).toContain(`${all.sum} / ${all.count} = ${all.average}.`);
    expect(note("shortest")).toBe(`The shortest of ${list(words("shortest"))} is ${all.shortest}.`);
    expect(note("drop")).toContain(
      `Sum ${all.sum} − 1 = ${rest.sum}, count ${all.count} − 1 = ${rest.count}.`,
    );
    expect(note("read")).toBe(`The shortest of 4, 8 and ${rest.shortest} is ${rest.shortest}.`);
    expect(note("back")).toBe(
      `With any walls: sum ${all.sum}, count ${all.count}, shortest ${all.shortest}.`,
    );
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["4", "5", "8"]);
    const control = scene.controls.find(({ key }) => key === "says");
    expect(control).toMatchObject({ label: "What is the average of all six flights?" });
    const right = ANSWERS.indexOf(wordsBy(HOURS).average as "4") + 1;
    expect(right).toBe(1);
    for (const answer of [0, 1, 2, 3]) {
      expect(model({ ...START, says: answer }).says).toBe(answer === 0 ? null : answer);
      const captions = captionsOf(scene, "average", answer === 0 ? {} : { says: answer });
      expect(captions.filter((words) => /walls away/.test(words))).toEqual([
        `${answer === 0 ? "It is" : answer === right ? "Right," : "No,"} 4: take the walls away.`,
      ]);
    }
  });

  it("say what the picture of the person shows", () => {
    const heard = new Set<string>();
    for (const { walls, gone } of everyState) {
      const { caption } = scene.frame(scene.duration, { walls, gone });
      const one = HOURS[gone - 1];
      const parts = machinesOf(walls).map((flights) =>
        hoursOf(flights).filter((hours) => hours !== one),
      );
      const all = wordsBy(parts.flat());
      const averages = parts
        .filter(({ length }) => length > 0)
        .map((hours) => add(hours) / hours.length);
      const wrong = `${Math.round((10 * add(averages)) / averages.length) / 10}`;
      const part = parts.find((_, i) => hoursOf(machinesOf(walls)[i] ?? []).includes(one ?? 0));
      const again = one !== undefined && (part ?? []).every((hours) => hours > one) ? part : [];
      const count = again?.length ?? 0;
      const fact =
        part?.length === 0
          ? "A machine is empty."
          : (["No flight is read.", "Read 1 flight again."][count] ??
            `Read ${count} flights again.`);
      const expected =
        gone > 0
          ? `24 − ${one} = ${all.sum}. ${fact}`
          : walls === OWN.walls
            ? "Click a flight, or a mark on top."
            : wrong === "4"
              ? "Here the averages give 4, too."
              : `The averages give ${wrong}, not 4.`;
      expect(caption, `${walls} ${gone}`).toBe(expected);
      heard.add(caption);
      for (const picture of formsOf(own(walls, gone))) {
        expect(textOf(picture, "note own")).toBe(
          gone > 0
            ? `Sum and count: ${all.sum} / ${all.count} = ${all.average}.`
            : "With any walls: sum 24, count 6, shortest 1.",
        );
      }
    }
    // Each sentence has room in the picture.
    for (const words of heard) {
      const text = typeset("caption", CAPTION, words, "text", "title", { anchor: "start" });
      expect(edgesOf(text)[1], words).toBeLessThan(800 / 9);
    }
  });
});

describe("the film", () => {
  it("rests at each shot", () => {
    const all = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.05) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as TotalsParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(now);
      }
    }
    expect([...all].toSorted((a, b) => a - b)).toEqual(FILM.names.map(shotOf));
  });
});
