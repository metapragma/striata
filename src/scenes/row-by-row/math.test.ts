import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Label } from "../../math/drawing";
import { wordsOf } from "../../math/drawing";
import { between } from "../../test/arbitraries";
import { areasOnAreas, boundsOf } from "../../test/area";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, model, type PipelineParams, shotOf, type Tone } from "./math";
import { FILM } from "./math/film";
import {
  answerOf,
  answersAt,
  CONDITIONS,
  FIRST,
  FLIES,
  jobsOf,
  MOST,
  movesOf,
  ORDERS,
  type Order,
  pilotOf,
} from "./math/plan";
import { scene } from "./scene";

const START: PipelineParams = { shot: 0, says: 0, clock: FIRST, condition: 0, sort: 1 };
const at = (shot: string): PipelineParams => ({ ...START, shot: shotOf(shot) });
const own = (condition: number, sort: number, clock: number): PipelineParams => ({
  ...at("try"),
  condition,
  sort,
  clock,
});
type Picture = Drawing<Tone>;
const formsOf = (p: PipelineParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

/** The table, written a second time. */
const TABLE = [
  [10, "OS1", "Mon", "Ada"],
  [10, "OS2", "Fri", "Ada"],
  [20, "LM7", "Mon", "Bo"],
  [40, "OS1", "Fri", "Dara"],
  [50, "KV3", "Tue", "Eli"],
  [50, "KV4", "Fri", "Eli"],
] as const;
type Row = (typeof TABLE)[number];
const WORDS = ["day = Fri", "day = Mon", "code = KV4"] as const;
const passes = (words: string, [, code, day]: Row): boolean => {
  const [column, , value] = words.split(" ");
  expect(["day", "code"]).toContain(column);
  return (column === "day" ? day : code) === value;
};

/**
 * The plan by a second way, as a program that runs. Each operation writes a line when it works on a row.
 * Row by row: each operation asks the one before it for the next row, so nothing runs before somebody
 * asks. Operation by operation: each operation gives a full list to the next one.
 */
interface Run {
  /** The work, in its order: the operation and the number of the row. */
  readonly work: readonly string[];
  /** For each answer in its order: the row, and how much work was done when it came out. */
  readonly answers: readonly (readonly [row: number, move: number])[];
}
const byCode = (a: Row, b: Row): number => a[1].localeCompare(b[1]);
function run(words: string, hasSort: boolean, order: Order): Run {
  const work: string[] = [];
  const did = (operation: string, row: Row): void => {
    work.push(`${operation} ${TABLE.indexOf(row)}`);
  };
  const answers: (readonly [number, number])[] = [];
  const out = (row: Row): void => {
    answers.push([TABLE.indexOf(row), work.length]);
  };
  if (order === "by row") {
    function* where(input: Iterable<Row>) {
      for (const row of input) {
        did("where", row);
        if (passes(words, row)) {
          yield row;
        }
      }
    }
    function* join(input: Iterable<Row>) {
      for (const row of input) {
        did("join", row);
        yield row;
      }
    }
    function* sort(input: Iterable<Row>) {
      const all: Row[] = [];
      for (const row of input) {
        did("sort", row);
        all.push(row);
      }
      yield* all.sort(byCode);
    }
    const joined = join(where(TABLE));
    for (const row of hasSort ? sort(joined) : joined) {
      out(row);
    }
    // The rows after the last answer are tested too, before the plan knows that it has all answers.
    return { work, answers };
  }
  const passed: Row[] = [];
  for (const row of TABLE) {
    did("where", row);
    if (passes(words, row)) {
      passed.push(row);
    }
  }
  for (const row of passed) {
    did("join", row);
    if (!hasSort) {
      out(row);
    }
  }
  if (hasSort) {
    for (const row of passed) {
      did("sort", row);
    }
    for (const row of [...passed].sort(byCode)) {
      out(row);
    }
  }
  return { work, answers };
}

const everyPlan = [0, 1, 2].flatMap((condition) =>
  [0, 1].map((sort) => ({ condition, sort, words: WORDS[condition] ?? "" })),
);
const planOf = ({ condition, sort }: { readonly condition: number; readonly sort: number }) => ({
  condition,
  sort: sort === 1,
});
/** Each plan at each move of its clock. */
const everyState = everyPlan.flatMap((plan) => {
  const moves = run(plan.words, plan.sort === 1, "by row").work.length;
  return Array.from({ length: moves }, (_, i) => ({ ...plan, clock: i + 1, moves }));
});

describe("the plan", () => {
  it("has the same tables", () => {
    expect(FLIES.map((flight) => [flight.id, flight.code, flight.day, pilotOf(flight)])).toEqual(
      TABLE,
    );
    expect(CONDITIONS.map(({ words }) => words)).toEqual(WORDS);
    expect(ORDERS).toEqual(["by operation", "by row"]);
  });

  it("does the same work in the same order as a program that runs", () => {
    for (const plan of everyPlan) {
      for (const order of ORDERS) {
        const { work, answers } = run(plan.words, plan.sort === 1, order);
        const jobs = jobsOf(planOf(plan), order).map(({ row, operation }) => `${operation} ${row}`);
        expect(jobs, `${plan.words} ${plan.sort} ${order}`).toEqual(work);
        expect(movesOf(planOf(plan))).toBe(work.length);
        expect(answersAt(planOf(plan), order)).toEqual(answers.map(([, move]) => move));
        expect(answerOf(planOf(plan))).toEqual(answers.map(([row]) => row));
      }
    }
  });

  it("has the same jobs in both orders, and gives no answer later row by row", () => {
    for (const plan of everyPlan) {
      const [pile, row] = ORDERS.map((order) => run(plan.words, plan.sort === 1, order));
      expect(row?.work.toSorted()).toEqual(pile?.work.toSorted());
      for (const [i, [, move]] of (row?.answers ?? []).entries()) {
        expect(move).toBeLessThanOrEqual(pile?.answers[i]?.[1] ?? 0);
      }
    }
  });

  it("has the moves of the example", () => {
    const moves = (words: string, sort: boolean, order: Order) =>
      run(words, sort, order).answers.map(([, move]) => move);
    expect(moves("day = Fri", false, "by operation")).toEqual([7, 8, 9]);
    expect(moves("day = Fri", false, "by row")).toEqual([3, 6, 9]);
    expect(moves("day = Fri", true, "by row")).toEqual([12, 12, 12]);
    expect(Math.max(...everyState.map(({ moves: all }) => all))).toBe(MOST);
  });
});

/** The lanes of the picture, from left to right. */
const LANES = ["flies", "where", "join", "sort"];
/** The lane of each row: the last operation that has worked on it. */
const lanesAfter = (work: readonly string[], clock: number): readonly string[] =>
  TABLE.map((_, row) => {
    const last = work.slice(0, clock).findLast((job) => job.endsWith(` ${row}`));
    return last?.split(" ")[0] ?? "flies";
  });
/** The lane in which each card lies. A card must lie in one lane completely. */
function lanesIn(picture: Picture, order: Order, sorted: boolean): readonly string[] {
  const lanes = LANES.filter((lane) => lane !== "sort" || sorted).map(
    (lane) => [lane, boxOf(picture, `lane ${lane} ${order}`)] as const,
  );
  return TABLE.map((_, row) => {
    const card = cardOf(picture, row, order);
    const found = lanes.filter(
      ([, lane]) =>
        card.left >= lane.left - 1e-9 &&
        card.right <= lane.right + 1e-9 &&
        card.top >= lane.top - 1e-9 &&
        card.bottom <= lane.bottom + 1e-9,
    );
    expect(found).toHaveLength(1);
    return found[0]?.[0] ?? "?";
  });
}
/** A card is in its own color, or in the color of an answer. */
function cardOf(picture: Picture, row: number, order: Order) {
  const keys = [`card ${row} ${order}`, `card ${row} ${order} answer`];
  const all = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])];
  const key = keys.find((one) => all.some((s) => s.key === one && s.strength > 0)) ?? "?";
  return { ...boxOf(picture, key), isAnswer: key.endsWith("answer") };
}
/** The edges of a text: of its letters, and of the space for the large ones. */
function boundsIn(picture: Picture, key: string) {
  const text = labelsOf(picture).find((one) => one.key === key);
  if (text === undefined) {
    throw new Error(`The picture has no text "${key}".`);
  }
  return boundsOf(lettersOf(text));
}
const lightOf = (picture: Picture, key: string): number =>
  picture.surfaces.find((surface) => surface.key === key)?.light ?? Number.NaN;

/** What a picture must show after some moves of a plan. */
function expectPicture(
  picture: Picture,
  { words, sort, clock }: { readonly words: string; readonly sort: number; readonly clock: number },
  about: string,
): void {
  for (const order of ORDERS) {
    const { work, answers } = run(words, sort === 1, order);
    const lanes = lanesAfter(work, clock);
    expect(lanesIn(picture, order, sort === 1), `${about} ${order}`).toEqual(lanes);
    const given = answers.filter(([, move]) => move <= clock).map(([row]) => row);
    for (const [row, [id, code, day, name]] of TABLE.entries()) {
      const card = cardOf(picture, row, order);
      expect(card.isAnswer, `${about} ${order} ${row}`).toBe(given.includes(row));
      const isNamed = ["join", "sort"].includes(lanes[row] ?? "");
      const text = (part: string) => textOf(picture, `${part} ${row} ${order}`);
      expect([text("id"), text("name"), text("code"), text("day")]).toEqual(
        isNamed ? [undefined, name, code, undefined] : [`${id}`, undefined, code, day],
      );
      expect(strengthOf(picture, `pilot ${row} ${order}`)).toBe(isNamed ? 1 : 0);
      if (!card.isAnswer) {
        const isOut = lanes[row] === "where" && !passes(words, TABLE[row] as Row);
        expect(lightOf(picture, `card ${row} ${order}`)).toBe(isOut ? 0 : 1);
      }
    }
    // The answers stand in the order in which they come out.
    const tops = given.map((row) => cardOf(picture, row, order).top);
    expect(tops).toEqual(tops.toSorted((a, b) => a - b));
    expect(new Set(tops).size).toBe(tops.length);
    // Each other row stays at its height in the table.
    if (sort === 0 || given.length === 0) {
      const heights = TABLE.map((_, row) => cardOf(picture, row, order).top);
      const pitch = (heights[1] ?? 0) - (heights[0] ?? 0);
      expect(pitch).toBeGreaterThan(4);
      for (const [i, top] of heights.entries()) {
        expect(top).toBeCloseTo((heights[0] ?? 0) + i * pitch, 9);
      }
    }
    // The clock: a cell for each move, and cream for the moves that have given an answer.
    const cells = Array.from({ length: MOST + 1 }, (_, i) => i + 1).filter(
      (n) => textOf(picture, `move ${n} ${order}`) !== undefined,
    );
    expect(cells).toEqual(work.map((_, i) => i + 1));
    const cream = cells.filter((n) => strengthOf(picture, `cell ${n} ${order} answer`) === 1);
    expect(cream, `${about} ${order}`).toEqual([
      ...new Set(answers.map(([, n]) => n).filter((n) => n <= clock)),
    ]);
    for (const n of cells) {
      expect(textOf(picture, `move ${n} ${order}`)).toBe(`${n}`);
    }
    // One card and one cell have a line around them: the work of the last move.
    const lines = picture.lines.filter(({ key }) => key.endsWith(` ${order}`) && key !== "end");
    const now = work[clock - 1]?.split(" ")[1];
    expect(lines.map(({ key }) => key).toSorted()).toEqual(
      clock === 0 ? [] : [`cell ${clock} ${order}`, `now ${now} ${order}`],
    );
  }
}

const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<PipelineParams> = fc.oneof(
  film,
  fc.constantFrom(...everyState).map(({ condition, sort, clock }) => own(condition, sort, clock)),
);

describe("the picture", () => {
  it("has each row where the program has it, for each plan and each move", () => {
    for (const state of everyState) {
      for (const picture of formsOf(own(state.condition, state.sort, state.clock))) {
        expectPicture(picture, state, `${state.words} ${state.sort} move ${state.clock}`);
      }
    }
  });

  it("has the last move for a clock after the last move", () => {
    for (const { condition, sort } of everyPlan) {
      const moves = movesOf(planOf({ condition, sort }));
      expect(model(own(condition, sort, MOST)).drawing).toEqual(
        model(own(condition, sort, moves)).drawing,
      );
    }
  });

  /** The clock of the film at each rest: how many moves are done, and if the plan has a sort. */
  const rests: Readonly<Record<string, readonly [clock: number, sort: number]>> = {
    three: [3, 0],
    six: [6, 0],
    store: [6, 0],
    seven: [7, 0],
    nine: [9, 0],
    pipe: [9, 0],
    again: [0, 0],
    sort: [0, 1],
    when: [0, 1],
    said: [0, 1],
    four: [4, 1],
    eight: [8, 1],
    eleven: [11, 1],
    twelve: [12, 1],
    ends: [12, 1],
    need: [12, 1],
    try: [6, 1],
    orders: [0, 0],
    unit: [0, 0],
  };
  it("has the right move at each rest of the film", () => {
    expect([...Object.keys(rests), "plan"].toSorted()).toEqual(FILM.names.toSorted());
    for (const [name, [clock, sort]] of Object.entries(rests)) {
      for (const picture of formsOf(at(name))) {
        expectPicture(picture, { words: "day = Fri", sort, clock }, name);
      }
    }
    // At the start, there is no clock yet.
    for (const picture of formsOf(at("plan"))) {
      expect(lanesIn(picture, "by row", false)).toEqual(TABLE.map(() => "flies"));
      expect(textOf(picture, "move 1 by row")).toBeUndefined();
    }
  });

  it("names the lanes, the condition, and the columns of the table", () => {
    for (const { condition, sort, words } of everyPlan) {
      const [wide, tall] = formsOf(own(condition, sort, 1));
      for (const [picture, orders] of [
        [wide, ORDERS],
        [tall, ["by operation"]],
      ] as const) {
        for (const order of orders) {
          const heads = LANES.map((lane) => textOf(picture, `head ${lane} ${order}`));
          const does = LANES.map((lane) => textOf(picture, `words ${lane} ${order}`));
          expect(heads).toEqual(["flies", "where", "join", sort === 1 ? "sort" : undefined]);
          expect(does).toEqual([undefined, words, "by id", sort === 1 ? "by code" : undefined]);
          for (const lane of LANES.slice(0, sort === 1 ? 4 : 3)) {
            const head = labelsOf(picture).find(({ key }) => key === `head ${lane} ${order}`);
            const box = boxOf(picture, `lane ${lane} ${order}`);
            expect(head?.at[0]).toBeGreaterThan(box.left);
            expect(head?.at[0]).toBeLessThan(box.left + 1);
          }
          const first = labelsOf(formsOf(at("plan"))[picture === wide ? 0 : 1]);
          for (const [column, part] of [
            ["id", "id"],
            ["code", "code"],
            ["day", "day"],
          ] as const) {
            const name = labelsOf(picture).find(({ key }) => key === `column ${column} ${order}`);
            if (sort === 1) {
              // There is no room for these names beside the words of the next lane.
              expect(name).toBeUndefined();
              continue;
            }
            const cell = first.find(({ key }) => key === `${part} 0 ${order}`);
            expect(name === undefined ? "" : wordsOf(name)).toBe(column);
            expect(Math.abs((name?.at[0] ?? 99) - (cell?.at[0] ?? 0))).toBeLessThan(0.5);
          }
        }
      }
      for (const picture of [wide, tall]) {
        expect(textOf(picture, "order by operation")).toBe("operation by operation");
        expect(textOf(picture, "order by row")).toBe("row by row");
      }
      expect(["by operation", "by row"].map((o) => textOf(wide, `clock ${o}`))).toEqual([
        "operation by operation",
        "row by row",
      ]);
      expect(["by operation", "by row"].map((o) => textOf(tall, `clock ${o}`))).toEqual([
        "by operation",
        "by row",
      ]);
    }
  });

  it("has the two orders and their lines of the clock in the same order, each beside its name", () => {
    for (const picture of formsOf(at("nine"))) {
      for (const order of ORDERS) {
        const [name, words] = ["order", "clock"].map((part) =>
          boundsIn(picture, `${part} ${order}`),
        );
        const [lane, cell] = [`lane flies ${order}`, `cell 1 ${order}`].map((key) =>
          boxOf(picture, key),
        );
        // The name of an order stands above its lanes, and close to them.
        expect(Math.abs((name?.left ?? 99) - (lane?.left ?? 0))).toBeLessThan(1);
        expect((lane?.top ?? 99) - (name?.bottom ?? 0)).toBeGreaterThan(0);
        expect((lane?.top ?? 99) - (name?.bottom ?? 0)).toBeLessThan(13);
        // The name of a line of the clock stands at the left of its cells, at the same height.
        expect(words?.right).toBeLessThan(cell?.left ?? -99);
        expect(words?.top).toBeGreaterThan(cell?.top ?? 99);
        expect(words?.bottom).toBeLessThan(cell?.bottom ?? -99);
      }
      const [a, b] = ORDERS.map((order) => boxOf(picture, `lane flies ${order}`));
      expect((b?.left ?? 0) > (a?.right ?? 99) || (b?.top ?? 0) > (a?.bottom ?? 99)).toBe(true);
      const [c, d] = ORDERS.map((order) => boxOf(picture, `cell 1 ${order}`));
      expect(d?.top).toBeGreaterThan(c?.bottom ?? 99);
      expect(d?.left).toBe(c?.left);
    }
  });

  it("shows the order that the words speak about", () => {
    const only: Readonly<Record<string, Order>> = {
      three: "by row",
      six: "by operation",
      store: "by operation",
      seven: "by operation",
      pipe: "by row",
      four: "by row",
      eight: "by row",
      ends: "by row",
      need: "by row",
    };
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        const bright = ORDERS.filter((order) =>
          labelsOf(picture)
            .filter(({ key }) => key === `order ${order}` || key === `clock ${order}`)
            .every(({ parts }) =>
              parts.every(({ tone }) => typeof tone === "object" && tone.k === 1),
            ),
        );
        const one = only[name];
        expect(bright, name).toEqual(one === undefined ? ORDERS : [one]);
      }
    }
  });

  it("never moves a row back while the clock runs, and moves one row of an order at a time", () => {
    for (const [first, last] of [
      [shotOf("orders"), shotOf("nine")],
      [shotOf("said"), shotOf("twelve")],
    ] as const) {
      for (const order of ORDERS) {
        let before: readonly number[] | null = null;
        for (let shot = first; shot <= last; shot += 0.01) {
          const picture = model({ ...START, shot }).drawing;
          const now = TABLE.map((_, row) => cardOf(picture, row, order).left);
          const moved = now.filter((left, i) => Math.abs(left - (before?.[i] ?? left)) > 1e-6);
          expect(now.every((left, i) => left >= (before?.[i] ?? left) - 1e-9)).toBe(true);
          // In one small step of the time, the clock can go over the end of a move.
          expect(moved.length).toBeLessThanOrEqual(2);
          before = now;
        }
      }
    }
  });

  it("turns the sorted rows only at the end: first the first answer, over the others", () => {
    let over = 0;
    for (let shot = shotOf("eight"); shot <= shotOf("twelve"); shot += 0.01) {
      for (const [k, picture] of formsOf({ ...START, shot }).entries()) {
        const [start, end] = [at("sort"), at("twelve")].map((p) => formsOf(p)[k] as Picture);
        for (const order of ORDERS) {
          const wayOf = (row: number): number => {
            const [from, now, to] = [start, picture, end].map((one) =>
              one === undefined ? 0 : cardOf(one, row, order).top,
            ) as [number, number, number];
            return (now - from) / (to - from);
          };
          const [first, second, third] = [wayOf(5), wayOf(3), wayOf(1)];
          if (first > 0) {
            // The last row comes into the lane first.
            expect(shot).toBeGreaterThan(shotOf("eleven") + 0.35);
            const lane = boxOf(picture, `lane sort ${order}`);
            expect(cardOf(picture, 5, order).left).toBeGreaterThanOrEqual(lane.left);
          }
          if (second > 0 || third > 0) {
            expect(first).toBeCloseTo(1, 9);
            expect(cardOf(picture, 5, order).isAnswer).toBe(true);
          }
          const isOver = [5, 3].filter((_, i) => {
            const way = [first, second][i] ?? 0;
            return way > 0 && way < 1;
          });
          const moving = picture.moving?.surfaces.map(({ key }) => key) ?? [];
          for (const row of [1, 3, 5]) {
            expect(moving.includes(`pilot ${row} ${order}`)).toBe(isOver.includes(row));
          }
          over += isOver.length;
        }
      }
    }
    expect(over).toBeGreaterThan(0);
  });

  it("has a line behind the sort when the scene speaks about the end of the pipeline", () => {
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        const ends = picture.lines.filter(({ key }) => key === "end");
        expect(ends.length, name).toBe(["ends", "need"].includes(name) ? 1 : 0);
        for (const [x, y] of ends.flatMap(({ points }) => points)) {
          const lane = boxOf(picture, "lane sort by row");
          expect(x).toBeGreaterThan(lane.right);
          expect(x).toBeLessThan(lane.right + 2);
          expect(Math.min(Math.abs(y - lane.top), Math.abs(y - lane.bottom))).toBeLessThan(1e-9);
        }
      }
    }
  });

  it("has the cards on the lanes, the pilots on the cards, and each text on its part", () => {
    for (const { condition, sort, clock } of everyState) {
      for (const picture of formsOf(own(condition, sort, clock))) {
        const keys = picture.surfaces.map(({ key }) => key);
        const lastLane = Math.max(...keys.map((key, i) => (key.startsWith("lane ") ? i : -1)));
        expect(lastLane).toBeLessThan(keys.findIndex((key) => key.startsWith("card ")));
        for (const order of ORDERS) {
          for (const row of TABLE.keys()) {
            const card = cardOf(picture, row, order);
            const isIn = (part: string, box: { readonly left: number; readonly right: number }) => {
              const text = boundsIn(picture, `${part} ${row} ${order}`);
              expect(text.left, part).toBeGreaterThan(box.left);
              expect(text.right, part).toBeLessThan(box.right);
              expect(text.top, part).toBeGreaterThan(card.top);
              expect(text.bottom, part).toBeLessThan(card.bottom);
            };
            if (strengthOf(picture, `pilot ${row} ${order}`) === 0) {
              for (const part of ["id", "code", "day"]) {
                isIn(part, card);
              }
              continue;
            }
            const pilot = boxOf(picture, `pilot ${row} ${order}`);
            expect(pilot.left).toBeCloseTo(card.left, 9);
            expect(pilot.right).toBeLessThan(card.right);
            isIn("name", pilot);
            isIn("code", { left: pilot.right, right: card.right });
            const over = (key: string) => keys.lastIndexOf(key);
            expect(over(`pilot ${row} ${order}`)).toBeGreaterThan(
              Math.max(over(`card ${row} ${order}`), over(`card ${row} ${order} answer`)),
            );
          }
        }
      }
    }
  });

  it("has a line around the card and the cell of the present move, also during the move", () => {
    for (const { condition, sort, clock, words } of everyState) {
      for (const picture of formsOf(own(condition, sort, clock - 0.5))) {
        for (const order of ORDERS) {
          const row = Number(run(words, sort === 1, order).work[clock - 1]?.split(" ")[1]);
          const lines = [...picture.lines, ...(picture.moving?.lines ?? [])];
          const bright = lines.filter(({ strength }) => strength === 1);
          expect(bright.map(({ key }) => key)).toContain(`now ${row} ${order}`);
          expect(bright.map(({ key }) => key)).toContain(`cell ${clock} ${order}`);
          for (const { key, points } of bright.filter((line) => line.key.endsWith(order))) {
            const { left, right, top, bottom } = key.startsWith("now")
              ? cardOf(picture, row, order)
              : boxOf(picture, `cell ${clock} ${order}`);
            const line = boundsOf(points);
            for (const [a, b] of [
              [line.left, left],
              [line.right, right],
              [line.top, top],
              [line.bottom, bottom],
            ] as const) {
              expect(a).toBeCloseTo(b, 6);
            }
          }
        }
      }
    }
  });

  it("has cream only when the card is in its last lane, and dark cards only after the test", () => {
    for (const [first, last, end] of [
      ["unit", "nine", "join"],
      ["said", "twelve", "sort"],
    ] as const) {
      const done = formsOf(at(last));
      for (let shot = shotOf(first); shot <= shotOf(last); shot += 0.01) {
        const { clock } = FILM.at(shot);
        for (const [k, picture] of formsOf({ ...START, shot }).entries()) {
          const surfaces = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])];
          for (const order of ORDERS) {
            const { work } = run("day = Fri", end === "sort", order);
            const lane = boxOf(picture, `lane ${end} ${order}`);
            const cream = surfaces.filter(
              ({ key, strength }) => key.endsWith(`${order} answer`) && strength > 0,
            );
            for (const { key } of cream.filter((one) => one.key.startsWith("card "))) {
              const card = boxOf(picture, key);
              expect(card.left, key).toBeGreaterThan(lane.left);
              expect(card.right, key).toBeLessThan(lane.right);
              if (end === "sort") {
                // All rows are in the sort, and this one is at its place in the answer.
                expect(clock).toBeGreaterThan(11);
                expect(card.top).toBeCloseTo(boxOf(done[k] as Picture, key).top, 9);
              }
            }
            for (const { key } of cream.filter((one) => one.key.startsWith("cell "))) {
              // A cell gives an answer only together with a card.
              const move = Number(key.split(" ")[1]);
              const row = end === "sort" ? 5 : Number(work[move - 1]?.split(" ")[1]);
              expect(cream.some((one) => one.key === `card ${row} ${order} answer`)).toBe(true);
            }
            for (const [i, job] of work.entries()) {
              const row = Number(job.split(" ")[1]);
              const isOut = job.startsWith("where") && TABLE[row]?.[2] !== "Fri";
              if (isOut && clock < i + 0.25) {
                expect(lightOf(picture, `card ${row} ${order}`)).toBeGreaterThan(0.5);
              }
            }
          }
        }
      }
    }
  });

  it("has dark words on bright parts, and quiet words for the moves that are not done", () => {
    for (const { condition, sort, clock, moves } of everyState) {
      for (const picture of formsOf(own(condition, sort, clock))) {
        const toneOf = (key: string) => {
          const tone = labelsOf(picture).find((label) => label.key === key)?.parts[0]?.tone;
          return typeof tone !== "object" ? tone : [tone.from, tone.to][tone.k];
        };
        for (const order of ORDERS) {
          for (let move = 1; move <= moves; move++) {
            const isAnswer = strengthOf(picture, `cell ${move} ${order} answer`) === 1;
            const tone = isAnswer ? "dark" : move <= clock ? "text" : "muted";
            expect(toneOf(`move ${move} ${order}`)).toBe(tone);
          }
        }
        const chips = [toneOf("sort 0"), ...[0, 1, 2].map((i) => toneOf(`condition ${i}`))];
        expect(chips).toEqual([
          sort === 0 ? "text" : "muted",
          ...[0, 1, 2].map((i) => (i === condition ? "text" : "muted")),
        ]);
      }
    }
  });

  it("starts for the person with two orders that have done different things", () => {
    // If only the last row passes, the two orders are the same without a sort.
    for (const [condition, sort] of [
      [0, 1],
      [1, 1],
      [0, 0],
      [1, 0],
    ] as const) {
      for (const picture of formsOf(own(condition, sort, FIRST))) {
        const [a, b] = ORDERS.map((order) => lanesIn(picture, order, sort === 1));
        expect(a).not.toEqual(b);
      }
    }
    expect(FIRST).toBeLessThan(Math.min(...everyPlan.map((plan) => movesOf(planOf(plan)))));
  });

  it("has cream only for the answers, and coral only for the pilots", () => {
    for (const p of [
      ...FILM.names.map(at),
      ...everyState.map(({ condition, sort, clock }) => own(condition, sort, clock)),
    ]) {
      for (const picture of formsOf(p)) {
        for (const { key, tone } of picture.surfaces) {
          expect(tone === "answer", key).toBe(/^(card|cell) .* answer$/.test(key));
          expect(tone === "pilot", key).toBe(key.startsWith("pilot "));
        }
        for (const { key, parts } of shown(picture)) {
          expect(
            parts.some(({ tone }) => tone === "answer"),
            key,
          ).toBe(false);
        }
      }
    }
  });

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
    const states = everyState.map(({ condition, sort, clock }) => own(condition, sort, clock));
    for (const p of [...moments, ...states]) {
      for (const picture of formsOf(p)) {
        expect(textsOnTexts(picture), `shot ${p.shot}`).toEqual([]);
      }
    }
  });

  it.each([0, 1] as const)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  it("take the sort out, change the condition, or go to a move", () => {
    for (const { condition, sort, clock, moves } of everyState) {
      for (const { areas } of formsOf(own(condition, sort, clock))) {
        const all = Array.from({ length: moves }, (_, i) => i + 1);
        expect(areas.map(({ set }) => set)).toEqual([
          { sort: 1 - sort },
          ...[0, 1, 2].map((i) => ({ condition: i })),
          ...all.map((move) => ({ clock: move })),
        ]);
        expect(areas.map(({ label }) => label)).toEqual([
          "no sort",
          ...WORDS,
          ...all.map((move) => `Go to move ${move}`),
        ]);
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
        // What the person has changed is pressed, and the first choice of the scene is not.
        expect(areas.filter(({ pressed }) => pressed).map(({ label }) => label)).toEqual([
          ...(sort === 0 ? ["no sort"] : []),
          ...(condition > 0 ? [WORDS[condition]] : []),
          ...(clock === FIRST ? [] : [`Go to move ${clock}`]),
        ]);
      }
    }
  });

  it("lie on the chips and on the cells of both orders, and only in the last step", () => {
    for (const { condition, sort, clock } of everyState) {
      for (const picture of formsOf(own(condition, sort, clock))) {
        for (const { key, corners } of picture.areas) {
          const area = boundsOf(corners);
          const move = /^move (\d+)$/.exec(key)?.[1];
          const parts = move === undefined ? [key] : ORDERS.map((order) => `cell ${move} ${order}`);
          for (const part of parts) {
            const [plain, cream] = [part, `${part} answer`];
            const box = boxOf(picture, strengthOf(picture, cream) > 0 ? cream : plain);
            expect(area.left).toBeLessThanOrEqual(box.left + 1e-6);
            expect(area.right).toBeGreaterThanOrEqual(box.right - 1e-6);
            expect(area.top).toBeLessThanOrEqual(box.top + 1e-6);
            expect(area.bottom).toBeGreaterThanOrEqual(box.bottom - 1e-6);
          }
        }
        expect(areasOnAreas(picture.areas)).toEqual([]);
        const on = picture.surfaces.filter(({ tone }) => tone === "choice").map(({ key }) => key);
        const words = on.map((key) => textOf(picture, key));
        // The choice without a sort stands apart from the conditions.
        const [last, sortPill] = ["condition 2", "sort 0"].map((key) => boxOf(picture, key));
        expect((sortPill?.left ?? 0) - (last?.right ?? 99)).toBeGreaterThan(2.5);
        expect(words).toEqual([WORDS[condition], ...(sort === 0 ? ["no sort"] : [])]);
      }
    }
    for (const name of FILM.names.filter((one) => one !== "try")) {
      expect(model(at(name)).drawing.areas).toEqual([]);
    }
  });
});

describe("the words", () => {
  /** What the scene says at each shot: the caption, and the note below the picture. */
  const says: Readonly<Record<string, readonly [caption: string, note?: string]>> = {
    plan: [
      "Which pilots fly on Friday?",
      "“Where” tests the day. “Join” looks up the pilot by id.",
    ],
    orders: [
      "Do the same work in two orders.",
      "Finish an operation first, or finish a row first.",
    ],
    unit: ["A move is one job for one row.", "Six tests and three look-ups are nine moves."],
    three: ["Row by row: an answer at move 3.", "The second flight has passed both operations."],
    six: ["Three rows wait for the join.", "“Where” has tested six rows. Three did not pass."],
    store: [
      "Three rows wait for the join.",
      "Rows that wait need space: in memory, or on the disk.",
    ],
    seven: ["By operation: an answer at move 7.", "The join starts when “where” has finished."],
    nine: ["Both orders end at move 9.", "The moves are the same. Only their order is different."],
    pipe: ["Row by row works as a pipeline.", "A row that passes goes on at once, without a wait."],
    again: ["Now order the answer by code."],
    sort: ["Now order the answer by code.", "Three rows go into the sort: three more moves."],
    when: ["When does the first answer come?", "Row by row, it came at move 3 before."],
    said: ["At move 12.", "Row by row, it came at move 3 before."],
    four: [
      "The sort has one row, and waits.",
      "A row further down can have a code that comes first.",
    ],
    eight: ["It has two rows, and still waits.", "Two flights are not tested yet."],
    eleven: ["It has two rows, and still waits."],
    twelve: ["The last row is the first answer.", "Of these three codes, KV4 comes first."],
    ends: [
      "The pipeline ends at the sort.",
      "The rows wait in the sort. Then a new pipeline starts.",
    ],
    need: [
      "The pipeline ends at the sort.",
      "If the rows already come by code, no sort is needed.",
    ],
    try: ["Click a move, or change the plan.", "Move 6: no answer yet. More rows can still come."],
  };

  it("stand at the right picture", () => {
    expect(Object.keys(says)).toEqual(FILM.names);
    for (const [name, [caption, note]] of Object.entries(says)) {
      const texts = shown(model(at(name)).drawing).filter(({ key }) => key.startsWith("note "));
      expect(texts.map(wordsOf), name).toEqual(note === undefined ? [] : [note]);
      // The caption while the film rests at this shot, or while it goes over it.
      const shotAt = (t: number) => (scene.frame(t, {}).params as PipelineParams).shot;
      const all = Array.from({ length: Math.floor(scene.duration / 0.05) }, (_, i) => i * 0.05);
      const rest = all.filter(
        (t) => shotAt(t) === shotOf(name) && shotAt(t + 0.03) === shotOf(name),
      );
      const near = all.filter((t) => Math.abs(shotAt(t) - shotOf(name) + 0.03) < 0.03);
      const heard = new Set((rest.length > 0 ? rest : near).map((t) => scene.frame(t, {}).caption));
      expect([...heard], name).toEqual([caption]);
    }
  });

  it("are the right ones while the picture is on its way", () => {
    const { names } = FILM;
    const heard = new Map<string, Set<string>>();
    for (let t = 0; t < scene.duration; t += 0.05) {
      const { params: now, caption } = scene.frame(t, {});
      const { shot } = now as PipelineParams;
      if (!Number.isInteger(shot)) {
        const to = names[Math.ceil(shot)] ?? "?";
        heard.set(to, (heard.get(to) ?? new Set()).add(caption));
      }
    }
    const captions = [...heard].map(([to, all]) => [to, ...all]);
    const of = (name: string) => says[name]?.[0] ?? "?";
    // The clock runs under the old words. The new ones come when their picture is there.
    const old: Readonly<Record<string, string>> = {
      six: "three",
      seven: "six",
      nine: "seven",
      four: "said",
      eight: "four",
      eleven: "eight",
    };
    expect(captions).toEqual(names.slice(1).map((to) => [to, of(old[to] ?? to)]));
  });

  it("have the right numbers and names", () => {
    const [pile, row, sorted] = [
      run("day = Fri", false, "by operation"),
      run("day = Fri", false, "by row"),
      run("day = Fri", true, "by row"),
    ];
    expect(TABLE).toHaveLength(6);
    // Move 3: the second flight has passed "where" and "join", and is an answer.
    expect(row.answers[0]).toEqual([1, 3]);
    // Move 6: "where" has done all rows, and three rows wait.
    expect(pile.work.slice(0, 6).every((job) => job.startsWith("where"))).toBe(true);
    expect(pile.work.slice(6).every((job) => job.startsWith("join"))).toBe(true);
    expect(pile.work.slice(6)).toHaveLength(3);
    expect(pile.answers[0]?.[1]).toBe(7);
    expect([pile.answers.at(-1)?.[1], row.answers.at(-1)?.[1]]).toEqual([9, 9]);
    // Row by row, a row never waits: its moves follow each other.
    for (const [i, job] of row.work.entries()) {
      if (job.startsWith("join")) {
        expect(row.work[i - 1]).toBe(job.replace("join", "where"));
      }
    }
    // The sort has one row at move 4, and two rows at move 8. Two flights are not tested then.
    const rowsIn = (operation: string, clock: number) =>
      sorted.work.slice(0, clock).filter((job) => job.startsWith(operation)).length;
    expect([rowsIn("sort", 4), rowsIn("sort", 8)]).toEqual([1, 2]);
    expect(TABLE.length - rowsIn("where", 8)).toBe(2);
    // The last row of the table is the first answer: its code is the smallest one.
    expect(sorted.answers[0]).toEqual([TABLE.length - 1, 12]);
    expect(TABLE.at(-1)?.[1]).toBe("KV4");
    // "Of these three codes": in the whole table, another code comes first.
    const codes = TABLE.filter((one) => one[2] === "Fri").map(([, code]) => code);
    expect(codes).toHaveLength(3);
    expect(codes.toSorted()[0]).toBe("KV4");
    expect(TABLE.map(([, code]) => code).toSorted()[0]).toBe("KV3");
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["move 4", "move 8", "move 12"]);
    const controls = new Map(scene.controls.map((control) => [control.key, control]));
    expect(controls.get("says")).toMatchObject({
      label: "With the sort, at which move does the first answer come?",
    });
    expect(controls.get("clock")).toMatchObject({ min: 1, max: 12 });
    const answers = [{}, { says: 1 }, { says: 2 }, { says: 3 }].map((answer) =>
      captionsOf(scene, "sort", answer).filter((words) => /at move 12\.$/i.test(words)),
    );
    expect(answers).toEqual([
      ["At move 12."],
      ["No: at move 12."],
      ["No: at move 12."],
      ["Right: at move 12."],
    ]);
  });

  it("say what the picture of the person shows", () => {
    for (const { condition, sort, clock, words, moves } of everyState) {
      const p = own(condition, sort, clock);
      const [pile, row] = ORDERS.map((order) => run(words, sort === 1, order).answers);
      const [late, early] = [pile, row].map((answers) => answers?.[0]?.[1] ?? 0);
      const { caption } = scene.frame(scene.duration, { condition, sort, clock });
      const isFirst = condition === 0 && sort === 1 && clock === FIRST;
      expect(caption).toBe(
        isFirst
          ? "Click a move, or change the plan."
          : late === early
            ? `Both orders answer at move ${late}.`
            : `Row by row: an answer at move ${early}.`,
      );
      const until = (answers: Run["answers"] | undefined) =>
        (answers ?? []).filter(([, move]) => move <= clock).length;
      const [a, b] = [until(row), until(pile)];
      const note =
        clock === moves
          ? sort === 1
            ? "The sort needs all its rows before it gives the first one."
            : early === late
              ? "Only the last row passes, so no answer can come sooner."
              : "Without a sort, row by row gives its first answer sooner."
          : sort === 1
            ? `Move ${clock}: no answer yet. More rows can still come.`
            : early === late
              ? `Move ${clock}: no answer yet. Only the last row passes.`
              : `Move ${clock}: ${a === 1 ? "1 answer" : `${a} answers`} row by row, ${b} by operation.`;
      for (const picture of formsOf(p)) {
        expect(textOf(picture, "note own"), `${words} ${sort} ${clock}`).toBe(note);
      }
      if (note.includes("no answer yet")) {
        expect([a, b]).toEqual([0, 0]);
      }
      if (note.includes("Only the last row")) {
        expect(TABLE.filter((one) => passes(words, one))).toEqual([TABLE.at(-1)]);
      }
    }
  });
});

describe("the film", () => {
  it("rests at each shot, but not on its way", () => {
    const stops = new Set(restsOf(scene).values());
    expect(stops.size).toBeGreaterThan(10);
    const all = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.05) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as PipelineParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(now);
      }
    }
    const onTheWay = ["again", "eleven"].map(shotOf);
    expect([...all].toSorted((a, b) => a - b)).toEqual(
      FILM.names.map(shotOf).filter((shot) => !onTheWay.includes(shot)),
    );
  });

  it("lets the clock run at one speed in each motion", () => {
    for (const [before, after] of [
      ["unit", "three"],
      ["three", "six"],
      ["seven", "nine"],
      ["said", "four"],
      ["four", "eight"],
      ["eight", "eleven"],
    ] as const) {
      const [a, b] = [FILM.at(shotOf(before)).clock, FILM.at(shotOf(after)).clock];
      for (const k of [0.1, 0.25, 0.5, 0.9]) {
        const now = FILM.at(shotOf(before) + k * (shotOf(after) - shotOf(before)));
        expect(now.clock).toBeCloseTo(a + k * (b - a), 9);
      }
    }
  });
});
