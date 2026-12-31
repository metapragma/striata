import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Place, wordsOf } from "../../math/drawing";
import {
  boxOf,
  doubleKeys,
  isIn,
  labelsOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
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
import { lostIn, PAIRS, standBy } from "./math/stand";
import { SHARED } from "./math/steps/busy";
import { BUSY, FLIGHT_KEYS, FLIGHTS, MEMORY, PILOT_KEYS, PILOTS } from "./math/tables";
import { scene } from "./scene";

const base: BoxParams = { shot: 0, guess: 0, pilotRule: 0, flightRule: 0 };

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

/** The rows that are read or written, if one after the other goes through the memory. */
function rowsMoved(small: number, big: number, memory: number, boxes: boolean): number {
  let moved = 0;
  if (boxes) {
    for (let row = 0; row < small + big; row += 1) {
      moved += 2; // To its box: read and write.
      moved += 1; // For the join: read.
    }
    return moved;
  }
  for (let load = 0; load < small; load += memory) {
    moved += Math.min(memory, small - load) + big;
  }
  return moved;
}

describe("the tables of the scene", () => {
  it("have the numbers that the scene speaks about", () => {
    expect(PAIRS).toHaveLength(FLIGHTS.length);
    const { busy, shared, loads, dealt, apart, together } = model(base);
    expect([dealt, apart, together]).toEqual([7, 6, 0]);
    expect(busy).toEqual({ name: "Ada", id: BUSY, flights: 4, box: 1, machine: 1, totals: 3 });
    expect([shared, loads]).toEqual([[10, 40], 3]);
  });

  test.prop([
    fc.integer({ min: 1, max: 30 }),
    fc.integer({ min: 1, max: 30 }),
    fc.integer({ min: 1, max: 9 }),
  ])("have the price that a count of the moved rows gives", (small, big, memory) => {
    expect(COST.withoutBoxes(small, big, memory)).toBe(rowsMoved(small, big, memory, false));
    expect(COST.withBoxes(small, big)).toBe(rowsMoved(small, big, memory, true));
  });

  it("give each machine the same work, if the busy pilot is there two times", () => {
    expect(sizesOf(SHARED.flights)).toEqual([3, 3, 3]);
    // Each flight still finds its pilot: the copy is on the machine of the second half.
    for (const [j, { id }] of FLIGHTS.entries()) {
      const home = SHARED.pilots[PILOTS.findIndex((pilot) => pilot.id === id)] ?? -1;
      expect(id === BUSY ? [home, home + 1] : [home]).toContain(SHARED.flights[j]);
    }
  });

  it("have no box that is full by a rule and could not be in the memory", () => {
    for (const id of RULE_IDS) {
      expect(Math.max(...sizesOf(boxesBy(RULES[id], PILOTS)))).toBeLessThanOrEqual(MEMORY);
    }
  });

  it("do not have the same count of flights in each box, and two ids share the box of the busy pilot", () => {
    const boxes = boxesBy(RULES.rest, FLIGHTS);
    expect(new Set(sizesOf(boxes)).size).toBe(BOXES);
    const inBox = FLIGHTS.filter((_, j) => boxes[j] === model(base).busy.box);
    expect(new Set(inBox.map(({ id }) => id))).toEqual(new Set(model(base).shared));
  });

  it("give the machine of the busy pilot the most work", () => {
    const { machine } = model(base).busy;
    const sizes = sizesOf(boxesBy(RULES.rest, FLIGHTS));
    expect(sizes[machine]).toBe(Math.max(...sizes));
  });
});

type Picture = Drawing<Tone>;
const formsAt = (shot: number, more: Partial<BoxParams> = {}): readonly Picture[] => {
  const { drawing, tall } = model({ ...base, ...more, shot });
  return [drawing, tall];
};

/** The box of a place in the picture. */
function boxAt(picture: Picture, place: Place | undefined): number {
  const found = boxNumbers.find(
    (box) => place !== undefined && isIn(place, boxOf(picture, `box ${box}`)),
  );
  if (found === undefined) {
    throw new Error("The place is in no box.");
  }
  return found;
}
/** How many lines have their two ends in two different boxes of the picture. */
const linesThatLeave = (picture: Picture): number =>
  picture.lines.filter(({ points }) => boxAt(picture, points[0]) !== boxAt(picture, points.at(-1)))
    .length;

/** All words of the picture whose key starts like this, from the top to the bottom. */
const wordsAt = (picture: Picture, key: string): readonly string[] =>
  labelsOf(picture)
    .filter((text) => text.key.startsWith(key))
    .toSorted((a, b) => a.at[1] - b.at[1])
    .map(wordsOf);

const inWords = (count: number): string => (count === 1 ? "1 flight" : `${count} flights`);

/** The totals that the picture shows: the id and the count, and their place. */
function totalsAt(picture: Picture) {
  const ids = picture.labels.filter(({ key }) => /^(own total|sum) .*-id$/.test(key));
  return ids.map((id) => ({
    words: [wordsOf(id), textOf(picture, id.key.replace(/-id$/, "-code")) ?? ""],
    place: id.at,
  }));
}

/** The picture at some moments of each beat, in both forms. */
const MOMENTS = Array.from({ length: (SHOT_NAMES.length - 1) * 8 + 1 }, (_, i) => i / 8);
const nameAt = (shot: number): string => `${SHOT_NAMES[Math.floor(shot)]} + ${shot % 1}`;

describe("the picture", () => {
  it("shows the count of the lines that leave their box, in both forms", () => {
    for (const [shot, key, count] of [
      ["no line leaves", "leave number", 0],
      ["leaving", "lost number", 7],
      ["two rules", "chosen number", 6],
      ["one rule", "chosen number", 0],
    ] as const) {
      for (const picture of formsAt(shotOf(shot))) {
        expect(picture.lines).toHaveLength(FLIGHTS.length);
        expect(linesThatLeave(picture), shot).toBe(count);
        expect(wordsAt(picture, key), shot).toEqual([`${count}`]);
      }
    }
  });

  it("shows the count for each choice of the person", () => {
    for (const [i, pilots] of RULE_IDS.entries()) {
      for (const [j, flights] of RULE_IDS.entries()) {
        const lost = lostIn(standBy({ pilots, flights })).length;
        for (const picture of formsAt(shotOf("try"), { pilotRule: i + 1, flightRule: j + 1 })) {
          expect(linesThatLeave(picture), `${pilots} ${flights}`).toBe(lost);
          expect(wordsAt(picture, "chosen number")).toEqual([`${lost}`]);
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
      for (const picture of formsAt(i)) {
        const all = picture.surfaces
          .filter(({ key }) => /^(pilot|flight) /.test(key))
          .map(({ key }) => ({ key, ...boxOf(picture, key) }));
        for (const [n, a] of all.entries()) {
          for (const b of all.slice(n + 1)) {
            const apart =
              a.right <= b.left ||
              b.right <= a.left ||
              a.bottom <= b.top + 0.25 ||
              b.bottom <= a.top + 0.25;
            expect(apart, `${name}: ${a.key}, ${b.key}`).toBe(true);
          }
        }
      }
    }
  });

  it("shows the right sum for each id at the end of the count", () => {
    for (const picture of formsAt(shotOf("all totals"))) {
      const said = totalsAt(picture);
      const right = [...new Set(FLIGHTS.map(({ id }) => id))].map((id) => [
        `${id}`,
        inWords(FLIGHTS.filter((flight) => flight.id === id).length),
      ]);
      expect(said.map(({ words }) => words).toSorted()).toEqual(right.toSorted());
      for (const { words, place } of said) {
        expect(boxAt(picture, place)).toBe(RULES.rest(Number(words[0])));
      }
    }
  });

  it("shows for each machine the totals of its own rows, before they meet", () => {
    for (const picture of formsAt(shotOf("own totals"))) {
      const said = totalsAt(picture).map(({ words, place }) => [boxAt(picture, place), ...words]);
      const right = boxNumbers.flatMap((machine) => {
        const own = FLIGHTS.filter((_, j) => j % BOXES === machine).map(({ id }) => id);
        return [...new Set(own)].map((id) => [
          machine,
          `${id}`,
          inWords(own.filter((one) => one === id).length),
        ]);
      });
      expect(said.map(String).toSorted()).toEqual(right.map(String).toSorted());
    }
  });

  it("melts each flight into the total of its id on its machine", () => {
    for (const picture of formsAt(shotOf("own totals"))) {
      for (const [j, { id }] of FLIGHTS.entries()) {
        const total = boxOf(picture, `own total ${id} on ${j % BOXES}`);
        expect(boxOf(picture, FLIGHT_KEYS[j] ?? "")).toEqual(total);
      }
    }
  });

  it("shows a sum until the next total is near", () => {
    for (const picture of formsAt(shotOf("sum 2") + 0.5)) {
      const strengths = picture.labels
        .filter(({ key }) => key.startsWith(`sum ${BUSY} `))
        .map(({ strength }) => strength);
      expect(strengths).toEqual([1, 1]);
    }
  });

  it("has all rows in each shot, until only the totals are left", () => {
    const keys = [...PILOT_KEYS, ...FLIGHT_KEYS];
    for (const name of SHOT_NAMES.slice(0, shotOf("spread"))) {
      for (const { surfaces } of formsAt(shotOf(name))) {
        const rowKeys = surfaces
          .map(({ key }) => key)
          .filter((key) => /^(pilot|flight) /.test(key));
        expect(rowKeys.toSorted(), name).toEqual(keys.toSorted());
      }
    }
  });

  it("stays in the picture, has no key two times, and has no text on another text", () => {
    for (const shot of MOMENTS) {
      for (const [picture, right] of [
        [model({ ...base, shot }).drawing, 88.9],
        [model({ ...base, shot }).tall, 40],
      ] as const) {
        expect(outsideOf(picture, right), nameAt(shot)).toEqual([]);
        expect(doubleKeys(picture), nameAt(shot)).toEqual([]);
        expect(textsOnTexts(picture), nameAt(shot)).toEqual([]);
      }
    }
  });

  it("shows each number as a count of the tables", () => {
    const shows = (shot: string, key: string, words: string): void => {
      for (const picture of formsAt(shotOf(shot))) {
        expect(wordsAt(picture, key), shot).toEqual([words]);
      }
    };
    // Each load of the memory needs one reading of all flights.
    for (let load = 1; load * MEMORY <= PILOTS.length; load++) {
      shows(`read ${load}`, `reads ${load}`, `${load}`);
    }
    for (const [i, { id }] of PILOTS.entries()) {
      let rest = id;
      let times = 0;
      for (; rest >= BOXES; rest -= BOXES) {
        times++;
      }
      shows(`divide ${i + 1}`, "division", `${id} = ${times} × ${BOXES} + ${rest}`);
    }
    // Two pilots fit in the memory. All rows are read, written, and read again.
    const [small, big] = [PILOTS.length, FLIGHTS.length];
    shows("price", "reads note 45", `${3 * (small + big)} rows read or written,`);
    shows("price", "reads note without", `without boxes only ${small + (small / MEMORY) * big}.`);
    // The machine of the busy pilot has its flights and the flights of the other id of its box.
    const { shared } = model(base);
    const busy = FLIGHTS.filter(({ id }) => shared.includes(id)).length;
    shows("busy", "busy number", `${busy}`);
    shows("busy", "busy word of", `of ${big} flights`);
    shows("copies", "shared number", `${big / BOXES}`);
    const own = FLIGHTS.filter(({ id }) => id === BUSY).length;
    shows("first totals", "totals number", `${Math.min(own, BOXES)}`);
  });

  it("says what its large number counts, and shows a good number in the color of the answer", () => {
    const [leave, once] = ["lines leave", ["1", "read per flight,", "and 1 write"]];
    const twice = ["2", "reads per flight,", "and 1 write"];
    const met = ["3", "totals met", "for id 10"];
    for (const [shot, words] of [
      ["read 1", ["1", "read"]],
      ["read 2", ["2", "reads"]],
      ["all loads", ["3", "reads"]],
    ] as const) {
      for (const picture of formsAt(shotOf(shot))) {
        expect(wordsAt(picture, "read").toSorted(), shot).toEqual(words);
      }
    }
    const said: Readonly<Record<string, readonly string[]>> = {
      "read once": once,
      "no line leaves": ["0", leave, "their box"],
      "join 0": once,
      "join 2": once,
      "read twice": twice,
      hash: twice,
      fits: [...twice, "if the pilots of each box", "fit in the memory"],
      leaving: ["7", leave, "their box"],
      busy: ["5", "of 9 flights", "on machine 1"],
      piece: ["5", "of 9 flights", "on machine 1"],
      "other rule": ["5", "of 9 flights", "on machine 0"],
      never: [
        "5",
        "of 9 flights",
        "on machine 0",
        "At best, the 4 flights",
        "have a machine alone.",
      ],
      copies: ["3", "of 9 flights", "on each machine"],
      "first totals": met,
      "all totals": met,
      "two rules": ["6", leave],
      "one rule": ["0", leave],
    };
    for (const [shot, words] of Object.entries(said)) {
      for (const picture of formsAt(shotOf(shot))) {
        const large = labelsOf(picture).filter(({ style }) => style === "giant");
        expect(large.map(wordsOf), shot).toEqual(words.slice(0, 1));
        const [key = ""] = large.map((label) => label.key.split(" number")[0]);
        const beside = labelsOf(picture)
          .filter(
            (label) =>
              / (number|word|words|note)( |$)/.test(label.key) && label.key.startsWith(key),
          )
          .map(wordsOf);
        expect(beside, shot).toEqual(words);
        const bright = large.every(({ parts }) => parts.every(({ tone }) => tone === "answer"));
        expect(bright, shot).toBe(words[0] === "0");
      }
    }
    // The machine in the words is the machine with the most work.
    for (const shot of ["busy", "other rule"]) {
      const [picture] = formsAt(shotOf(shot));
      const flights = FLIGHT_KEYS.map((key) => {
        const { left, top } = boxOf(picture as Picture, key);
        return boxAt(picture as Picture, [left, top]);
      });
      const most = sizesOf(flights).indexOf(Math.max(...sizesOf(flights)));
      expect(said[shot]?.slice(-1)).toEqual([`on machine ${most}`]);
    }
  });

  it("says how many flights are in each piece of the busy id", () => {
    const own = FLIGHTS.filter(({ id }) => id === BUSY).length;
    for (const [shot, sizes] of [
      ["piece", [own]],
      ["other rule", [own]],
      ["copies", [own / 2, own / 2]],
    ] as const) {
      for (const picture of formsAt(shotOf(shot))) {
        const said = wordsAt(picture, "flight ").filter((words) => words.includes("flight"));
        expect(said, shot).toEqual(sizes.map(inWords));
      }
    }
  });

  it("puts the memory on the two pilots of its load and of its box", () => {
    const pilotsIn = (picture: Picture): readonly number[] => {
      const memory = boxOf(picture, "memory");
      return PILOT_KEYS.flatMap((key, i) => {
        const { left, right, top, bottom } = boxOf(picture, key);
        return isIn([left, top], memory) && isIn([right, bottom], memory) ? [i] : [];
      });
    };
    for (const i of boxNumbers) {
      for (const picture of formsAt(shotOf(`load ${i + 1}`))) {
        expect(pilotsIn(picture)).toEqual([i * MEMORY, i * MEMORY + 1]);
      }
      for (const picture of formsAt(shotOf(`memory ${i}`))) {
        const own = PILOTS.flatMap(({ id }, place) => (id % BOXES === i ? [place] : []));
        expect(pilotsIn(picture)).toEqual(own);
      }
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
    expect(replies).toEqual([
      "All 4 go to box 1.",
      "No, all 4 go to box 1.",
      "Right: all 4 go to box 1.",
      "No, all 4 go to box 1.",
      "No, all 4 go to box 1.",
    ]);
  });

  it("name what the two rules of the person do", () => {
    const names = RULE_IDS.length;
    for (let pilotRule = 0; pilotRule <= names; pilotRule++) {
      for (let flightRule = 0; flightRule <= names; flightRule++) {
        const overrides = {
          ...(pilotRule === 0 ? {} : { pilotRule }),
          ...(flightRule === 0 ? {} : { flightRule }),
        };
        const { caption } = scene.frame(scene.duration, overrides);
        // Without a choice, the table keeps the rule of the end.
        const [a, b] = [pilotRule, flightRule].map((rule) => RULE_IDS[rule - 1] ?? "range");
        const shot = shotOf("try");
        const [picture] = formsAt(shot, { pilotRule, flightRule });
        const count = picture === undefined ? -1 : linesThatLeave(picture);
        const said =
          pilotRule + flightRule === 0
            ? "Now choose a rule for each table."
            : a === "turn" || b === "turn"
              ? `In turn ignores the id: ${count} leave.`
              : a === b
                ? `The same rule: ${count} lines leave.`
                : `Two rules: ${count} lines leave.`;
        expect(caption).toBe(said);
      }
    }
  });
});
