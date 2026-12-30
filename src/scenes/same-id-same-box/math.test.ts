import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Place, wordsOf } from "../../math/drawing";
import { type BoxParams, model, type Tone } from "./math";
import { SHOT_NAMES, shotOf } from "./math/film";
import {
  BOXES,
  boxesBy,
  COST,
  leaving,
  type Pair,
  pairsOf,
  RULE_IDS,
  RULES,
  type Rule,
  sizesOf,
  slotsOf,
  totalsIn,
} from "./math/rules";
import { lostWith, PAIRS } from "./math/stand";
import { BUSY, FLIGHTS, MEMORY, PILOTS } from "./math/tables";
import { scene } from "./scene";

/** Any table: only the ids count. Few different ids, so that many of them are equal. */
const rows = fc.array(
  fc.integer({ min: 1, max: 9 }).map((id) => ({ id })),
  { maxLength: 12 },
);
/** Any function of the id. */
const rule: fc.Arbitrary<Rule> = fc
  .array(fc.nat(BOXES - 1), { minLength: 10, maxLength: 10 })
  .map((boxOf) => (id) => boxOf[id] ?? 0);

const boxNumbers = Array.from({ length: BOXES }, (_, box) => box);
const sorted = (pairs: readonly Pair[]): string[] => pairs.map(String).toSorted();

/** Each box is joined alone, and the results are put together. */
function joinByBox(
  left: readonly { readonly id: number }[],
  right: readonly { readonly id: number }[],
  leftBoxes: readonly number[],
  rightBoxes: readonly number[],
): readonly Pair[] {
  return boxNumbers.flatMap((box) => {
    const [i, j] = [leftBoxes, rightBoxes].map((boxes) =>
      [...boxes.keys()].filter((place) => boxes[place] === box),
    ) as [number[], number[]];
    return pairsOf(
      i.map((place) => left[place] ?? { id: -1 }),
      j.map((place) => right[place] ?? { id: -2 }),
    ).map(([a, b]): Pair => [i[a] ?? -1, j[b] ?? -1]);
  });
}

describe("a rule for the boxes", () => {
  test.prop([rows, rows, rule])(
    "keeps each pair in one box if it is a function of the id, for any tables",
    (left, right, own) => {
      const pairs = pairsOf(left, right);
      expect(leaving(pairs, boxesBy(own, left), boxesBy(own, right))).toEqual([]);
    },
  );

  test.prop([rows, rows, rule, rule])(
    "gives a join of box with box all pairs, without those that leave",
    (left, right, one, other) => {
      const [a, b] = [boxesBy(one, left), boxesBy(other, right)];
      const pairs = pairsOf(left, right);
      const lost = leaving(pairs, a, b);
      expect(sorted([...joinByBox(left, right, a, b), ...lost])).toEqual(sorted(pairs));
    },
  );

  test.prop([rows, rule])("cannot cut the rows of one id, for any function", (table, own) => {
    const fullest = Math.max(...sizesOf(boxesBy(own, table)));
    for (const { id } of table) {
      expect(fullest).toBeGreaterThanOrEqual(table.filter((row) => row.id === id).length);
    }
  });

  test.prop([rows, rule])("gives each row its own place, with equal ids together", (table, own) => {
    const boxes = boxesBy(own, table);
    const slots = slotsOf(table, boxes);
    for (const box of boxNumbers) {
      const places = [...table.keys()].filter((place) => boxes[place] === box);
      const inOrder = places.toSorted((a, b) => (slots[a] ?? 0) - (slots[b] ?? 0));
      expect(inOrder.map((place) => slots[place])).toEqual(places.map((_, i) => i));
      const ids = inOrder.map((place) => table[place]?.id);
      const changes = ids.filter((id, i) => id !== ids[i - 1]).length;
      expect(changes).toBe(new Set(ids).size);
    }
  });

  test.prop([rows, fc.nat(BOXES - 1)])(
    "sends at most one total for each id and machine, and the totals are right",
    (table, shift) => {
      const boxes = boxesBy((_, place) => (place + shift) % BOXES, table);
      const totals = totalsIn(table, boxes);
      expect(new Set(totals.map(({ id, box }) => `${id} ${box}`)).size).toBe(totals.length);
      for (const { id } of table) {
        const own = totals.filter((total) => total.id === id);
        expect(own.length).toBeLessThanOrEqual(BOXES);
        expect(own.reduce((sum, { count }) => sum + count, 0)).toBe(
          table.filter((row) => row.id === id).length,
        );
      }
    },
  );

  test.prop([
    fc.integer({ min: 1, max: 60 }),
    fc.integer({ min: 1, max: 200 }),
    fc.integer({ min: 1, max: 9 }),
  ])("pays only with more than 3 + 2 · small / big memory loads", (small, big, memory) => {
    const loads = Math.ceil(small / memory);
    const pays = COST.withBoxes(small, big) < COST.withoutBoxes(small, big, memory);
    expect(pays).toBe(loads * big > 3 * big + 2 * small);
  });
});

describe("the tables of the scene", () => {
  it("have the numbers that the scene speaks about", () => {
    expect(PAIRS).toHaveLength(FLIGHTS.length);
    expect(lostWith({ pilots: "rest", flights: "rest" })).toHaveLength(0);
    expect(lostWith({ pilots: "rest", flights: "turn" })).toHaveLength(7);
    expect(COST.withoutBoxes(PILOTS.length, FLIGHTS.length, MEMORY)).toBe(33);
    expect(COST.withBoxes(PILOTS.length, FLIGHTS.length)).toBe(45);
    const { busy, shared, loads } = model({ shot: 0, guess: 0, pilotRule: 0, flightRule: 0 });
    expect(busy).toEqual({ name: "Ada", id: BUSY, flights: 4, box: 1, machine: 1, totals: 3 });
    expect([shared, loads]).toEqual([[10, 40], 3]);
  });

  it("have no box that is full by a rule and could not be in the memory", () => {
    for (const id of RULE_IDS) {
      expect(Math.max(...sizesOf(boxesBy(RULES[id], PILOTS)))).toBeLessThanOrEqual(MEMORY);
    }
  });

  it("do not have the same count of flights in each box, and one box has two ids", () => {
    const sizes = sizesOf(boxesBy(RULES.rest, FLIGHTS));
    expect(new Set(sizes).size).toBe(BOXES);
  });
});

type Picture = Drawing<Tone>;
const base: BoxParams = { shot: 0, guess: 0, pilotRule: 0, flightRule: 0 };
const formsAt = (shot: number, more: Partial<BoxParams> = {}): readonly Picture[] => {
  const { drawing, tall } = model({ ...base, ...more, shot });
  return [drawing, tall];
};

interface Bounds {
  readonly from: Place;
  readonly to: Place;
}
function boundsOf(outline: readonly Place[]): Bounds {
  const [xs, ys] = [outline.map(([x]) => x), outline.map(([, y]) => y)];
  return { from: [Math.min(...xs), Math.min(...ys)], to: [Math.max(...xs), Math.max(...ys)] };
}
const isIn = ([x, y]: Place, { from, to }: Bounds): boolean =>
  from[0] <= x && x <= to[0] && from[1] <= y && y <= to[1];

/** How many lines have their two ends in two different boxes of the picture. */
function linesThatLeave({ surfaces, lines }: Picture): number {
  const boxes = surfaces
    .filter(({ key }) => /^box \d$/.test(key))
    .map((box) => boundsOf(box.outline));
  const boxOf = (place: Place | undefined): number =>
    place === undefined ? -1 : boxes.findIndex((box) => isIn(place, box));
  return lines.filter(({ points }) => {
    const [a, b] = [boxOf(points[0]), boxOf(points.at(-1))];
    expect(Math.min(a, b)).toBeGreaterThanOrEqual(0);
    return a !== b;
  }).length;
}
const wordsAt = ({ labels }: Picture, key: string): string | undefined => {
  const found = labels.find((text) => text.key.startsWith(key));
  return found === undefined ? undefined : wordsOf(found);
};

describe("the picture", () => {
  it("shows the count of the lines that leave their box, in both forms", () => {
    for (const [shot, key, count] of [
      ["no line leaves", "leave number", 0],
      ["leaving", "lost number", 7],
    ] as const) {
      for (const picture of formsAt(shotOf(shot))) {
        expect(picture.lines).toHaveLength(FLIGHTS.length);
        expect(linesThatLeave(picture), shot).toBe(count);
        expect(wordsAt(picture, key), shot).toBe(`${count}`);
      }
    }
  });

  it("shows the count for each choice of the person", () => {
    for (const [i, pilots] of RULE_IDS.entries()) {
      for (const [j, flights] of RULE_IDS.entries()) {
        const lost = lostWith({ pilots, flights }).length;
        for (const picture of formsAt(shotOf("try"), { pilotRule: i + 1, flightRule: j + 1 })) {
          expect(linesThatLeave(picture), `${pilots} ${flights}`).toBe(lost);
          expect(wordsAt(picture, "chosen number")).toBe(`${lost}`);
          const pressed = picture.areas.filter((area) => area.pressed);
          expect(pressed.map(({ set }) => set)).toEqual([
            { pilotRule: i + 1 },
            { flightRule: j + 1 },
          ]);
        }
      }
    }
  });

  it("offers the rules only when it shows them", () => {
    for (const [i, name] of SHOT_NAMES.entries()) {
      for (const { areas } of formsAt(i)) {
        expect(areas, name).toHaveLength(name === "try" ? 2 * RULE_IDS.length : 0);
      }
    }
  });

  it("draws no line to a row that is not equal, but for the question about larger ids", () => {
    for (const [i, name] of SHOT_NAMES.entries()) {
      const [picture] = formsAt(i);
      const equal = (picture?.lines ?? []).every(({ key }) => {
        const [pilot, flight] = key.split(", ").map((end) => Number(end.split(" ")[1]));
        return PILOTS[pilot ?? -1]?.id === FLIGHTS[flight ?? -1]?.id;
      });
      expect(equal, name).toBe(name !== "larger");
    }
  });

  it("lets no row lie on another row at rest", () => {
    for (const [i, name] of SHOT_NAMES.entries()) {
      // A total covers the total before it.
      if (/total|sum/.test(name)) {
        continue;
      }
      for (const { surfaces } of formsAt(i)) {
        const all = surfaces
          .filter(({ key }) => /^(pilot|flight) /.test(key))
          .map(({ key, outline }) => ({ key, ...boundsOf(outline) }));
        for (const [n, a] of all.entries()) {
          for (const b of all.slice(n + 1)) {
            const apart =
              a.to[0] <= b.from[0] ||
              b.to[0] <= a.from[0] ||
              a.to[1] <= b.from[1] + 0.25 ||
              b.to[1] <= a.from[1] + 0.25;
            expect(apart, `${name}: ${a.key}, ${b.key}`).toBe(true);
          }
        }
      }
    }
  });

  it("shows the right sum for each id at the end of the count", () => {
    for (const picture of formsAt(shotOf("all sums"))) {
      const words = picture.labels.filter(({ key }) => /-(id|code)$/.test(key)).map(wordsOf);
      const said = words.flatMap((id, i) => (i % 2 === 0 ? [`${id}: ${words[i + 1]}`] : []));
      const right = [...new Set(FLIGHTS.map(({ id }) => id))].map((id) => {
        const count = FLIGHTS.filter((flight) => flight.id === id).length;
        return `${id}: ${count === 1 ? "1 flight" : `${count} flights`}`;
      });
      expect(said.toSorted()).toEqual(right.toSorted());
    }
  });
});

describe("the captions", () => {
  it("answer what the person chose", () => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === "guess");
    const replies = [0, 1, 2, 3, 4].map(
      (guess) => scene.frame(asked?.resumeAt ?? 0, guess === 0 ? {} : { guess }).caption,
    );
    expect(replies.map((reply) => reply.split(" ")[0])).toEqual([
      "All",
      "No,",
      "Right:",
      "No,",
      "No,",
    ]);
  });

  it("name what the two rules of the person do", () => {
    const say = (pilotRule: number, flightRule: number): string =>
      scene.frame(scene.duration, { pilotRule, flightRule }).caption;
    expect(say(1, 1)).toBe("The same function: 0 lines leave.");
    expect(say(2, 2)).toBe("The same function: 0 lines leave.");
    expect(say(1, 2)).toBe("Two functions: 6 lines leave.");
    expect(say(3, 3)).toBe("In turn ignores the id: 7 leave.");
  });
});
