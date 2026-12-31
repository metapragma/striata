import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Label, type Paint, wordsOf } from "../../math/drawing";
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
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, model, START as OWN, shotOf, type Tone, type WindowParams } from "./math";
import { FILM } from "./math/film";
import { COLUMNS, DAYS, FLIES, type Flight } from "./math/tables";
import { groupOf, PLACES, RULE_IDS, RULES, type RuleId, setOf, worthOf } from "./math/windows";
import { scene } from "./scene";
import { tones } from "./symbols";

const START: WindowParams = { shot: 0, says: 0, ...OWN };
const at = (shot: string): WindowParams => ({ ...START, shot: shotOf(shot) });
const own = (rule: number, row: number): WindowParams => ({ ...at("try"), rule, row });
type Picture = Drawing<Tone>;
const formsOf = (p: WindowParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

/** The rows in the set of each row, and the values. Written by hand, and compared with a database program. */
const HAND: Readonly<
  Record<RuleId, { readonly sets: readonly string[]; readonly values: readonly number[] }>
> = {
  pilot: { sets: ["03", "1", "25", "03", "4", "25"], values: [8, 4, 9, 8, 3, 9] },
  day: { sets: ["01", "01", "012", "012345", "012345", "012345"], values: [7, 7, 13, 24, 24, 24] },
  both: { sets: ["0", "1", "2", "03", "4", "25"], values: [3, 4, 6, 8, 3, 9] },
  longer: { sets: ["123", "23", "", "2", "123", "123"], values: [4, 3, 1, 2, 4, 4] },
  row: { sets: ["0", "01", "012", "0123", "01234", "012345"], values: [3, 7, 13, 18, 21, 24] },
  two: { sets: ["0", "01", "12", "23", "34", "45"], values: [3, 7, 10, 11, 8, 6] },
};
const ids = (text: string): readonly number[] => [...text].map(Number);
const ruleBy = (id: RuleId) => RULES[RULE_IDS.indexOf(id)] ?? RULES[0];
const everyState = RULES.flatMap((_, rule) => PLACES.map((row) => ({ rule, row })));

describe("the table", () => {
  it("has the rows of the scene before, in the order of the days", () => {
    expect(FLIES.map((row) => COLUMNS.map((column) => row[column]).join(" "))).toEqual([
      "10 OS1 Mon 3",
      "20 LM7 Mon 4",
      "50 KV3 Tue 6",
      "10 OS2 Fri 5",
      "40 OS1 Fri 3",
      "50 KV4 Fri 3",
    ]);
    const days = FLIES.map(({ day }) => DAYS.indexOf(day));
    expect(days.toSorted((a, b) => a - b)).toEqual(days);
  });
});

describe("a window", () => {
  it("has the sets and the values of the example", () => {
    for (const rule of RULES) {
      const { sets, values } = HAND[rule.id];
      expect(
        PLACES.map((place) => setOf(rule, place).join("")),
        rule.id,
      ).toEqual(sets);
      expect(
        PLACES.map((place) => worthOf(rule, place)),
        rule.id,
      ).toEqual(values);
    }
    expect(RULES.map(({ id }) => id)).toEqual(Object.keys(HAND));
  });

  it("has the sets of a group if the rule is the pilot, and only then", () => {
    // A group is a set that is the set of each of its members.
    const isGroup = (id: RuleId) =>
      PLACES.every((place) =>
        setOf(ruleBy(id), place).every(
          (other) => setOf(ruleBy(id), other).join() === setOf(ruleBy(id), place).join(),
        ),
      ) && PLACES.every((place) => setOf(ruleBy(id), place).includes(place));
    expect(RULE_IDS.filter(isGroup)).toEqual(["pilot"]);
    expect(PLACES.map((place) => groupOf(ruleBy("pilot"), place))).toEqual([
      { group: 0, first: 0 },
      { group: 1, first: 1 },
      { group: 2, first: 2 },
      { group: 0, first: 0 },
      { group: 3, first: 4 },
      { group: 2, first: 2 },
    ]);
  });

  const flights: fc.Arbitrary<readonly Flight[]> = fc.array(
    fc.record({
      id: fc.constantFrom(10, 20, 30),
      code: fc.constantFrom("OS1", "LM7"),
      day: fc.constantFrom(...DAYS),
      hours: fc.integer({ min: 1, max: 5 }),
    }),
    { minLength: 1, maxLength: 8 },
  );
  test.prop([flights])("has the right rule for other flights, too", (rows) => {
    const list = rows
      .toSorted((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day))
      .map((row, place) => ({ row, place }));
    const has = (id: RuleId, one: number) => {
      const spot = list[one];
      return spot === undefined
        ? []
        : list.filter((other) => ruleBy(id).has(spot, other)).map(({ place }) => place);
    };
    for (const { row, place } of list) {
      const places = (is: (other: Flight, i: number) => boolean) =>
        list.filter((other) => is(other.row, other.place)).map((other) => other.place);
      const early = (other: Flight) => DAYS.indexOf(other.day) <= DAYS.indexOf(row.day);
      expect(has("pilot", place)).toEqual(places(({ id }) => id === row.id));
      expect(has("day", place)).toEqual(places(early));
      expect(has("both", place)).toEqual(places((other) => other.id === row.id && early(other)));
      expect(has("row", place)).toEqual(places((_, i) => i <= place));
      expect(has("two", place)).toEqual(places((_, i) => i === place || i + 1 === place));
      expect(has("longer", place)).toEqual(places(({ hours }) => hours > row.hours));
    }
    // The rank is the place in the sorted list: the first one of all equal rows.
    const sorted = rows.map(({ hours }) => hours).toSorted((a, b) => b - a);
    for (const { row, place } of list) {
      expect(has("longer", place).length + 1).toBe(sorted.indexOf(row.hours) + 1);
    }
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

/** At a rest, each text is fully there, and a person can read it. */
function expectClear(picture: Picture, least: number): void {
  for (const { key, size, strength } of labelsOf(picture)) {
    expect(strength, key).toBe(1);
    expect(size, key).toBeGreaterThanOrEqual(least);
  }
}

/** A box with a text in it: both are fully there, and the ink stands out. */
function expectBox(
  picture: Picture,
  key: string,
  words: string,
  tone: Tone,
  isBright: boolean,
): void {
  expect(textOf(picture, key), key).toBe(words);
  expect(isInside(boundsIn(picture, key), boxOf(picture, key)), key).toBe(true);
  const { light, strength, tone: color } = surfaceOf(picture, key) ?? {};
  expect({ light, strength, color }, key).toEqual({
    light: isBright ? 1 : 0,
    strength: 1,
    color: tone,
  });
  expect(toneOf(picture, key)).toBe(isBright ? "dark" : "text");
}

interface State {
  readonly rule: RuleId;
  /** The rows that have their line, and the rows that the picture looks at. */
  readonly lines: string;
  readonly looks: string;
  /** A question is open: no row of the table is bright. */
  readonly asks?: true;
}
/** The table, the lines with the hours of the sets, and the values, as the rule says. */
function expectRows(picture: Picture, { rule, lines, looks, asks }: State, about: string): void {
  const { sets, values } = HAND[rule];
  const inSets = new Set(ids(looks).flatMap((look) => ids(sets[look] ?? "")));
  const top = (place: number) => boxOf(picture, `id ${place}`).top;
  for (const place of PLACES) {
    const row = FLIES[place] ?? FLIES[0];
    const isBright = asks !== true && (looks === "" || inSets.has(place));
    let end = Number.NEGATIVE_INFINITY;
    for (const column of COLUMNS) {
      const key = `${column} ${place}`;
      expectBox(picture, key, `${row[column]}`, column === "id" ? "pilot" : "flight", isBright);
      const box = boxOf(picture, key);
      expect(box.top).toBeCloseTo(top(place), 6);
      expect(box.left).toBeGreaterThan(end);
      end = box.right;
    }
    if (place > 0) {
      expect(top(place)).toBeGreaterThan(boxOf(picture, `id ${place - 1}`).bottom);
    }
    const hasLine = lines.includes(`${place}`);
    const isLook = looks.includes(`${place}`);
    for (const other of PLACES) {
      const key = `cell ${place} ${other}`;
      if (hasLine && (sets[place] ?? "").includes(`${other}`)) {
        expectBox(picture, key, `${FLIES[other]?.hours}`, "flight", isLook);
        const box = boxOf(picture, key);
        expect(box.top).toBeCloseTo(top(place), 6);
        expect(box.left).toBeGreaterThan(end);
        // It stands below the code of its flight.
        expect(textOf(picture, `head flight ${other}`)).toBe(FLIES[other]?.code);
        expect(middleOf(boundsIn(picture, `head flight ${other}`))).toBeCloseTo(middleOf(box), 1);
      } else {
        expect([textOf(picture, key), surfaceOf(picture, key)], `${about}: ${key}`).toEqual([
          undefined,
          undefined,
        ]);
      }
    }
    const shownValues = RULE_IDS.map((id) => textOf(picture, `value ${place} ${id}`));
    expect(shownValues, `${about}: value ${place}`).toEqual(
      RULE_IDS.map((id) => (hasLine && id === rule ? `${values[place]}` : undefined)),
    );
    if (hasLine) {
      expect(toneOf(picture, `head ${rule === "longer" ? "rank" : "sum"}`)).toBe("text");
      expect(toneOf(picture, `value ${place} ${rule}`)).toBe(isLook ? "answer" : "text");
      const value = boundsIn(picture, `value ${place} ${rule}`);
      expect(value.left).toBeGreaterThan(boundsIn(picture, "head flight 5").right);
      expect(value.top).toBeGreaterThan(top(place));
      expect(value.bottom).toBeLessThan(boxOf(picture, `id ${place}`).bottom);
    }
    // A line goes around the row that the picture looks at.
    const line = picture.lines.find(({ key }) => key === `look ${place}`);
    expect(line?.strength ?? 0).toBe(isLook ? 1 : 0);
    if (line !== undefined) {
      const around = boundsOf(line.points);
      expect(around.top).toBeCloseTo(top(place), 6);
      expect(around.left).toBeCloseTo(boxOf(picture, `id ${place}`).left, 6);
      expect(around.right).toBeCloseTo(end, 6);
      expect(line.tone).toBe("text");
    }
  }
  const kind = rule === "longer" ? "rank" : "sum";
  const heads = ["sum", "rank"].map((one) => textOf(picture, `head ${one}`));
  expect(heads).toEqual(
    ["sum", "rank"].map((one) => (lines !== "" && one === kind ? one : undefined)),
  );
  expect(COLUMNS.map((column) => textOf(picture, `head ${column}`))).toEqual(COLUMNS);
  expect(PLACES.map((place) => textOf(picture, `head flight ${place}`))).toEqual(
    FLIES.map(({ code }) => (lines === "" ? undefined : code)),
  );
}

const film: Readonly<Record<string, State | null>> = {
  start: { rule: "pilot", lines: "", looks: "" },
  one: { rule: "pilot", lines: "0", looks: "0" },
  each: { rule: "pilot", lines: "012345", looks: "2" },
  // The equal lines are one line there. It has its own test.
  melt: null,
  back: { rule: "pilot", lines: "012345", looks: "03" },
  day: { rule: "day", lines: "2", looks: "2" },
  ask: { rule: "day", lines: "2", looks: "0", asks: true },
  said: { rule: "day", lines: "012", looks: "01" },
  steps: { rule: "day", lines: "012345", looks: "345" },
  row: { rule: "row", lines: "012345", looks: "01" },
  two: { rule: "two", lines: "012345", looks: "3" },
  first: { rule: "longer", lines: "012345", looks: "2" },
  rank: { rule: "longer", lines: "012345", looks: "1" },
  try: { rule: "longer", lines: "012345", looks: "1" },
};

describe("the picture", () => {
  it("has the right rows, lines and values at each rest of the film", () => {
    expect(Object.keys(film)).toEqual(FILM.names);
    for (const [name, state] of Object.entries(film)) {
      if (state !== null) {
        for (const picture of formsOf(at(name))) {
          expectRows(picture, state, name);
        }
      }
    }
  });

  it("has the right rows, lines and values for each choice of the person", () => {
    for (const { rule, row } of everyState) {
      const id = RULE_IDS[rule] ?? "pilot";
      for (const picture of formsOf(own(rule, row))) {
        expectRows(picture, { rule: id, lines: "012345", looks: `${row}` }, `${id} ${row}`);
      }
    }
  });

  it("has clear texts at each rest", () => {
    for (const p of [...FILM.names.map(at), ...everyState.map(({ rule, row }) => own(rule, row))]) {
      const [wide, tall] = formsOf(p);
      expectClear(wide, 3);
      expectClear(tall, 2.5);
      for (const [picture, number, value, head] of [
        [wide, 4.8, 7.4, 4],
        [tall, 3.7, 5.2, 3.2],
      ] as const) {
        for (const { key, size } of labelsOf(picture)) {
          expect(size, key).toBeGreaterThanOrEqual(
            key.startsWith("value ")
              ? value
              : /^(id|hours|cell) /.test(key)
                ? number
                : /^head (sum|rank)/.test(key)
                  ? head
                  : 0,
          );
        }
      }
    }
  });

  it("melts equal lines into one row for each pilot", () => {
    const groups = [
      { place: 0, id: 10, cells: "03", sum: 8 },
      { place: 1, id: 20, cells: "1", sum: 4 },
      { place: 2, id: 50, cells: "25", sum: 9 },
      { place: 4, id: 40, cells: "4", sum: 3 },
    ];
    for (const [k, picture] of formsOf(at("melt")).entries()) {
      const before = formsOf(at("each"))[k] ?? picture;
      const keys = groups.flatMap(({ place, cells }) => [
        `id ${place}`,
        ...ids(cells).map((other) => `cell ${place} ${other}`),
      ]);
      expect(picture.surfaces.map(({ key }) => key).toSorted()).toEqual(keys.toSorted());
      expect(picture.lines).toEqual([]);
      groups.forEach(({ place, id, cells, sum }, i) => {
        expectBox(picture, `id ${place}`, `${id}`, "pilot", true);
        // The four rows stand where the first four rows stood.
        expect(boxOf(picture, `id ${place}`)).toEqual(boxOf(before, `id ${i}`));
        for (const other of ids(cells)) {
          expectBox(picture, `cell ${place} ${other}`, `${FLIES[other]?.hours}`, "flight", false);
          expect(boxOf(picture, `cell ${place} ${other}`).top).toBeCloseTo(
            boxOf(picture, `id ${place}`).top,
            6,
          );
        }
        expect(textOf(picture, `value ${place} pilot`)).toBe(`${sum}`);
        expect(toneOf(picture, `value ${place} pilot`)).toBe("text");
      });
      const words = shown(picture)
        .filter(({ key }) => !key.startsWith("note "))
        .map(({ key }) => key);
      expect(words.toSorted()).toEqual(
        [
          ...keys,
          ...groups.map(({ place }) => `value ${place} pilot`),
          "head id",
          "head sum",
        ].toSorted(),
      );
    }
  });

  it("keeps the texts of a melting line away while its boxes move below the others", () => {
    for (let shot = shotOf("each"); shot <= shotOf("back"); shot += 0.02) {
      for (const [k, picture] of formsOf({ ...START, shot }).entries()) {
        const rest = formsOf(at("each"))[k] ?? picture;
        const order = picture.surfaces.map(({ key }) => key);
        for (const [place, first] of [
          [3, 0],
          [5, 2],
        ] as const) {
          const key = `id ${place}`;
          if (!order.includes(key)) {
            continue;
          }
          expect(order.indexOf(key)).toBeLessThan(order.indexOf(`id ${first}`));
          const moved = Math.abs(boxOf(picture, key).top - boxOf(rest, key).top) > 0.2;
          const texts = shown(picture).filter((text) => text.key.split(" ")[1] === `${place}`);
          expect(moved && texts.length > 0, `${shot} ${key}`).toBe(false);
        }
        // The line around a row goes with the texts of the row, and comes with them.
        for (const { key, strength } of picture.lines) {
          const code = strengthOf(picture, `code ${key.split(" ")[1]}`);
          expect(strength, `${shot} ${key}`).toBeLessThanOrEqual(code + 1e-9);
        }
      }
    }
  });

  it("brings the numbers of the first line from the table", () => {
    const [table, line] = [formsOf(at("start")), formsOf(at("one"))];
    for (const k of [0, 1] as const) {
      for (const other of [0, 3]) {
        const key = `cell 0 ${other}`;
        const from = boxOf(table[k], `hours ${other}`);
        const to = boxOf(line[k], key);
        let seen = 0;
        let last = from.left;
        for (let shot = shotOf("start"); shot <= shotOf("one"); shot += 0.02) {
          const picture = formsOf({ ...START, shot })[k];
          if (surfaceOf(picture, key) !== undefined) {
            const box = boxOf(picture, key);
            expect(box.left).toBeGreaterThanOrEqual(last - 1e-9);
            expect(box.top).toBeLessThanOrEqual(from.top + 1e-9);
            expect(box.top).toBeGreaterThanOrEqual(to.top - 1e-9);
            if (seen === 0) {
              expect(from.top - box.top).toBeLessThanOrEqual(0.35 * (from.top - to.top) + 1e-9);
              expect(box.left - from.left).toBeLessThan(0.35 * (to.left - from.left));
            }
            last = box.left;
            seen += 1;
          }
        }
        expect(seen).toBeGreaterThan(5);
        expect(last).toBeCloseTo(to.left, 1);
      }
      // The sum comes after its numbers.
      for (let shot = shotOf("start"); shot <= shotOf("one"); shot += 0.02) {
        const picture = formsOf({ ...START, shot })[k];
        if (textOf(picture, "value 0 pilot") !== undefined) {
          expect(strengthOf(picture, "cell 0 3")).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it("has cream only for the values of the rows that it looks at", () => {
    for (const p of [...FILM.names.map(at), ...everyState.map(({ rule, row }) => own(rule, row))]) {
      for (const picture of formsOf(p)) {
        const cream = shown(picture).filter(({ parts }) =>
          parts.some(({ tone }) => inkOf(tone) === "answer"),
        );
        expect(cream.every(({ key }) => key.startsWith("value "))).toBe(true);
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
    expect([tones.pilot, tones.flight, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
  });

  const params: fc.Arbitrary<WindowParams> = fc.oneof(
    between(0, shotOf("try")).map((shot) => ({ ...START, shot })),
    fc.constantFrom(...everyState).map(({ rule, row }) => own(rule, row)),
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
    for (const p of [...moments, ...everyState.map(({ rule, row }) => own(rule, row))]) {
      for (const picture of formsOf(p)) {
        expect(textsOnTexts(picture), `shot ${p.shot}, rule ${p.rule}, row ${p.row}`).toEqual([]);
      }
    }
  });

  it.each([0, 1] as const)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  it("look at a row, or take another rule", () => {
    for (const { rule, row } of everyState) {
      for (const picture of formsOf(own(rule, row))) {
        const { areas } = picture;
        expect(areas.map(({ label, set }) => [label, set])).toEqual([
          ["Look at OS1 on Mon", { row: 0 }],
          ["Look at LM7 on Mon", { row: 1 }],
          ["Look at KV3 on Tue", { row: 2 }],
          ["Look at OS2 on Fri", { row: 3 }],
          ["Look at OS1 on Fri", { row: 4 }],
          ["Look at KV4 on Fri", { row: 5 }],
          ["same pilot", { rule: 0 }],
          ["up to its day", { rule: 1 }],
          ["pilot, up to day", { rule: 2 }],
          ["longer flights", { rule: 3 }],
          ["up to its row", { rule: 4 }],
          ["two rows", { rule: 5 }],
        ]);
        const pressed = areas.filter((area) => area.pressed).map(({ set }) => set);
        const isMine = [row !== OWN.row, rule !== OWN.rule];
        expect(pressed).toEqual([{ row }, { rule }].filter((_, i) => isMine[i]));
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
        for (const [name, value] of areas.flatMap(({ set }) => Object.entries(set ?? {}))) {
          const control = scene.controls.find((one) => one.key === name);
          const [min, max] =
            control !== undefined && "min" in control ? [control.min, control.max] : [];
          expect(value >= (min ?? 99) && value <= (max ?? -1), `${name} ${value}`).toBe(true);
        }
        expect(areasOnAreas(areas)).toEqual([]);
        for (const [i, { key, corners }] of areas.entries()) {
          const area = boundsOf(corners);
          if (i < 6) {
            const [first, last] = [boxOf(picture, `id ${i}`), boxOf(picture, `hours ${i}`)];
            for (const side of ["left", "top", "bottom"] as const) {
              expect(area[side]).toBeCloseTo(first[side], 6);
            }
            expect(area.right).toBeCloseTo(last.right, 6);
          } else {
            expect(area).toEqual(boxOf(picture, key));
            expect(isInside(boundsIn(picture, key), area)).toBe(true);
          }
        }
        const chips = picture.surfaces.filter(({ key }) => key.startsWith("rule "));
        expect(chips.map(({ tone }) => tone === "choice")).toEqual(RULES.map((_, i) => i === rule));
      }
    }
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        expect(picture.areas.length > 0).toBe(name === "try");
      }
    }
  });
});

describe("the words", () => {
  const says: Readonly<Record<string, readonly [caption: string, note: string]>> = {
    start: [
      "Show a total beside each flight.",
      "Six flights of four pilots. The id names the pilot.",
    ],
    one: ["First, look at one flight.", "Its window: the flights of pilot 10. 3 + 5 = 8 hours."],
    each: ["Each flight has a window.", "Each number stands in the column of its flight."],
    melt: [
      "Group by leaves one row per pilot.",
      "Four pilots, four rows. Only the id and the sum stay.",
    ],
    back: ["A window keeps all six flights.", "In SQL: sum(hours) over (partition by id)"],
    day: ["Now add all hours up to Tuesday.", "The pilot is not important here. 3 + 4 + 6 = 13."],
    ask: ["What is the total in row one?", "Its window goes up to its own day."],
    said: ["It is 7: both flights count.", "Monday comes in as a whole, so both flights show 7."],
    steps: ["The total goes up with each day.", "If day is a date: sum(hours) over (order by day)"],
    row: ["Or go up row by row.", "Now Monday has 3 and 7. Its order is not fixed."],
    two: ["Or take a row and the one before.", "KV3 and OS2: 6 + 5 = 11. The first row is alone."],
    first: ["A rank counts the longer flights.", "No flight is longer than KV3, so its rank is 1."],
    rank: [
      "Two are longer: its rank is 3.",
      "OS1, OS1 and KV4 all have 3 hours, so all have rank 4.",
    ],
    try: ["Click a flight, or another window.", "rank() over (order by hours desc)"],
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
      const name = FILM.names[Math.ceil((params as WindowParams).shot)] ?? "?";
      heard.set(name, (heard.get(name) ?? new Set()).add(caption));
    }
    expect([...heard].map(([name, captions]) => [name, ...captions])).toEqual(
      Object.entries(says).map(([name, [caption]]) => [name, caption]),
    );
  });

  it("have the numbers of the model", () => {
    const hours = (id: RuleId, place: number) =>
      setOf(ruleBy(id), place).map((other) => FLIES[other]?.hours);
    const sum = (id: RuleId, place: number) =>
      `${hours(id, place).join(" + ")} = ${worthOf(ruleBy(id), place)}`;
    const notes = Object.fromEntries(Object.entries(says).map(([name, [, note]]) => [name, note]));
    const pilots = new Set(FLIES.map(({ id }) => id));
    expect([FLIES.length, pilots.size]).toEqual([6, 4]);
    expect(notes.one).toContain(`pilot ${FLIES[0].id}. ${sum("pilot", 0)} hours.`);
    expect(notes.back).toBe(`In SQL: ${ruleBy("pilot").sql}`);
    expect(notes.day).toContain(` ${sum("day", 2)}.`);
    expect([FLIES[0].code, FLIES[1].code, FLIES[2].code, FLIES[3].code]).toEqual([
      "OS1",
      "LM7",
      "KV3",
      "OS2",
    ]);
    expect([FLIES[0].day, FLIES[1].day, FLIES[2].day]).toEqual(["Mon", "Mon", "Tue"]);
    expect(notes.said).toContain(`show ${worthOf(ruleBy("day"), 1)}.`);
    expect(notes.steps).toBe(`If day is a date: ${ruleBy("day").sql}`);
    expect(notes.row).toContain(`${worthOf(ruleBy("row"), 0)} and ${worthOf(ruleBy("row"), 1)}.`);
    expect(notes.two).toContain(`KV3 and OS2: ${sum("two", 3)}.`);
    expect(setOf(ruleBy("two"), 0)).toEqual([0]);
    expect(notes.first).toContain(`is ${worthOf(ruleBy("longer"), 2)}.`);
    expect([worthOf(ruleBy("longer"), 1), setOf(ruleBy("longer"), 1).length]).toEqual([3, 2]);
    const last = FLIES.filter((_, place) => worthOf(ruleBy("longer"), place) === 4);
    expect(last.map(({ code, hours }) => `${code} ${hours}`)).toEqual(["OS1 3", "OS1 3", "KV4 3"]);
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["3", "7", "24"]);
    const control = scene.controls.find(({ key }) => key === "says");
    expect(control).toMatchObject({ label: "Which total stands beside the first flight?" });
    const right = ANSWERS.indexOf(`${worthOf(ruleBy("day"), 0)}` as "7") + 1;
    expect(right).toBe(2);
    for (const answer of [0, 1, 2, 3]) {
      expect(model({ ...START, says: answer }).says).toBe(answer === 0 ? null : answer);
      const captions = captionsOf(scene, "day", answer === 0 ? {} : { says: answer });
      expect(captions.filter((words) => /both flights/.test(words))).toEqual([
        `${answer === 0 ? "It is" : answer === right ? "Right," : "No,"} 7: both flights count.`,
      ]);
    }
  });

  it("say what the picture of the person shows", () => {
    for (const { rule, row } of everyState) {
      const id = RULE_IDS[rule] ?? "pilot";
      const { sets, values } = HAND[id];
      const { caption } = scene.frame(scene.duration, { rule, row });
      const hours = ids(sets[row] ?? "").map((other) => FLIES[other]?.hours);
      const count = ["No flight is", "1 flight is", "2 flights are", "3 flights are"][hours.length];
      expect(caption).toBe(
        rule === OWN.rule && row === OWN.row
          ? "Click a flight, or another window."
          : id === "longer"
            ? `${count} longer, so rank ${values[row]}.`
            : hours.length === 1
              ? `Only its own ${values[row]} hours.`
              : `${hours.join(" + ")} = ${values[row]} hours.`,
      );
      for (const picture of formsOf(own(rule, row))) {
        expect(textOf(picture, "note own")).toBe(
          {
            pilot: "sum(hours) over (partition by id)",
            day: "sum(hours) over (order by day)",
            both: "sum(hours) over (partition by id order by day)",
            row: "sum(hours) over (order by day rows unbounded preceding)",
            two: "sum(hours) over (order by day rows 1 preceding)",
            longer: "rank() over (order by hours desc)",
          }[id],
        );
      }
    }
  });
});

describe("the film", () => {
  it("rests at each shot", () => {
    const all = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.05) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as WindowParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(now);
      }
    }
    expect([...all].toSorted((a, b) => a - b)).toEqual(FILM.names.map(shotOf));
  });
});
