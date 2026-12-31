import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import {
  CAPTION,
  type Drawing,
  edgesOf,
  type Label,
  type Paint,
  type Place,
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
import { type GraphParams, model, shotOf, type Tone, verdictFor } from "./math";
import {
  alwaysEqual,
  FIRST,
  LINES,
  movedUp,
  numberOf,
  ORDERS,
  type Order,
  REGISTERS,
  type Register,
  resultOf,
  runOf,
  textOf as termText,
} from "./math/code";
import { FILM, MIXED, SUMS, WRONG } from "./math/film";
import { scene } from "./scene";
import { tones } from "./symbols";

const START: GraphParams = { shot: 0, guess: 0, order: 0 };
const at = (shot: string): GraphParams => ({ ...START, shot: shotOf(shot) });
const own = (order: Order): GraphParams => ({ ...at("try"), order: numberOf(order) });
type Picture = Drawing<Tone>;
const formsOf = (p: GraphParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const both = [0, 1] as const;

/** The code, written here one more time as text. */
const TEXTS = ["r1 = r1 + r2", "r1 = r1 + 4", "r3 = r3 × 2", "r2 = r2 − r3", "r1 = r1 × r2"];
type Numbers = readonly [a: number, b: number, c: number];
/** A second interpreter: it reads the lines as text and calculates with numbers. */
function finalNumbers(order: Order, [a, b, c]: Numbers): Record<string, number> {
  const now: Record<string, number> = { r1: a, r2: b, r3: c };
  for (const line of order) {
    const [to = "", , left = "", sign = "", right = ""] = (TEXTS[line] ?? "").split(" ");
    const [x, y] = [now[left] ?? 0, now[right] ?? Number(right)];
    now[to] = sign === "+" ? x + y : sign === "−" ? x - y : x * y;
  }
  return now;
}
/** The same with names: each register holds a text. */
function finalTexts(order: Order): Record<string, string> {
  const now: Record<string, string> = { r1: "a", r2: "b", r3: "c" };
  for (const line of order) {
    const [to = "", , left = "", sign = "", right = ""] = (TEXTS[line] ?? "").split(" ");
    now[to] = `(${now[left]} ${sign} ${now[right] ?? right})`;
  }
  return now;
}
const GRID: readonly Numbers[] = [-3, -1, 0, 2, 5].flatMap((a) =>
  [-4, 0, 1, 9].flatMap((b) => [-2, 0, 1, 2, 7].map((c): Numbers => [a, b, c])),
);
const sameNumbers = (order: Order, name: string, start: Numbers): boolean =>
  finalNumbers(order, start)[name] === finalNumbers(FIRST, start)[name];
/** The registers that end with another number for some numbers at the start. */
const wrongIn = (order: Order): readonly string[] =>
  ["r1", "r2", "r3"].filter((name) => !GRID.every((start) => sameNumbers(order, name, start)));
const sameTexts = (order: Order): boolean =>
  JSON.stringify(finalTexts(order)) === JSON.stringify(finalTexts(FIRST));

describe("the code", () => {
  it("can have 120 orders, and the first one is the first", () => {
    expect(ORDERS).toHaveLength(120);
    expect(new Set(ORDERS.map((order) => order.join())).size).toBe(120);
    expect(ORDERS[0]).toEqual(FIRST);
    ORDERS.forEach((order, i) => {
      expect(order.toSorted()).toEqual(LINES);
      expect(numberOf(order)).toBe(i);
    });
  });

  it("gives the same expressions as a run with texts, and the same numbers as a run with numbers", () => {
    for (const order of ORDERS) {
      const { ends } = runOf(order);
      for (const name of REGISTERS) {
        expect(termText(ends[name].term)).toBe(finalTexts(order)[name]);
        for (const start of GRID.slice(0, 40)) {
          const [a, b, c] = start;
          expect(resultOf(ends[name].term, { a, b, c })).toBe(finalNumbers(order, start)[name]);
        }
      }
    }
  });

  it("has 5 orders with the same graph, 3 other ones with equal values, and 112 with other values", () => {
    const count = { same: 0, equal: 0, other: 0 };
    for (const order of ORDERS) {
      const { verdict, wrong } = verdictFor(order);
      count[verdict] += 1;
      expect(wrong, order.join()).toEqual(wrongIn(order));
      expect(verdict === "same", order.join()).toBe(sameTexts(order));
      // The same graph is enough for equal values, and another graph is not enough for other ones.
      expect(verdict === "other").toBe(wrong.length > 0);
      expect(wrong).not.toContain("r3");
      expect(wrong.length === 0 || wrong.includes("r1")).toBe(true);
    }
    expect(count).toEqual({ same: 5, equal: 3, other: 112 });
    expect([WRONG, MIXED, SUMS].map((order) => verdictFor(order).verdict)).toEqual([
      "other",
      "same",
      "equal",
    ]);
  });

  it("knows which expressions are always equal", () => {
    const terms = ORDERS.flatMap((order) =>
      Object.values(runOf(order).ends).map(({ term }) => term),
    );
    const some = terms.filter((_, i) => i % 23 === 0);
    for (const a of some) {
      for (const b of some) {
        const isEqual = GRID.every(
          ([x, y, z]) => resultOf(a, { a: x, b: y, c: z }) === resultOf(b, { a: x, b: y, c: z }),
        );
        expect(alwaysEqual(a, b), `${termText(a)} and ${termText(b)}`).toBe(isEqual);
      }
    }
    // Two parts that go away, and another order in a product.
    const a = "a" as const;
    const [two, none] = [
      { sign: "×", left: a, right: 2 },
      { sign: "−", left: a, right: a },
    ] as const;
    expect(alwaysEqual({ sign: "+", left: none, right: "b" }, "b")).toBe(true);
    expect(alwaysEqual({ sign: "−", left: two, right: a }, a)).toBe(true);
    expect(
      alwaysEqual({ sign: "×", left: "b", right: a }, { sign: "×", left: a, right: "b" }),
    ).toBe(true);
  });
});

/** The color of a text: a tone, or "mixed" while it changes. */
const inkOf = (tone: Paint<Tone> | undefined): string =>
  typeof tone !== "object" ? (tone ?? "?") : ([tone.from, tone.to][tone.k] ?? "mixed");
const textIn = (picture: Picture, key: string): Label<Tone> => {
  const found = labelsOf(picture).find((label) => label.key === key);
  if (found === undefined) {
    throw new Error(`The picture has no text "${key}".`);
  }
  return found;
};
const surfaceOf = (picture: Picture, key: string) =>
  picture.surfaces.find((surface) => surface.key === key);
type Sides = ReturnType<typeof boxOf>;
const boundsIn = (picture: Picture, key: string): Sides =>
  boundsOf(lettersOf(textIn(picture, key)));
const isInside = (inner: Sides, outer: Sides): boolean =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;
const middleOf = ({ left, right, top, bottom }: Sides): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];

/** True if two ways cross. Each way is a row of straight parts. */
function crosses(one: readonly Place[], other: readonly Place[]): boolean {
  const side = ([ax, ay]: Place, [bx, by]: Place, [x, y]: Place): number =>
    Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
  const parts = (way: readonly Place[]) =>
    way.slice(1).map((end, i): readonly [Place, Place] => [way[i] ?? end, end]);
  return parts(one).some(([a, b]) =>
    parts(other).some(
      ([c, d]) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0,
    ),
  );
}

/** What a picture at rest shows. */
interface State {
  /** The new order, or null if only the first one is there. */
  readonly order: Order | null;
  /** True: this side has run. */
  readonly ran: readonly [first: boolean, other: boolean];
  /** The numbers at the start. Null: names. */
  readonly start: Numbers | null;
  readonly compare: boolean;
}

const SIDES = ["first", "other"] as const;
/** The values of a run: for each line, the text of the value and what it reads. */
interface Made {
  readonly to: string;
  readonly text: string;
  readonly shows: string;
  readonly before: string;
  readonly reads: string | null;
  readonly row: number;
}
/** Each value of a run by its key: the number of the line, or the name at the start. */
function valuesOf(order: Order, start: Numbers | null): ReadonlyMap<string, Made> {
  const made = new Map<string, Made>();
  const now: Record<string, string> = { r1: "a", r2: "b", r3: "c" };
  ["a", "b", "c"].forEach((name, i) => {
    const shows = start === null ? name : `${start[i]}`;
    made.set(name, { to: `r${i + 1}`, text: name, shows, before: "", reads: null, row: 0 });
  });
  const done: number[] = [];
  for (const line of order) {
    done.push(line);
    const [to = "", , , sign = "", right = ""] = (TEXTS[line] ?? "").split(" ");
    const [before, reads] = [now[to] ?? "", now[right] ?? null];
    const value = start === null ? 0 : (finalNumbers(done as unknown as Order, start)[to] ?? 0);
    made.set(`${line}`, {
      to,
      text: finalTexts(done as unknown as Order)[to] ?? "",
      shows: start !== null ? `${value}` : reads === null ? `${sign} ${right}` : sign,
      before,
      reads,
      row: 1 + Math.max(made.get(before)?.row ?? 0, made.get(reads ?? "")?.row ?? 0),
    });
    now[to] = `${line}`;
  }
  return made;
}
/** The key of the last value of each register. */
const lastOf = (values: ReadonlyMap<string, Made>, name: string): string =>
  [...values].findLast(([, { to }]) => to === name)?.[0] ?? "?";

/** Looks at one side, and gives the top of each row of its values. */
function expectSide(
  picture: Picture,
  state: State,
  i: 0 | 1,
  about: string,
  k: 0 | 1,
): ReadonlyMap<number, number> {
  const side = SIDES[i];
  const isThere = i === 0 || state.order !== null;
  const order = i === 0 ? FIRST : (state.order ?? FIRST);
  expect(textOf(picture, `title ${side}`), about).toBe(
    isThere ? ["First order", "New order"][i] : undefined,
  );
  let above = Number.NEGATIVE_INFINITY;
  const step = k === 0 ? 10 : 6.5;
  order.forEach((line, row) => {
    const key = `line ${side} ${line}`;
    const surface = surfaceOf(picture, key);
    if (!isThere) {
      expect(surface, about).toBeUndefined();
      return;
    }
    expect([surface?.tone, surface?.light, surface?.strength], `${about}: ${key}`).toEqual([
      side,
      state.ran[i] ? 1 : 0,
      1,
    ]);
    const box = boxOf(picture, key);
    if (row > 0) {
      expect(box.top - above, about).toBeCloseTo(step, 6);
    }
    above = box.top;
    expect(box.bottom - box.top).toBeLessThan(0.9 * step);
    expect(textOf(picture, `code ${side} ${line}`)).toBe(TEXTS[line]);
    expect(textOf(picture, `number ${side} ${line}`)).toBe(`${line + 1}`);
    for (const text of [`code ${side} ${line}`, `number ${side} ${line}`]) {
      expect(isInside(boundsIn(picture, text), box), text).toBe(true);
      expect(inkOf(textIn(picture, text).parts[0]?.tone)).toBe(state.ran[i] ? "dark" : "text");
    }
    expect(boundsIn(picture, `number ${side} ${line}`).right).toBeLessThan(
      boundsIn(picture, `code ${side} ${line}`).left - 0.5,
    );
  });
  if (!isThere) {
    expect(picture.surfaces.filter(({ key }) => key.includes(side))).toEqual([]);
    return new Map();
  }

  const values = valuesOf(state.ran[i] ? order : [], state.start);
  const others = valuesOf(i === 0 ? (state.order ?? FIRST) : FIRST, state.start);
  // With numbers, the values of the same line are compared. With names, the expressions.
  const isEqual = (key: string, { text, shows }: Made): boolean =>
    state.start === null
      ? [...others.values()].some((other) => other.text === text)
      : others.get(key)?.shows === shows;
  const differs = [...values].some(([key, value]) => !isEqual(key, value));
  const first = boxOf(picture, `value ${side} a`);
  const next = boxOf(picture, `value ${side} b`);
  const across = next.left - first.left;
  const rows = new Map<number, number>();
  for (const [key, value] of values) {
    const name = `value ${side} ${key}`;
    const say = `${about}: ${name}`;
    const isStart = value.row === 0;
    const equal = isEqual(key, value);
    const isBright = !isStart && (!state.compare || !differs || !equal);
    const surface = surfaceOf(picture, name);
    expect([surface?.tone, surface?.light, surface?.strength], say).toEqual([
      isStart ? "start" : side,
      isBright ? 1 : 0,
      1,
    ]);
    const box = boxOf(picture, name);
    const [text, ...more] = labelsOf(picture).filter((label) => label.key.startsWith(`${name} `));
    expect([text && wordsOf(text), more], say).toEqual([value.shows, []]);
    expect(inkOf(text?.parts[0]?.tone), say).toBe(isBright ? "dark" : "text");
    const letters = boundsOf(lettersOf(text as Label<Tone>));
    expect(isInside(letters, box), say).toBe(true);
    expect(middleOf(letters)[0], say).toBeCloseTo(middleOf(box)[0], 6);
    // A column for each register, and equal rows for equal depths.
    const column = REGISTERS.indexOf(value.to as Register);
    expect(box.left, say).toBeCloseTo(first.left + column * across, 6);
    expect(rows.get(value.row) ?? box.top, say).toBeCloseTo(box.top, 6);
    rows.set(value.row, box.top);

    // The wires: from the value before, and from the value that the line reads.
    const partner = others.get(key);
    for (const kind of ["before", "reads"] as const) {
      const wire = picture.lines.find((line) => line.key === `${kind} ${side} ${key}`);
      const from = value[kind];
      expect(wire !== undefined, `${say}: ${kind}`).toBe(from !== null && from !== "");
      if (wire !== undefined && from !== null) {
        const source = boxOf(picture, `value ${side} ${from}`);
        const [start, end] = [wire.points[0] ?? [0, 0], wire.points.at(-1) ?? [0, 0]];
        if (kind === "before") {
          expect(start[1], say).toBeCloseTo(source.bottom, 6);
          expect(end[1], say).toBeCloseTo(box.top, 6);
          expect(start[0], say).toBeCloseTo(middleOf(box)[0], 6);
        } else {
          expect(start[0], say).toBeCloseTo(source.left, 6);
          expect(end[0], say).toBeCloseTo(box.right, 6);
          expect(
            [start[1], end[1]].map((y) => y.toFixed(4)),
            say,
          ).toEqual([middleOf(source)[1], middleOf(box)[1]].map((y) => y.toFixed(4)));
          // It stays between the two columns, so it crosses no value.
          expect(wire.points.every(([x]) => x > box.right - 1e-6 && x < source.left + 1e-6)).toBe(
            true,
          );
        }
        expect(wire.strength).toBe(1);
        const mine = values.get(from)?.text;
        const theirs = others.get(partner?.[kind] ?? "")?.text;
        expect(inkOf(wire.tone), `${say}: ${kind}`).toBe(
          state.compare && differs && mine !== theirs ? "text" : "wire",
        );
      }
    }
  }
  // Two wires in the same lane are the same wire, or they do not meet.
  const wires = picture.lines.filter(({ key }) => key.startsWith(`reads ${side} `));
  for (const [n, a] of wires.entries()) {
    for (const b of wires.slice(n + 1)) {
      const lane = ({ points }: (typeof wires)[number]): number => points[7]?.[0] ?? 0;
      const [one, other] = [boundsOf(a.points), boundsOf(b.points)];
      const isShared = a.points[0]?.join() === b.points[0]?.join();
      const meets = Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 0;
      expect(isShared || !meets || Math.abs(lane(a) - lane(b)) > 0.8, about).toBe(true);
    }
  }

  // The name of each register is below its last value. A box around it says: equal in both orders.
  const names = labelsOf(picture).filter(({ key }) => key.startsWith(`name ${side} `));
  expect(names.map(wordsOf).toSorted(), about).toEqual(["r1", "r2", "r3"]);
  const marks = picture.surfaces.filter(({ key }) => key.startsWith(`name ${side} `));
  const ends = REGISTERS.map((name) => `name ${side} ${lastOf(values, name)}`);
  expect(
    marks.filter(({ key }) => !ends.includes(key)),
    about,
  ).toEqual([]);
  for (const name of REGISTERS) {
    const last = lastOf(values, name);
    const key = `name ${side} ${last}`;
    expect(textOf(picture, key), `${about}: ${key}`).toBe(name);
    const [text, box] = [boundsIn(picture, key), boxOf(picture, `value ${side} ${last}`)];
    expect(middleOf(text)[0]).toBeCloseTo(middleOf(box)[0], 6);
    expect(text.top).toBeGreaterThan(box.bottom);
    expect(text.top).toBeLessThan(box.bottom + 3);
    const isEqualEnd = isEqual(last, values.get(last) as Made);
    const mark = surfaceOf(picture, key);
    expect([mark?.tone, mark?.strength], `${about}: ${key}`).toEqual(
      state.compare && isEqualEnd ? ["answer", 1] : [undefined, undefined],
    );
    expect(inkOf(textIn(picture, key).parts[0]?.tone)).toBe(
      state.compare && isEqualEnd ? "dark" : "text",
    );
    if (mark !== undefined) {
      expect(isInside(text, boxOf(picture, key))).toBe(true);
      expect(boxOf(picture, key).top).toBeGreaterThan(box.bottom);
    }
  }
  return rows;
}

function expectPicture(picture: Picture, state: State, about: string, k: 0 | 1): void {
  const [left, right] = both.map((i) => expectSide(picture, state, i, about, k));
  if (about !== "fit") {
    expect(picture.moving, about).toEqual({ plates: [], surfaces: [], lines: [], labels: [] });
  }
  // The rows of the two sides have equal heights, so a person can compare them.
  for (const [row, top] of right ?? []) {
    expect(left?.get(row) ?? top, about).toBeCloseTo(top, 6);
  }
  expect(
    picture.lines.some(({ tone }) => tone === "ground"),
    about,
  ).toBe(false);
  const low = Math.max(
    ...picture.surfaces.map(({ outline }) => boundsOf(outline).bottom),
    ...labelsOf(picture)
      .filter(({ key }) => !key.startsWith("note "))
      .map((label) => boundsOf(lettersOf(label)).bottom),
  );
  for (const note of labelsOf(picture).filter(({ key }) => key.startsWith("note "))) {
    const box = boundsOf(lettersOf(note));
    expect(box.top, about).toBeGreaterThan(low);
    expect(box.bottom, about).toBeLessThan(49.5);
    expect(inkOf(note.parts[0]?.tone)).toBe("text");
  }
}

const ZERO: Numbers = [1, 9, 0];
const TWO: Numbers = [1, 9, 2];
const ran = [true, true] as const;
const waits = [true, false] as const;
const film: Readonly<Record<string, State>> = {
  start: { order: null, ran: [false, false], start: ZERO, compare: false },
  run: { order: null, ran: waits, start: ZERO, compare: false },
  copy: { order: FIRST, ran: waits, start: ZERO, compare: false },
  swap: { order: [0, 1, 3, 2, 4], ran: waits, start: ZERO, compare: false },
  again: { order: [0, 1, 3, 2, 4], ran, start: ZERO, compare: false },
  equal: { order: [0, 1, 3, 2, 4], ran, start: ZERO, compare: true },
  two: { order: [0, 1, 3, 2, 4], ran, start: TWO, compare: true },
  not: { order: [0, 1, 3, 2, 4], ran, start: TWO, compare: true },
  many: { order: [0, 1, 3, 2, 4], ran, start: TWO, compare: true },
  names: { order: [0, 1, 3, 2, 4], ran, start: null, compare: false },
  expression: { order: [0, 1, 3, 2, 4], ran, start: null, compare: false },
  takes: { order: [0, 1, 3, 2, 4], ran, start: null, compare: true },
  clear: { order: [0, 1, 3, 2, 4], ran: waits, start: null, compare: false },
  "to mixed": { order: [2, 0, 1, 3, 4], ran: waits, start: null, compare: false },
  mixed: { order: [2, 0, 3, 1, 4], ran: waits, start: null, compare: false },
  ran: { order: [2, 0, 3, 1, 4], ran, start: null, compare: false },
  same: { order: [2, 0, 3, 1, 4], ran, start: null, compare: true },
  fit: { order: [2, 0, 3, 1, 4], ran, start: null, compare: true },
  straight: { order: [2, 0, 3, 1, 4], ran, start: null, compare: true },
  "clear sums": { order: [2, 0, 3, 1, 4], ran: waits, start: null, compare: false },
  "to sums": { order: [1, 2, 0, 3, 4], ran: waits, start: null, compare: false },
  "sums order": { order: [1, 0, 2, 3, 4], ran: waits, start: null, compare: false },
  "sums ran": { order: [1, 0, 2, 3, 4], ran, start: null, compare: false },
  sums: { order: [1, 0, 2, 3, 4], ran, start: null, compare: true },
  form: { order: [1, 0, 2, 3, 4], ran, start: null, compare: true },
  "clear own": { order: [1, 0, 2, 3, 4], ran: waits, start: null, compare: false },
  "own order": { order: FIRST, ran: waits, start: null, compare: false },
  own: { order: FIRST, ran, start: null, compare: true },
  try: { order: FIRST, ran, start: null, compare: true },
};

describe("the picture", () => {
  it("has the right lines, values and wires at each rest of the film", () => {
    expect(Object.keys(film)).toEqual(FILM.names);
    for (const [name, state] of Object.entries(film)) {
      for (const k of both) {
        expectPicture(formsOf(at(name))[k], state, name, k);
      }
    }
  });

  it("has the right lines, values and wires for each order of the person", () => {
    for (const order of ORDERS) {
      const state: State = { order, ran, start: null, compare: true };
      for (const k of both) {
        expectPicture(formsOf(own(order))[k], state, order.join(), k);
      }
    }
  });

  it("belongs to the film until the last shot, and then to the person", () => {
    const shot = shotOf("try") - 0.5;
    formsOf({ ...own(MIXED), shot }).forEach((picture, k) => {
      const { labels, ...rest } = formsOf({ ...START, shot })[k] as Picture;
      expect({ ...picture, labels }).toEqual({ ...rest, labels });
      expect(picture.areas).toEqual([]);
    });
    for (let t = 0; t < scene.duration; t += 0.1) {
      const { params, controls } = scene.frame(t, {});
      const isOwn = (params as GraphParams).shot === shotOf("try");
      expect(controls.includes("order"), `${t}`).toBe(isOwn);
    }
  });

  it("runs the lines one after the other: the line, then its wires, then its value", () => {
    const runs = [
      ["start", "first", FIRST],
      ["swap", "other", WRONG],
      ["mixed", "other", MIXED],
      ["sums order", "other", SUMS],
      ["own order", "other", FIRST],
    ] as const;
    for (const [from, side, order] of runs) {
      const seen: string[] = [];
      const [shortest, longest] = [new Map<string, number>(), new Map<string, number>()];
      for (let k = 0; k <= 1; k += 0.005) {
        const picture = formsOf({ ...START, shot: shotOf(from) + k })[0];
        const parts = [
          ...LINES.filter(
            (line) => (surfaceOf(picture, `line ${side} ${line}`)?.light ?? 0) > 0.5,
          ).map((line) => `line ${line}`),
          ...picture.lines
            .filter(({ key }) => key.startsWith(`before ${side} `))
            .map(({ key }) => `wire ${key.at(-1)}`),
          ...LINES.filter(
            (line) => (surfaceOf(picture, `value ${side} ${line}`)?.strength ?? 0) > 0.5,
          ).map((line) => `value ${line}`),
        ];
        seen.push(...parts.filter((part) => !seen.includes(part)));
        // A value is there only after its wires have come to it.
        for (const { key, points } of picture.lines.filter((line) => line.key.includes(side))) {
          const box = boundsOf(points);
          const long = box.right - box.left + box.bottom - box.top;
          shortest.set(key, Math.min(long, shortest.get(key) ?? long));
          longest.set(key, Math.max(long, longest.get(key) ?? long));
          const value = surfaceOf(picture, key.replace(/^(before|reads)/, "value"));
          if ((value?.strength ?? 0) > 0.5) {
            const { left, right, top } = boundsOf(value?.outline ?? []);
            const [x, y] = points.at(-1) ?? [0, 0];
            expect(key.startsWith("before") ? y - top : x - right, key).toBeCloseTo(0, 6);
            expect(x).toBeGreaterThan(left);
          }
        }
      }
      for (const [key, long] of longest) {
        expect((shortest.get(key) ?? 0) / long, `${key} grows`).toBeLessThan(0.5);
      }
      const steps = order.flatMap((line) => [`line ${line}`, `wire ${line}`, `value ${line}`]);
      expect(
        seen.filter((part) => !part.startsWith("wire")),
        from,
      ).toEqual(steps.filter((part) => !part.startsWith("wire")));
      for (const line of order) {
        expect(seen.indexOf(`wire ${line}`)).toBeLessThan(seen.indexOf(`value ${line}`));
        expect(seen.indexOf(`wire ${line}`)).toBeGreaterThan(
          Math.max(-1, seen.indexOf(`value ${order[order.indexOf(line) - 1]}`)),
        );
      }
    }
  });

  it("moves one line up at a time, over the other lines", () => {
    const moves = [
      ["copy", "swap", 3],
      ["clear", "to mixed", 2],
      ["to mixed", "mixed", 3],
      ["clear sums", "to sums", 1],
      ["to sums", "sums order", 0],
      ["clear own", "own order", 0],
    ] as const;
    for (const [before, after, line] of moves) {
      for (const k of both) {
        let aside = 0;
        for (let part = 0.02; part < 1; part += 0.02) {
          const { moving, surfaces, labels } = formsOf({
            ...START,
            shot: shotOf(before) + part,
          })[k];
          expect(moving?.surfaces.map(({ key }) => key)).toEqual([`line other ${line}`]);
          expect(moving?.lines.map(({ key, tone }) => [key, tone])).toEqual([
            [`line other ${line}`, "ground"],
          ]);
          expect(moving?.labels.map(wordsOf)).toEqual([`${line + 1}`, TEXTS[line]]);
          const lefts = [...surfaces, ...(moving?.surfaces ?? [])]
            .filter(({ key }) => key.startsWith("line other "))
            .map(({ outline }) => boundsOf(outline).left);
          aside = Math.max(aside, Math.max(...lefts) - Math.min(...lefts));
          expect(surfaces.some(({ key }) => key === `line other ${line}`)).toBe(false);
          expect(labels.some(({ key }) => key === `code other ${line}`)).toBe(false);
        }
        // On its way, it goes a little to the side of the others.
        expect(aside).toBeGreaterThan(1);
      }
      expect(shotOf(after)).toBe(shotOf(before) + 1);
    }
  });

  it("puts a copy of the new graph on the first one, and all of it fits", () => {
    for (const k of both) {
      const { moving, ...still } = formsOf(at("fit"))[k];
      const over = {
        ...still,
        surfaces: moving?.surfaces ?? [],
        lines: moving?.lines ?? [],
        labels: moving?.labels ?? [],
      };
      const [values, others] = [FIRST, MIXED].map((order) => valuesOf(order, null));
      expect(over.labels).toHaveLength(8 + 3);
      for (const [key, { shows, reads }] of values ?? []) {
        const name = `copy value other ${key}`;
        expect(others?.get(key)?.shows).toBe(shows);
        const [copy, first] = [boxOf(over, name), boxOf(still, `value first ${key}`)];
        for (const side of ["left", "right", "top", "bottom"] as const) {
          expect(copy[side], name).toBeCloseTo(first[side], 6);
        }
        const texts = over.labels.filter((label) => label.key.startsWith(`${name} `));
        expect(texts.map(wordsOf), name).toEqual([shows]);
        expect(isInside(boundsOf(lettersOf(texts[0] as Label<Tone>)), copy), name).toBe(true);
        // A value that a line has made gets the color of the answer.
        const cream = surfaceOf(over, `fit value other ${key}`);
        expect([cream?.tone, cream?.strength], name).toEqual(
          reads === null && key.length === 1 && "abc".includes(key)
            ? [undefined, undefined]
            : ["answer", 1],
        );
      }
      for (const { key, points } of still.lines.filter((line) => /^\w+ first/.test(line.key))) {
        const copy = over.lines.find(
          (line) => line.key === `copy ${key.replace("first", "other")}`,
        );
        for (const [i, [x, y]] of points.entries()) {
          expect(copy?.points[i]?.[0], key).toBeCloseTo(x, 6);
          expect(copy?.points[i]?.[1], key).toBeCloseTo(y, 6);
        }
      }
      expect(over.lines).toHaveLength(8);
      // It starts on the new graph, in its color.
      const start = formsOf({ ...START, shot: shotOf("same") + 0.2 })[k];
      const [from, copy] = ["value other 0", "copy value other 0"].map((key) => boxOf(start, key));
      expect((from?.left ?? 0) - (copy?.left ?? 0)).toBeGreaterThan(0);
      expect((from?.left ?? 0) - (copy?.left ?? 0)).toBeLessThan(6);
      expect(start.moving?.surfaces.some(({ key }) => key.startsWith("fit "))).toBe(false);
      // Then it goes away slowly.
      const goes = formsOf({ ...START, shot: shotOf("fit") + 0.5 })[k];
      const half = goes.moving?.surfaces.find(({ key }) => key === "copy value other 0");
      expect(half?.strength).toBeCloseTo(0.5, 6);
    }
  });

  it("has a box around a name only if the name is there", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const { key, tone, strength } of picture.surfaces) {
          if (tone === "answer") {
            const value = surfaceOf(picture, key.replace("name", "value"));
            expect(strength, `${shot}: ${key}`).toBeLessThan((value?.strength ?? 0) + 1e-9);
          }
        }
      }
    }
  });

  it("has no box on another box, and no wire over another wire", () => {
    for (const p of [...FILM.names.map(at), ...ORDERS.map(own)]) {
      for (const picture of formsOf(p)) {
        const boxes = picture.surfaces.map(({ key }) => ({ key, ...boxOf(picture, key) }));
        for (const [i, a] of boxes.entries()) {
          for (const b of boxes.slice(i + 1)) {
            const isApart =
              a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top;
            expect(isApart, `${p.shot}, ${p.order}: ${a.key} on ${b.key}`).toBe(true);
          }
        }
        for (const [i, a] of picture.lines.entries()) {
          expect(a.width).toBeLessThan(1);
          for (const b of picture.lines.slice(i + 1)) {
            // Two wires from the same value have the same start, and can go the same way.
            const isShared = a.points[0]?.join() === b.points[0]?.join();
            expect(isShared || !crosses(a.points, b.points), `${p.order}: ${a.key}, ${b.key}`).toBe(
              true,
            );
          }
        }
      }
    }
  });

  it("has clear texts at each rest", () => {
    for (const p of [...FILM.names.map(at), ...ORDERS.map(own)]) {
      for (const k of both) {
        for (const { key, size, strength } of labelsOf(formsOf(p)[k])) {
          expect(strength, key).toBe(1);
          const least = key.startsWith("number ")
            ? [3.2, 2.6]
            : /^(code|value) /.test(key)
              ? [4.2, 3.5]
              : [3.5, 3.1];
          expect(size, key).toBeGreaterThanOrEqual(least[k] ?? 0);
        }
      }
    }
  });

  it("has cream only for what is equal in both orders", () => {
    for (const p of [...FILM.names.map(at), ...ORDERS.map(own)]) {
      for (const picture of formsOf(p)) {
        const cream = [
          ...picture.surfaces.filter(({ tone }) => tone === "answer").map(({ key }) => key),
          ...picture.lines.filter(({ tone }) => inkOf(tone) === "answer").map(({ key }) => key),
        ];
        expect(cream.every((key) => key.startsWith("name "))).toBe(true);
        expect(
          labelsOf(picture).some(({ parts }) => parts.some(({ tone }) => inkOf(tone) === "answer")),
        ).toBe(false);
      }
    }
    expect(tones).toEqual({
      first: "sym-1",
      other: "sym-2",
      answer: "sym-3",
      start: "ghost",
      wire: "axis",
      text: "fg",
      dark: "dark",
      ground: "bg",
    });
  });

  const params: fc.Arbitrary<GraphParams> = fc.oneof(
    between(0, shotOf("try")).map((shot) => ({ ...START, shot })),
    fc.constantFrom(...ORDERS).map(own),
  );
  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p);
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  it("has no text on another text at any moment", () => {
    const moments = Array.from({ length: shotOf("try") * 20 + 1 }, (_, i) => ({
      ...START,
      shot: i / 20,
    }));
    for (const p of [...moments, ...ORDERS.map(own)]) {
      for (const picture of formsOf(p)) {
        expect(textsOnTexts(picture), `${p.shot}, ${p.order}`).toEqual([]);
      }
    }
  });

  it.each(both)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"))).toEqual([]);
  });
});

describe("the clicks", () => {
  it("move a line up by one place", () => {
    for (const order of ORDERS) {
      for (const picture of formsOf(own(order))) {
        const { areas } = picture;
        expect(areas.map(({ label }) => label)).toEqual(
          order.slice(1).map((line) => `Move the line ${TEXTS[line]} up`),
        );
        areas.forEach(({ set, corners, tabStop, pressed }, i) => {
          const [above, line] = [order[i], order[i + 1]];
          const goal = [...order.slice(0, i), line, above, ...order.slice(i + 2)];
          expect(ORDERS[set.order ?? -1]).toEqual(goal);
          expect(movedUp(order, i + 1)).toEqual(goal);
          expect([tabStop, pressed]).toEqual([true, undefined]);
          const [area, box] = [boundsOf(corners), boxOf(picture, `line other ${line}`)];
          for (const side of ["left", "right", "top", "bottom"] as const) {
            expect(area[side]).toBeCloseTo(box[side], 6);
          }
        });
        expect(areasOnAreas(areas)).toEqual([]);
      }
    }
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        expect(picture.areas.length > 0).toBe(name === "try");
      }
    }
    expect(scene.controls.find(({ key }) => key === "order")).toMatchObject({ min: 0, max: 119 });
  });
});

describe("the words", () => {
  const says: Readonly<Record<string, readonly [captions: readonly string[], note: string]>> = {
    start: [
      ["Five lines of code, three registers."],
      "Each line changes one register. The registers start with 1, 9 and 0.",
    ],
    run: [
      ["Run them: r1 ends with 126."],
      "Each line makes a box. Its wires show the values that the line reads.",
    ],
    copy: [["A compiler swaps lines 3 and 4."], ""],
    swap: [["A compiler swaps lines 3 and 4."], ""],
    again: [["The same test gives the same result."], ""],
    equal: [
      ["The same test gives the same result."],
      "All three registers end with the same numbers in both orders.",
    ],
    two: [
      ["But r3 was 0. Now it starts with 2."],
      "0 × 2 is 0. So the first test could not see the swap.",
    ],
    not: [
      ["Now r1 and r2 are not the same."],
      "In the first order, r1 is 70. In the new order, it is 98.",
    ],
    many: [
      ["Nobody can test all numbers."],
      "Three registers of 32 bits can start in 79 billion billion billion ways.",
    ],
    names: [
      ["So put names in their place."],
      "a, b and c stand for any number. Boxes with their wires are a graph.",
    ],
    expression: [
      ["Each box is part of an expression."],
      "On the left, r1 ends with (a + b + 4) × (b − c × 2).",
    ],
    takes: [
      ["On the right, r2 takes c, not c × 2."],
      "So on the right, r1 ends with (a + b + 4) × (b − c).",
    ],
    clear: [["Now the order is 3, 1, 4, 2, 5."], ""],
    "to mixed": [["Now the order is 3, 1, 4, 2, 5."], ""],
    mixed: [["Now the order is 3, 1, 4, 2, 5.", "Do all registers end the same?"], ""],
    ran: [["Run it, and compare the graphs."], ""],
    same: [
      ["Both graphs are the same."],
      "The lines come in another order, but each one reads the same values.",
    ],
    fit: [["All signs and wires fit."], ""],
    straight: [
      ["So they are equal for all numbers."],
      "This is for straight code: no jumps, no memory, and no line that can fail.",
    ],
    "clear sums": [["Now the order is 2, 1, 3, 4, 5."], ""],
    "to sums": [["Now the order is 2, 1, 3, 4, 5."], ""],
    "sums order": [["Now the order is 2, 1, 3, 4, 5."], ""],
    "sums ran": [["Now the order is 2, 1, 3, 4, 5."], ""],
    sums: [
      ["This is another graph."],
      "On the right, the 4 comes first: a + 4 + b. On the left, it is a + b + 4.",
    ],
    form: [
      ["But the values are still the same."],
      "The check never says yes to a wrong order, but it says no to some good ones.",
    ],
    "clear own": [["Click a line on the right."], ""],
    "own order": [["Click a line on the right."], ""],
    own: [["Click a line on the right."], ""],
    try: [["Click a line on the right."], "It goes up by one place, and the new order runs again."],
  };

  it("stand at the right picture, also while it is on its way", () => {
    expect(Object.keys(says)).toEqual(FILM.names);
    for (const [name, [, note]] of Object.entries(says)) {
      for (const picture of formsOf(at(name))) {
        const texts = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        expect(texts.map(wordsOf).join(" "), name).toBe(note);
      }
    }
    // The words of a shot start with the motion to it, and stay until the next motion.
    const heard = new Map<string, Set<string>>();
    for (let t = 0; t < scene.duration; t += 0.1) {
      const { params, caption } = scene.frame(t, {});
      const name = FILM.names[Math.ceil((params as GraphParams).shot)] ?? "?";
      heard.set(name, (heard.get(name) ?? new Set()).add(caption));
    }
    expect([...heard].map(([name, captions]) => [name, ...captions])).toEqual(
      Object.entries(says).map(([name, [captions]]) => [name, ...captions]),
    );
  });

  it("have the numbers and the expressions of the example", () => {
    const words = (name: string): string => `${says[name]?.[0].join(" ")} ${says[name]?.[1]}`;
    const wrong: Order = [0, 1, 3, 2, 4];
    expect(finalNumbers(FIRST, ZERO)).toEqual(finalNumbers(wrong, ZERO));
    expect(words("run")).toContain(`r1 ends with ${finalNumbers(FIRST, ZERO).r1}`);
    const [left, right] = [FIRST, wrong].map((order) => finalNumbers(order, TWO));
    expect(words("not")).toContain(`r1 is ${left?.r1}. In the new order, it is ${right?.r1}`);
    expect([left?.r2 === right?.r2, left?.r3 === right?.r3]).toEqual([false, true]);
    // The notes have no parentheses where a sum goes from left to right.
    const short = (text: string | undefined): string =>
      (text ?? "").slice(1, -1).replace("((a + b) + 4)", "(a + b + 4)").replace("(c × 2)", "c × 2");
    expect(words("expression")).toContain(`r1 ends with ${short(finalTexts(FIRST).r1)}.`);
    expect(words("takes")).toContain(`r1 ends with ${short(finalTexts(wrong).r1)}.`);
    expect(finalTexts([1, 0, 2, 3, 4]).r1).toContain("((a + 4) + b)");
    expect(words("many")).toContain(`${Math.floor((2 ** 32) ** 3 / 1e27)} billion billion billion`);
  });

  it("name the orders that the picture shows", () => {
    for (const [name, order] of [
      ["mixed", MIXED],
      ["sums order", SUMS],
    ] as const) {
      const words = order.map((line) => line + 1).join(", ");
      expect(says[name]?.[0]).toContain(`Now the order is ${words}.`);
      expect(film[name]?.order).toEqual(order);
    }
  });

  it("stand long enough for a person who reads the caption and the note", () => {
    const rests = new Map<string, number>();
    for (let t = 0; t < scene.duration; t += 0.05) {
      const { shot } = scene.frame(t, {}).params as GraphParams;
      if (Number.isInteger(shot)) {
        const name = FILM.names[shot] ?? "?";
        rests.set(name, (rests.get(name) ?? 0) + 0.05);
      }
    }
    for (const [name, [captions, note]] of Object.entries(says)) {
      if (note !== "") {
        const letters = (captions.at(-1) ?? "").length + note.length;
        expect(letters / (rests.get(name) ?? 0), name).toBeLessThan(25);
      }
    }
  });

  it("have the right answer to the question", () => {
    expect(sameTexts([2, 0, 3, 1, 4])).toBe(true);
    expect(scene.controls.find(({ key }) => key === "guess")).toMatchObject({
      label: "Do all registers end the same?",
      options: ["Yes", "No"],
    });
    const replies = [
      "Both graphs are the same.",
      "Right: both graphs are the same.",
      "They do: both graphs are the same.",
    ];
    replies.forEach((reply, guess) => {
      expect(model({ ...START, guess }).guess).toBe([null, "yes", "no"][guess]);
      expect(captionsOf(scene, "order", guess === 0 ? {} : { guess })).toEqual([
        "Now the order is 3, 1, 4, 2, 5.",
        "Do all registers end the same?",
        "Run it, and compare the graphs.",
        reply,
        "All signs and wires fit.",
        "So they are equal for all numbers.",
      ]);
    });
    const heard = new Set([...replies, ...Object.values(says).flatMap(([captions]) => captions)]);
    for (const order of ORDERS) {
      const { caption } = scene.frame(scene.duration, own(order));
      heard.add(caption);
      const wrong = wrongIn(order);
      const expected =
        order === FIRST || numberOf(order) === 0
          ? "Click a line on the right."
          : sameTexts(order)
            ? "The same graph: always equal."
            : wrong.length === 0
              ? "Another graph, but equal values."
              : `${wrong.join(" and ")} ${wrong.length === 1 ? "is" : "are"} not always the same.`;
      expect(caption, order.join()).toBe(expected);
      const [left, right] = [FIRST, order].map((one) => finalNumbers(one, TWO).r1);
      for (const picture of formsOf(own(order))) {
        const note = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        expect(note.map(wordsOf).join(" ")).toBe(
          numberOf(order) === 0
            ? "It goes up by one place, and the new order runs again."
            : sameTexts(order)
              ? "Each line reads the same values in both orders."
              : wrong.length === 0
                ? "The order of a sum does not matter, but the check cannot see this."
                : `With 1, 9 and 2, r1 is ${left} on the left, and ${right} on the right.`,
        );
        // This test finds each wrong order.
        expect(left === right).toBe(wrong.length === 0);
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
  it("has names for the steps", () => {
    expect(scene.steps.map(({ title }) => title)).toEqual([
      "One run",
      "One test",
      "Names, not numbers",
      "Another order again",
      "What the check cannot see",
      "Your order",
    ]);
  });

  it("rests at each shot with a finished picture", () => {
    const all = new Set<string>();
    for (let t = 0.1; t < scene.duration; t += 0.1) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as GraphParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(FILM.names[now] ?? "?");
      }
    }
    // The other shots are on the way of a longer motion.
    const onTheWay = ["copy", "again", "clear", "to mixed", "ran"];
    const more = ["clear sums", "to sums", "sums ran", "clear own", "own order"];
    expect(FILM.names.filter((name) => !all.has(name))).toEqual([...onTheWay, ...more]);
  });
});
