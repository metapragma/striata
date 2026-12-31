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
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, model, type OuterParams, shotOf, type Tone } from "./math";
import { FILM } from "./math/film";
import {
  CONDITIONS,
  type Condition,
  FLIGHTS,
  isIn,
  PILOTS,
  PLACES,
  type PlaceId,
  resultOf,
  SLOTS,
} from "./math/join";
import { scene } from "./scene";

const START: OuterParams = { shot: 0, says: 0, place: 0, condition: 0 };
const at = (shot: string): OuterParams => ({ ...START, shot: shotOf(shot) });
const own = (place: number, condition: number): OuterParams => ({
  ...at("try"),
  place,
  condition,
});
type Picture = Drawing<Tone>;
const formsOf = (p: OuterParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

/** The two tables, written a second time. */
const PILOT = [
  ["Ada", "Oslo", 10],
  ["Bo", "Lima", 20],
  ["Chen", "Lima", 30],
  ["Dara", "Oslo", 40],
  ["Eli", "Kyiv", 50],
] as const;
const FLIES = [
  [10, "OS1", "Mon"],
  [10, "OS2", "Fri"],
  [20, "LM7", "Mon"],
  [40, "OS1", "Fri"],
  [50, "KV3", "Tue"],
  [50, "KV4", "Fri"],
] as const;
type PilotRow = (typeof PILOT)[number];
type FlightRow = (typeof FLIES)[number];
const NAMES = PILOT.map(([name]) => name);

/**
 * The conditions by a second way, from their words. An empty cell can have each value. If the values do
 * not all give the same answer, the answer is not known: `null`.
 */
const DAYS = ["Mon", "Tue", "Wed", "Fri"];
function read(words: string, [, base]: PilotRow, flight: FlightRow | null): boolean | null {
  const [column, is, value] = words.split(" ");
  if (is === "is") {
    expect([column, value]).toEqual(["day", "null"]);
    return flight === null;
  }
  expect(is).toBe("=");
  expect(["day", "base"]).toContain(column);
  const values = column === "base" ? [base] : flight === null ? DAYS : [flight[2]];
  const answers = new Set(values.map((one) => one === value));
  return answers.size === 1 ? answers.has(true) : null;
}
/** The join by a second way: each pilot goes over all flights. A row is a name and a code. */
type Row = readonly [name: string, code: string | null];
type Test = (pilot: PilotRow, flight: FlightRow | null) => boolean | null;
const always: Test = () => true;
function joinAgain(on: Test, where: Test): readonly Row[] {
  return PILOT.flatMap((pilot) => {
    const pairs = FLIES.filter((flight) => flight[0] === pilot[2] && on(pilot, flight) === true);
    return (pairs.length === 0 ? [null] : pairs)
      .filter((flight) => where(pilot, flight) === true)
      .map((flight): Row => [pilot[0], flight?.[1] ?? null]);
  });
}
const withWords = (words: string | null, place: PlaceId): readonly Row[] => {
  const test: Test = words === null ? always : (p, f) => read(words, p, f);
  return place === "on" ? joinAgain(test, always) : joinAgain(always, test);
};
const answerOf = (condition: Condition | null, place: PlaceId): readonly Row[] =>
  resultOf(condition, place).flatMap((result, i): readonly Row[] => {
    const slot = SLOTS[i];
    return slot === undefined || !isIn(result)
      ? []
      : [[slot.pilot.name, result.row === "pair" ? (slot.flight?.code ?? "?") : null]];
  });
const pilotsIn = (rows: readonly Row[]): readonly string[] =>
  NAMES.filter((name) => rows.some(([one]) => one === name));
const count = (rows: readonly Row[]): string =>
  rows.length === 1 ? "1 row" : `${rows.length} rows`;

const everyState = [0, 1].flatMap((place) => [0, 1, 2].map((c) => [place, c] as const));
const stateOf = (place: number, condition: number) => {
  const words = CONDITIONS[condition]?.words ?? "";
  return { words, rows: withWords(words, PLACES[place] ?? "on") };
};
/** A condition that a flight passes if it is in the set, and an empty row passes or not. */
const anyCondition = fc
  .tuple(fc.subarray([...FLIES]), fc.constantFrom("yes", "no", "unknown" as const))
  .map(([passes, empty]) => ({
    test: ((_, flight) => (flight === null ? empty === "yes" : passes.includes(flight))) as Test,
    condition: {
      words: "any",
      column: "day",
      test: (_, flight) =>
        flight === null
          ? (empty as "yes" | "no" | "unknown")
          : passes.some(([id, code]) => id === flight.id && code === flight.code)
            ? "yes"
            : "no",
    } satisfies Condition,
  }));

describe("the join", () => {
  it("has the same tables", () => {
    expect(PILOTS.map(({ name, base, id }) => [name, base, id])).toEqual(PILOT);
    expect(FLIGHTS.map(({ id, code, day }) => [id, code, day])).toEqual(FLIES);
    expect(CONDITIONS.map(({ words }) => words)).toEqual([
      "day = Mon",
      "day is null",
      "base = Oslo",
    ]);
    expect(CONDITIONS.map(({ words, column }) => words.startsWith(column))).toEqual([
      true,
      true,
      true,
    ]);
    expect(PLACES).toEqual(["on", "where"]);
  });

  it("gives the rows of a loop over both tables, for each condition in each place", () => {
    for (const place of PLACES) {
      expect(answerOf(null, place)).toEqual(withWords(null, place));
      for (const condition of CONDITIONS) {
        expect(answerOf(condition, place)).toEqual(withWords(condition.words, place));
      }
    }
    expect(withWords("day = Mon", "on")).toHaveLength(5);
    expect(withWords("day = Mon", "where")).toHaveLength(2);
  });

  test.prop([anyCondition])("gives these rows for any condition about the flight", (one) => {
    expect(answerOf(one.condition, "on")).toEqual(joinAgain(one.test, always));
    expect(answerOf(one.condition, "where")).toEqual(joinAgain(always, one.test));
  });

  test.prop([anyCondition])("keeps each pilot if the condition is in “on”", ({ condition }) => {
    const rows = answerOf(condition, "on");
    expect(pilotsIn(rows)).toEqual(NAMES);
    // Without the empty rows, both places give the same rows.
    const pairs = answerOf(condition, "where").filter(([, code]) => code !== null);
    expect(rows.filter(([, code]) => code !== null)).toEqual(pairs);
  });
});

/** The place of a row in the picture: its name, and the code of the flight if it has one. */
const KEYS = SLOTS.map(({ key }) => key);
/** The rows with a whole bright pilot: the ones with a flight beside them, and the ones with an empty half. */
function rowsOf(picture: Picture): readonly Row[] {
  const light = (key: string) => {
    const surface = picture.surfaces.find((one) => one.key === key);
    return surface === undefined || surface.strength < 1 ? 0 : (surface.light ?? 0);
  };
  return KEYS.flatMap((key): readonly Row[] => {
    const name = textOf(picture, `name ${key}`) ?? "?";
    if (light(`pilot ${key}`) < 1) {
      return [];
    }
    if (light(`flight ${key}`) === 1) {
      const [pilot, flight] = [`pilot ${key}`, `flight ${key}`].map((one) => boxOf(picture, one));
      expect((flight?.left ?? 0) - (pilot?.right ?? 0)).toBeLessThan(1);
      expect(flight?.top).toBeCloseTo(pilot?.top ?? 0, 9);
      return [[name, textOf(picture, `code ${key}`) ?? "?"]];
    }
    expect(strengthOf(picture, `empty ${key}`), key).toBe(1);
    return [[name, null]];
  });
}
const wordsAt = (picture: Picture): readonly string[] =>
  KEYS.map((key) => textOf(picture, `says ${key}`) ?? "");

const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<OuterParams> = fc.oneof(
  film,
  fc.constantFrom(...everyState).map(([place, condition]) => own(place, condition)),
);

describe("the picture", () => {
  it("has the rows of the answer bright, for each choice of the person", () => {
    for (const [place, condition] of everyState) {
      const { rows, words } = stateOf(place, condition);
      for (const picture of formsOf(own(place, condition))) {
        expect(rowsOf(picture), `${words} in ${PLACES[place]}`).toEqual(rows);
        expect(textOf(picture, "count")).toBe(count(rows));
        expect(textOf(picture, "condition")).toBe(words);
      }
    }
  });

  it("has the cells of the two tables, below the names of their columns", () => {
    const columns = ["name", "base", "id", "flight id", "code", "day"];
    const names = ["name", "base", "id", "id", "code", "day"];
    for (const p of [at("tables"), at("left"), own(1, 0), own(0, 2)]) {
      for (const picture of formsOf(p)) {
        expect(columns.map((key) => textOf(picture, `column ${key}`))).toEqual(names);
        const slots = PILOT.flatMap((pilot) => {
          const flights = FLIES.filter(([id]) => id === pilot[2]);
          return (flights.length === 0 ? [null] : flights).map((flight) => ({ pilot, flight }));
        });
        expect(slots).toHaveLength(KEYS.length);
        for (const [i, { pilot, flight }] of slots.entries()) {
          const cells = [...pilot, ...(flight ?? [])].map(String);
          for (const [k, column] of columns.entries()) {
            const key = `${column} ${KEYS[i]}`;
            const cell = labelsOf(picture).find((label) => label.key === key);
            // A cell that shows has the value of its table, and stands below its column.
            if (cell !== undefined) {
              expect(wordsOf(cell), key).toBe(cells[k]);
              const head = labelsOf(picture).find((label) => label.key === `column ${column}`);
              expect(Math.abs(cell.at[0] - (head?.at[0] ?? 99))).toBeLessThan(0.5);
              expect(cell.anchor).toBe(head?.anchor);
            }
          }
        }
        expect(labelsOf(picture).filter(({ key }) => key.startsWith("name "))).not.toEqual([]);
      }
    }
  });

  it("has no gap between the rows of a finished join", () => {
    for (const p of [at("left"), at("add"), at("all"), ...everyState.map(([a, b]) => own(a, b))]) {
      for (const picture of formsOf(p)) {
        const tops = picture.surfaces
          .filter(({ key, strength }) => key.startsWith("pilot ") && strength === 1)
          .map(({ key }) => boxOf(picture, key))
          .toSorted((a, b) => a.top - b.top);
        for (const [i, { top }] of tops.entries()) {
          const before = tops[i - 1];
          if (before !== undefined) {
            expect(top - before.bottom).toBeGreaterThan(0);
            expect(top - before.bottom).toBeLessThan(1.5);
          }
        }
      }
    }
  });

  it("has the right word beside each row that “where” tests", () => {
    for (const [place, condition] of everyState) {
      const { words } = stateOf(place, condition);
      const all = withWords(null, "on");
      const answers = all.map(([name, code]) => {
        const pilot = PILOT.find(([one]) => one === name) as PilotRow;
        const flight = FLIES.find(([id, one]) => id === pilot[2] && one === code) ?? null;
        const answer = read(words, pilot, flight);
        return answer === null ? "unknown" : answer ? "yes" : "no";
      });
      for (const picture of formsOf(own(place, condition))) {
        expect(wordsAt(picture)).toEqual(place === 1 ? answers : KEYS.map(() => ""));
      }
    }
  });

  it("has the condition in its place, and the other place is empty", () => {
    for (const [place, condition] of everyState) {
      for (const picture of formsOf(own(place, condition))) {
        const [tile, here, there] = [
          "condition",
          `place ${PLACES[place]}`,
          `place ${PLACES[1 - place]}`,
        ].map((key) => boxOf(picture, key));
        expect(tile).toEqual(here);
        expect(tile?.top).not.toBeCloseTo(there?.top ?? 0, 0);
        const line = labelsOf(picture).find(({ key }) => key === `station ${PLACES[place]}`);
        expect(line?.at[1]).toBeGreaterThan(tile?.top ?? 99);
        expect(line?.at[1]).toBeLessThan(tile?.bottom ?? -99);
        // The two others wait, each one time.
        const others = ["other 0", "other 1"].map((key) => textOf(picture, key));
        expect([textOf(picture, "condition"), ...others].toSorted()).toEqual(
          CONDITIONS.map(({ words }) => words).toSorted(),
        );
      }
    }
  });

  it("has the stations in the order of their work, from the top to the bottom", () => {
    for (const picture of formsOf(at("try"))) {
      const tops = ["on", "left", "where"].map(
        (id) => labelsOf(picture).find(({ key }) => key === `station ${id}`)?.at[1] ?? 99,
      );
      expect(tops).toEqual(tops.toSorted((a, b) => a - b));
      expect(new Set(tops).size).toBe(3);
    }
  });

  it("has the right rows and the right number at each rest of the film", () => {
    const [plain, where, on] = [
      withWords(null, "on"),
      withWords("day = Mon", "where"),
      withWords("day = Mon", "on"),
    ];
    const pairs = (rows: readonly Row[]) => rows.filter(([, code]) => code !== null);
    const rows: Readonly<Record<string, readonly Row[]>> = {
      on: pairs(plain),
      left: plain,
      monday: plain,
      test: where,
      two: where,
      lost: where,
      pass: pairs(on),
      add: on,
      all: on,
      between: on,
      meaning: on,
      try: on,
    };
    const counted: Readonly<Record<string, readonly Row[]>> = {
      left: plain,
      two: where,
      lost: where,
      all: on,
      between: on,
      meaning: on,
      try: on,
    };
    const apart = ["tables", "wish", "up", "many", "said"];
    expect([...Object.keys(rows), ...apart].toSorted()).toEqual(FILM.names.toSorted());
    for (const [name, answer] of Object.entries(rows)) {
      for (const picture of formsOf(at(name))) {
        expect(rowsOf(picture), name).toEqual(answer);
        expect(textOf(picture, "condition"), name).toBe(
          shotOf(name) < shotOf("monday") ? undefined : "day = Mon",
        );
        const number = counted[name];
        expect(textOf(picture, "count"), name).toBe(
          number === undefined ? undefined : count(number),
        );
      }
    }
    for (const name of apart) {
      for (const picture of formsOf(at(name))) {
        // Each pilot one time, each flight one time, and no flight beside a pilot.
        const bright = (kind: string) =>
          picture.surfaces.filter(
            ({ key, light, strength }) => key.startsWith(kind) && light === 1 && strength === 1,
          );
        expect(
          bright("pilot ").map(({ key }) => textOf(picture, key.replace("pilot", "name"))),
        ).toEqual(NAMES);
        expect(bright("flight ")).toHaveLength(6);
        expect(textOf(picture, "count")).toBeUndefined();
        const [pilot, flight] = ["pilot Ada OS1", "flight Ada OS1"].map((k) => boxOf(picture, k));
        expect((flight?.left ?? 0) - (pilot?.right ?? 0)).toBeGreaterThan(5);
      }
    }
  });

  it("has the pilots without a pair, but quiet, between “on” and “left”", () => {
    for (const [name, missing] of [
      ["on", ["Chen"]],
      ["pass", ["Chen", "Dara OS1", "Eli KV3"]],
    ] as const) {
      for (const picture of formsOf(at(name))) {
        const quiet = picture.surfaces.filter(
          ({ key, light, strength }) => key.startsWith("pilot ") && light === 0 && strength === 1,
        );
        expect(quiet.map(({ key }) => key)).toEqual(missing.map((key) => `pilot ${key}`));
        for (const key of missing) {
          expect(strengthOf(picture, `empty ${key}`)).toBe(0);
          expect(strengthOf(picture, `flight ${key}`)).toBe(0);
        }
      }
    }
  });

  it("shows the condition in “where” first, and then in “on”", () => {
    const places: Readonly<Record<string, string>> = {
      monday: "where",
      test: "where",
      two: "where",
      lost: "where",
    };
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        if (shotOf(name) < shotOf("monday")) {
          expect(strengthOf(picture, "condition")).toBe(0);
        } else {
          expect(boxOf(picture, "condition"), name).toEqual(
            boxOf(picture, `place ${places[name] ?? "on"}`),
          );
          expect(wordsAt(picture).join("") !== "", name).toBe(
            ["test", "two", "lost"].includes(name),
          );
        }
      }
    }
  });

  it("has a line around the empty halves when the scene talks about them", () => {
    const marks = (name: string) =>
      model(at(name))
        .drawing.lines.map(({ key }) => key)
        .filter((key) => key.startsWith("mark "));
    const three = ["mark Chen", "mark Dara OS1", "mark Eli KV3"];
    for (const name of FILM.names) {
      expect(marks(name), name).toEqual(
        ["left", "test", "lost"].includes(name)
          ? ["mark Chen"]
          : ["add", "between", "meaning"].includes(name)
            ? three
            : [],
      );
    }
  });

  it("shows the station that works now", () => {
    const now: Readonly<Record<string, readonly string[]>> = {
      on: ["on"],
      left: ["left"],
      monday: ["where"],
      test: ["where"],
      two: ["where"],
      lost: ["where"],
      up: ["on"],
      many: ["on"],
      said: ["on"],
      pass: ["on"],
      add: ["left"],
      between: ["left"],
      meaning: ["left"],
    };
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        const bright = ["on", "left", "where"].filter((id) =>
          labelsOf(picture)
            .find(({ key }) => key === `station ${id}`)
            ?.parts.every(({ tone }) => typeof tone === "object" && tone.k === 1),
        );
        expect(bright, name).toEqual(now[name] ?? []);
      }
    }
  });

  it("has the names of the right table over its half, also if each half is empty", () => {
    for (const p of [...FILM.names.map(at), ...everyState.map(([a, b]) => own(a, b))]) {
      for (const picture of formsOf(p)) {
        const halves = picture.surfaces.filter(
          ({ key, strength }) => /^(flight|empty) /.test(key) && strength === 1,
        );
        const lefts = halves.map(({ key }) => boxOf(picture, key).left);
        for (const key of ["table flies", "column flight id"]) {
          const name = labelsOf(picture).find((label) => label.key === key);
          for (const left of lefts) {
            expect((name?.at[0] ?? 0) - left, key).toBeGreaterThan(1);
            expect((name?.at[0] ?? 99) - left, key).toBeLessThan(4);
          }
        }
      }
    }
  });

  it("has a bright name over the column that the condition reads", () => {
    for (const [place, condition] of everyState) {
      for (const picture of formsOf(own(place, condition))) {
        const bright = labelsOf(picture).filter(
          ({ key, parts }) =>
            key.startsWith("column ") &&
            parts.every(({ tone }) => typeof tone === "object" && tone.k === 1),
        );
        expect(bright.map(wordsOf)).toEqual([stateOf(place, condition).words.split(" ")[0]]);
      }
    }
  });

  test.prop([params])("has dark words on each bright half, and light words on the others", (p) => {
    for (const picture of formsOf(p)) {
      for (const { key, light, strength } of picture.surfaces) {
        const [kind, slot] = [key.split(" ")[0] ?? "", key.split(" ").slice(1).join(" ")];
        if (strength > 0.5 && (kind === "pilot" || kind === "flight")) {
          const text = labelsOf(picture).find(
            (label) => label.key === `${kind === "pilot" ? "name" : "code"} ${slot}`,
          );
          const tones = text?.parts.map(({ tone }) => tone) ?? [];
          expect(
            tones.every((tone) => tone === ((light ?? 0) > 0.5 ? "dark" : "text")),
            key,
          ).toBe(true);
        }
      }
    }
  });

  it("moves a copy of a pilot only over its own line, and shows its words only there", () => {
    for (const k of [0, 1] as const) {
      for (let shot = shotOf("wish"); shot <= shotOf("on"); shot += 0.02) {
        const picture = formsOf({ ...START, shot })[k];
        for (const [first, second] of [
          ["Ada OS1", "Ada OS2"],
          ["Eli KV3", "Eli KV4"],
        ] as const) {
          if (strengthOf(picture, `pilot ${second}`) > 0) {
            const [from, copy] = [first, second].map((key) => boxOf(picture, `pilot ${key}`));
            const goal = boxOf(formsOf(at("on"))[k], `pilot ${second}`);
            expect(copy?.left).toBeCloseTo(from?.left ?? 99, 9);
            expect(copy?.top).toBeGreaterThanOrEqual((from?.top ?? 99) - 1e-9);
            expect(copy?.top).toBeLessThanOrEqual(goal.top + 1e-9);
            const name = shown(picture).find(({ key }) => key === `name ${second}`);
            if (name !== undefined) {
              expect(Math.abs((copy?.top ?? 99) - goal.top)).toBeLessThan(0.5);
            }
            // The copy comes out from under the first row.
            const order = picture.surfaces.map(({ key }) => key);
            expect(order.indexOf(`pilot ${second}`)).toBeLessThan(order.indexOf(`pilot ${first}`));
          }
        }
      }
    }
  });

  it("does not change the number of rows while a person can read it", () => {
    const [first, second] = [shotOf("monday"), shotOf("up")];
    for (let shot = 0; shot <= shotOf("try"); shot += 0.01) {
      for (const picture of formsOf({ ...START, shot })) {
        const number = shown(picture).find(({ key }) => key === "count");
        if (number !== undefined) {
          expect(wordsOf(number)).toBe(
            shot < first ? "7 rows" : shot < second ? "2 rows" : "5 rows",
          );
        }
      }
    }
  });

  it("has cream only for the number of rows", () => {
    for (const p of [...FILM.names.map(at), ...everyState.map(([a, b]) => own(a, b))]) {
      for (const picture of formsOf(p)) {
        for (const { key, parts } of shown(picture)) {
          expect(
            parts.some(({ tone }) => tone === "answer"),
            key,
          ).toBe(key === "count");
        }
        expect(picture.surfaces.filter(({ tone }) => tone === "answer")).toEqual([]);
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
    for (const p of [...moments, ...everyState.map(([a, b]) => own(a, b))]) {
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
  it("move the condition, or take another one", () => {
    for (const [place, condition] of everyState) {
      for (const { areas } of formsOf(own(place, condition))) {
        const others = [0, 1, 2].filter((i) => i !== condition);
        expect(areas.map(({ set }) => set)).toEqual([
          { place: 1 - place },
          { place: 1 - place },
          ...others.map((i) => ({ condition: i })),
        ]);
        expect(areas.map(({ label }) => label)).toEqual([
          ...Array.from({ length: 2 }, () => `Move the condition to “${PLACES[1 - place]}”`),
          ...others.map((i) => `Take the condition “${CONDITIONS[i]?.words}”`),
        ]);
        // The two places do the same, so the keyboard stops one time.
        expect(areas.map(({ tabStop }) => tabStop)).toEqual([true, false, true, true]);
      }
    }
  });

  it("lie on the tiles, not on each other, and only in the last step", () => {
    for (const [place, condition] of everyState) {
      for (const picture of formsOf(own(place, condition))) {
        const boxes = picture.areas.map(({ corners }) => boundsOf(corners));
        const tiles = ["condition", `place ${PLACES[1 - place]}`, "other 0", "other 1"];
        for (const [i, key] of tiles.entries()) {
          const [box, tile] = [boxes[i] ?? boundsOf([]), boxOf(picture, key)];
          for (const side of ["left", "right", "top", "bottom"] as const) {
            expect(box[side]).toBeCloseTo(tile[side], 1);
          }
        }
        expect(areasOnAreas(picture.areas)).toEqual([]);
      }
    }
    for (const name of FILM.names.filter((one) => one !== "try")) {
      expect(model(at(name)).drawing.areas).toEqual([]);
    }
  });
});

describe("the words", () => {
  const [plain, where, on] = [
    withWords(null, "on"),
    withWords("day = Mon", "where"),
    withWords("day = Mon", "on"),
  ];
  const lostOf = (rows: readonly Row[]) => NAMES.filter((name) => !pilotsIn(rows).includes(name));
  const emptyIn = (rows: readonly Row[]) =>
    rows.filter(([, code]) => code === null).map(([name]) => name);

  /** What the scene says at each shot: the caption, and the note below the picture. */
  const says: Readonly<Record<string, readonly [caption: string, note?: string]>> = {
    tables: ["Five pilots and six flights.", "Chen has no flight."],
    wish: [
      "Show each pilot’s Monday flights.",
      "A pilot without a Monday flight must be in the list too.",
    ],
    on: ["“On”: pairs with the same id.", "Six flights give six pairs. Chen has none."],
    left: ["“Left” gives Chen an empty row.", "Chen has no pair. The empty cells are null."],
    monday: ["“Where” keeps only Monday.", "“Where” comes last. It tests the finished rows."],
    test: ["Chen’s day is empty: unknown.", "“Where” keeps only the rows with a yes."],
    two: ["Only two rows stay.", "Dara and Eli went too. They fly on other days."],
    lost: ["Chen came in, and went out again."],
    up: ["The condition goes up to “on”.", "Here it helps to make the pairs."],
    many: ["How many pilots are in the list?"],
    said: ["Five."],
    pass: ["Two pairs pass the condition.", "The other four flights are not on Monday."],
    add: ["Then three get an empty row.", "Chen, Dara and Eli have no Monday pair."],
    all: ["All five pilots are in the list.", "“Where” is empty now, so each row stays."],
    between: ["The empty row comes in between.", "“On” is before it. “Where” is after it."],
    meaning: [
      "The empty row comes in between.",
      "A database can use another order. The result is the same.",
    ],
    try: [
      "Click the condition to move it.",
      "The empty rows come after the condition, so they stay.",
    ],
  };

  it("stand at the right picture", () => {
    expect(Object.keys(says)).toEqual(FILM.names);
    for (const [name, [caption, note]] of Object.entries(says)) {
      const texts = shown(model(at(name)).drawing).filter(({ key }) => key.startsWith("note "));
      expect(texts.map(wordsOf), name).toEqual(note === undefined ? [] : [note]);
      const heard = new Set<string>();
      for (let t = 0; t < scene.duration; t += 0.05) {
        const frame = scene.frame(t, {});
        if ((frame.params as OuterParams).shot === shotOf(name)) {
          heard.add(frame.caption);
        }
      }
      expect([...heard], name).toEqual([caption]);
    }
  });

  it("have the right numbers and names", () => {
    expect([PILOT.length, FLIES.length]).toEqual([5, 6]);
    expect(FLIES.map(([id]) => Number(id))).not.toContain(30);
    expect(plain.filter(([, code]) => code !== null)).toHaveLength(6);
    expect(emptyIn(plain)).toEqual(["Chen"]);
    expect(read("day = Mon", PILOT[2], null)).toBeNull();
    expect(where).toHaveLength(2);
    expect(lostOf(where)).toEqual(["Chen", "Dara", "Eli"]);
    expect(FLIES.filter(([, , day]) => day !== "Mon")).toHaveLength(4);
    expect(on.filter(([, code]) => code !== null)).toHaveLength(2);
    expect(emptyIn(on)).toEqual(["Chen", "Dara", "Eli"]);
    expect(pilotsIn(on)).toEqual(NAMES);
  });

  it("say the order of the stations, as the picture has it", () => {
    const words = ["on", "left", "where"].map((id) => {
      const texts = labelsOf(model(at("on")).drawing).filter(({ key }) =>
        [`station ${id}`, `does ${id}`].includes(key),
      );
      return { y: texts[0]?.at[1] ?? Number.NaN, words: texts.map(wordsOf) };
    });
    expect(words.toSorted((a, b) => a.y - b.y).map((one) => one.words)).toEqual([
      ["on", "same id"],
      ["left", "adds the missing pilots"],
      ["where"],
    ]);
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["two", "three", "five"]);
    const answers = [{}, { says: 1 }, { says: 2 }, { says: 3 }].map((answer) =>
      captionsOf(scene, "on", answer).filter((words) => /five\.$/i.test(words)),
    );
    expect(answers).toEqual([["Five."], ["No: five."], ["No: five."], ["Right: five."]]);
  });

  it("have a true note for each choice of the person", () => {
    const notes = everyState.map(([place, condition]) => ({
      ...stateOf(place, condition),
      note: textOf(model(own(place, condition)).drawing, "note own"),
      caption: scene.frame(scene.duration, { place, condition }).caption,
    }));
    for (const [i, { rows, caption }] of notes.entries()) {
      expect(caption).toBe(
        i === 0
          ? "Click the condition to move it."
          : `${count(rows)}, ${pilotsIn(rows).length} of 5 pilots.`,
      );
    }
    const [mondayOn, nullOn, osloOn, mondayWhere, nullWhere, osloWhere] = notes;
    expect(mondayOn?.note).toBe("The empty rows come after the condition, so they stay.");
    expect(emptyIn(mondayOn?.rows ?? [])).toHaveLength(3);
    expect(nullOn?.note).toBe("No flight has an empty day, so nobody has a pair.");
    expect(emptyIn(nullOn?.rows ?? [])).toEqual(NAMES);
    expect(osloOn?.note).toBe("“On” takes only flights away. Each pilot stays.");
    expect(pilotsIn(osloOn?.rows ?? [])).toEqual(NAMES);
    expect(osloOn?.rows.length).toBeLessThan(plain.length);
    expect(mondayWhere?.note).toBe("Unknown is not a yes, so the empty row goes.");
    expect(emptyIn(mondayWhere?.rows ?? [])).toEqual([]);
    expect(nullWhere?.note).toBe("Here, this finds the pilots without a flight.");
    expect(nullWhere?.rows).toEqual([["Chen", null]]);
    expect(osloWhere?.note).toBe("“Where” takes pilots away too.");
    expect(pilotsIn(osloWhere?.rows ?? [])).toEqual(["Ada", "Dara"]);
  });
});

describe("the film", () => {
  it("rests at each shot", () => {
    expect(restsOf(scene).size).toBeGreaterThan(15);
    const stops = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.1) {
      const [now, before] = [scene.frame(t, {}), scene.frame(t - 0.05, {})].map(
        ({ params: p }) => (p as OuterParams).shot,
      );
      if (now === before && now !== undefined && Number.isInteger(now)) {
        stops.add(now);
      }
    }
    expect(FILM.names.filter((name) => !stops.has(shotOf(name)))).toEqual([]);
  });

  it("does not show the answer to the question before the person answers", () => {
    for (const name of ["up", "many"]) {
      for (const picture of formsOf(at(name))) {
        expect(textOf(picture, "count")).toBeUndefined();
        expect(KEYS.filter((key) => strengthOf(picture, `empty ${key}`) > 0)).toEqual([]);
      }
    }
  });
});
