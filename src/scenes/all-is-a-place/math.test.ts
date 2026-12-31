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
import { ANSWERS, type CubeParams, model, NONE, shotOf, type Tone } from "./math";
import { cupsAt, FIRST, NUMBERS, PLACES, partsOf, placeOf, placesWith } from "./math/cube";
import { CUP, FILM, TEA } from "./math/film";
import { scene } from "./scene";
import { tones } from "./symbols";

const START: CubeParams = { shot: 0, says: 0, place: NONE };
const at = (shot: string): CubeParams => ({ ...START, shot: shotOf(shot) });
const own = (place: number): CubeParams => ({ ...at("try"), place });
type Picture = Drawing<Tone>;
const formsOf = (p: CubeParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);
const both = [0, 1] as const;

/** The example, written here one more time, in another form: a list of sales. */
const SALES: readonly (readonly [drink: string, heat: string, day: string, cups: number])[] = [
  ["tea", "hot", "Monday", 3],
  ["tea", "cold", "Monday", 1],
  ["coffee", "hot", "Monday", 5],
  ["coffee", "cold", "Monday", 9],
  ["milk", "hot", "Monday", 4],
  ["milk", "cold", "Monday", 5],
  ["tea", "hot", "Tuesday", 2],
  ["tea", "cold", "Tuesday", 1],
  ["coffee", "hot", "Tuesday", 8],
  ["coffee", "cold", "Tuesday", 2],
  ["milk", "hot", "Tuesday", 6],
  ["milk", "cold", "Tuesday", 2],
];
const DAYS = ["Monday", "Tuesday", "all"];
const DRINKS = ["tea", "coffee", "milk", "all"];
const HEATS = ["hot", "cold", "all"];
type Name = readonly [drink: string, heat: string, day: string];
/** The names of all 36 places, in the order of the picture. */
const NAMES: readonly Name[] = DAYS.flatMap((day) =>
  DRINKS.flatMap((drink) => HEATS.map((heat): Name => [drink, heat, day])),
);
const add = (all: readonly number[]): number => all.reduce((sum, one) => sum + one, 0);
/** A sale is in a place if each name is the same, or if the place says "all". */
const isIn = (sale: Name, place: Name): boolean =>
  place.every((name, side) => name === "all" || name === sale[side]);
const nameOf = (place: number): Name => NAMES[place] ?? ["?", "?", "?"];
const cupsBy = (place: number): number =>
  add(
    SALES.filter(([drink, heat, day]) => isIn([drink, heat, day], nameOf(place))).map(
      ([, , , cups]) => cups,
    ),
  );
const isFirst = (place: number): boolean => !nameOf(place).includes("all");
/** The places that a choice makes bright, calculated from the names. */
const brightBy = (place: number): readonly number[] =>
  NUMBERS.filter((one) =>
    isFirst(place)
      ? isIn(nameOf(place), nameOf(one))
      : one === place || (isFirst(one) && isIn(nameOf(one), nameOf(place))),
  );

describe("the cube", () => {
  it("has the numbers of the example, and a sum at each place with “all”", () => {
    expect(NUMBERS.map(cupsAt)).toEqual(NUMBERS.map(cupsBy));
    expect(NUMBERS).toHaveLength(36);
    expect(NUMBERS.slice(0, 12).map(cupsAt)).toEqual([3, 1, 4, 5, 9, 14, 4, 5, 9, 12, 15, 27]);
    expect(FIRST).toEqual(NUMBERS.filter(isFirst));
    expect([FIRST.length, cupsAt(35)]).toEqual([12, 48]);
    expect(PLACES.map(placeOf)).toEqual(NUMBERS);
  });

  it("adds the same in each order of the directions", () => {
    // A place with "all" in a direction is the sum of the other places in this direction.
    for (const [place, name] of NAMES.entries()) {
      name.forEach((one, side) => {
        if (one === "all") {
          const line = NUMBERS.filter((other) =>
            nameOf(other).every((that, i) => (i === side ? that !== "all" : that === name[i])),
          );
          expect(add(line.map(cupsAt)), name.join()).toBe(cupsAt(place));
        }
      });
    }
  });

  it("has each first number in eight places, so all numbers together give eight times the cups", () => {
    for (const place of FIRST) {
      expect(placesWith(place)).toEqual(NUMBERS.filter((one) => isIn(nameOf(place), nameOf(one))));
      expect(placesWith(place)).toHaveLength(8);
      expect(partsOf(place)).toEqual([place]);
    }
    expect(add(NUMBERS.map(cupsAt))).toBe(8 * 48);
    const alls = NAMES.map((name) => name.filter((one) => one === "all").length);
    expect([0, 1, 2, 3].map((n) => alls.filter((one) => one === n).length)).toEqual([12, 16, 7, 1]);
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

const noteOf = (picture: Picture): Label<Tone> => {
  const [note] = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
  if (note === undefined) {
    throw new Error("The picture has no note.");
  }
  return note;
};
/** The area inside a closed line. */
const areaOf = (points: readonly Place[]): number =>
  Math.abs(
    add(
      points.map(([x, y], i) => {
        const [nextX, nextY] = points[(i + 1) % points.length] ?? [0, 0];
        return x * nextY - nextX * y;
      }),
    ),
  ) / 2;

/** What a picture at rest shows. */
interface State {
  /** The directions that have their sums: the columns, the rows, the sheets. */
  readonly done: readonly [heats: boolean, drinks: boolean, days: boolean];
  readonly bright: readonly number[];
  /** The places whose names are bright. Null: only the names of the days are bright. */
  readonly named: readonly number[] | null;
  readonly total: readonly [count: number, words: string] | null;
}

/** The left end of the first number of each sheet, and the way from a number to the next one. */
const LAST = formsOf(at("whole"));

/** The numbers in their sheets, the names around them, and the large number. */
function expectPicture(picture: Picture, state: State, about: string, k: 0 | 1): void {
  const { done, bright, named, total } = state;
  const [hasHeats, hasDrinks, hasDays] = done;
  const isThere = ([drink, heat, day]: Name): boolean =>
    (heat !== "all" || hasHeats) && (drink !== "all" || hasDrinks) && (day !== "all" || hasDays);

  NAMES.forEach((name, place) => {
    const [key, say] = [`cell ${place}`, `${about}: ${name.join()}`];
    const surface = surfaceOf(picture, key);
    if (!isThere(name)) {
      expect(surface, say).toBeUndefined();
      expect(textOf(picture, key), say).toBeUndefined();
      return;
    }
    const isBright = bright.includes(place);
    expect([surface?.tone, surface?.light, surface?.strength], say).toEqual([
      isFirst(place) ? "cups" : "sum",
      isBright ? 1 : 0,
      1,
    ]);
    expect(textOf(picture, key), say).toBe(`${cupsBy(place)}`);
    expect(inkOf(textIn(picture, key).parts[0]?.tone), say).toBe(isBright ? "dark" : "text");
    const [box, number] = [boxOf(picture, key), boundsIn(picture, key)];
    // The corners are only a little round.
    const full = (box.right - box.left) * (box.bottom - box.top);
    expect(areaOf(surface?.outline ?? []) / full).toBeGreaterThan(0.98);
    expect(box.bottom - box.top).toBeGreaterThan(1.7 * textIn(picture, key).size);
    expect(isInside(number, box), say).toBe(true);
    expect(middleOf(number)[0]).toBeCloseTo(middleOf(box)[0], 6);
    expect(Math.abs(middleOf(number)[1] - middleOf(box)[1])).toBeLessThan(0.5);
    // Each place stays where it is, also when new places come.
    const then = boxOf(LAST[k], key);
    expect([box.left, box.right, box.top, box.bottom], say).toEqual([
      then.left,
      then.right,
      then.top,
      then.bottom,
    ]);
  });
  expect(picture.surfaces.filter(({ key }) => key.startsWith("empty "))).toEqual([]);
  const { moving } = picture;
  expect([moving?.surfaces, moving?.lines, moving?.labels], about).toEqual([[], [], []]);

  // The names stand at their rows, columns and sheets. The names of an address are bright.
  const expectInk = (key: string, isIts: (name: Name) => boolean): void => {
    const isLit = named === null ? key.startsWith("day ") : named.map(nameOf).some(isIts);
    expect(inkOf(textIn(picture, key).parts[0]?.tone), `${about}: ${key}`).toBe(
      isLit ? "text" : "muted",
    );
  };
  const [first] = NAMES;
  DAYS.forEach((day, i) => {
    const isDay = day !== "all" || hasDays;
    const head = `day ${i}`;
    expect(textOf(picture, head)).toBe(isDay ? (day === "all" ? "all days" : day) : undefined);
    if (isDay) {
      expectInk(head, (name) => name[2] === day);
      const corner = NAMES.findIndex((name) => name[2] === day);
      expect(boundsIn(picture, head).left).toBeCloseTo(boxOf(picture, `cell ${corner}`).left, 6);
    }
    HEATS.forEach((heat, j) => {
      const isColumn = isDay && (heat !== "all" || hasHeats);
      const key = `column ${i} ${j}`;
      expect(textOf(picture, key), `${about}: ${key}`).toBe(isColumn ? heat : undefined);
      if (isColumn) {
        expectInk(key, (name) => name[2] === day && name[1] === heat);
        const top = NAMES.findIndex((name) => name[1] === heat && name[2] === day);
        const [text, box] = [boundsIn(picture, key), boxOf(picture, `cell ${top}`)];
        expect(middleOf(text)[0]).toBeCloseTo(middleOf(box)[0], 6);
        expect(text.bottom).toBeLessThan(box.top);
        expect(text.bottom).toBeGreaterThan(box.top - 4);
        expect(boundsIn(picture, head).bottom).toBeGreaterThan(text.top - 6);
        expect(text.top).toBeGreaterThan(boundsIn(picture, head).bottom);
      }
    });
  });
  DRINKS.forEach((drink, i) => {
    const isRow = drink !== "all" || hasDrinks;
    expect(textOf(picture, `row ${i}`)).toBe(isRow ? drink : undefined);
    if (isRow) {
      expectInk(`row ${i}`, (name) => name[0] === drink);
      const start = NAMES.findIndex((name) => name[0] === drink && name[2] === first?.[2]);
      const [text, box] = [boundsIn(picture, `row ${i}`), boxOf(picture, `cell ${start}`)];
      expect(text.right).toBeLessThan(box.left - 0.4);
      expect(Math.abs(text.left - boundsOf(lettersOf(noteOf(picture))).left)).toBeLessThan(0.6);
      expect(Math.abs(middleOf(text)[1] - middleOf(box)[1])).toBeLessThan(0.6);
    }
  });

  const note = boundsOf(lettersOf(noteOf(picture)));
  const last = boxOf(LAST[k], "cell 35");
  expect(note.top).toBeGreaterThan(last.bottom + 6);
  expect(note.bottom).toBeLessThan(48.7);

  const totals = labelsOf(picture).filter(({ key }) => /^(total|unit) /.test(key));
  expect(totals.map(wordsOf), about).toEqual(total === null ? [] : [`${total[0]}`, total[1]]);
  const [number, unit] = totals.map((text) => boundsOf(lettersOf(text)));
  if (number !== undefined && unit !== undefined) {
    // It stands beside the numbers, or between them and the note.
    if (k === 0) {
      expect(number.top).toBeGreaterThan(boxOf(picture, "cell 24").top);
      expect(unit.bottom).toBeLessThan(last.bottom);
      expect(number.left).toBeGreaterThan(last.right + 3);
      expect(unit.top).toBeGreaterThan(number.bottom);
      expect(unit.top).toBeLessThan(number.bottom + 5);
      expect(unit.left - number.left).toBeLessThan(1);
    } else {
      expect(number.top).toBeGreaterThan(last.bottom + 1);
      expect(number.bottom).toBeLessThan(note.top);
      expect(Math.abs(number.bottom - unit.bottom)).toBeLessThan(1);
      expect(unit.left - number.right).toBeGreaterThan(1);
      expect(unit.left - number.right).toBeLessThan(3);
    }
  }
}

const EACH = [true, true, true] as const;
/** The places with hot tea on Monday. */
const EIGHT = [0, 2, 9, 11, 24, 26, 33, 35];
const film: Readonly<Record<string, State>> = {
  start: { done: [false, false, false], bright: NUMBERS, named: null, total: null },
  heats: { done: [true, false, false], bright: NUMBERS, named: null, total: null },
  drinks: { done: [true, true, false], bright: NUMBERS, named: null, total: null },
  days: { done: EACH, bright: NUMBERS, named: null, total: null },
  whole: { done: EACH, bright: NUMBERS, named: null, total: [36, "places"] },
  one: { done: EACH, bright: [0, 1, 12, 13, 26], named: [26], total: [7, "cups"] },
  ask: { done: EACH, bright: [0], named: [0], total: null },
  said: { done: EACH, bright: EIGHT, named: EIGHT, total: [8, "numbers"] },
  add: { done: EACH, bright: NUMBERS, named: null, total: [48, "cups sold"] },
  back: { done: EACH, bright: [0, 1, 12, 13, 26], named: [26], total: [7, "cups"] },
  try: { done: EACH, bright: [0, 1, 12, 13, 26], named: [26], total: [7, "cups"] },
};

describe("the picture", () => {
  it("has the right numbers and names at each rest of the film", () => {
    expect(Object.keys(film)).toEqual(FILM.names);
    for (const [name, state] of Object.entries(film)) {
      for (const k of both) {
        expectPicture(formsOf(at(name))[k], state, name, k);
      }
    }
    expect([nameOf(TEA), nameOf(CUP)]).toEqual([
      ["tea", "all", "all"],
      ["tea", "hot", "Monday"],
    ]);
  });

  it("has the right bright numbers and the right total for each choice of the person", () => {
    for (const place of NUMBERS) {
      const bright = brightBy(place);
      const named = isFirst(place) ? bright : [place];
      const state = {
        done: EACH,
        bright,
        named,
        total: [cupsBy(place), cupsBy(place) === 1 ? "cup" : "cups"] as const,
      };
      for (const k of both) {
        expectPicture(formsOf(own(place))[k], state, `place ${place}`, k);
      }
    }
  });

  it("belongs to the film until the last shot, and then to the person", () => {
    const shot = shotOf("try") - 0.5;
    formsOf({ ...own(5), shot }).forEach((picture, k) => {
      expect(picture.surfaces).toEqual(formsOf({ ...START, shot })[k]?.surfaces);
      expect(picture.areas).toEqual([]);
    });
    for (let t = 0; t < scene.duration; t += 0.1) {
      const { params, controls } = scene.frame(t, {});
      const isOwn = (params as CubeParams).shot === shotOf("try");
      expect(controls.includes("place"), `${t}`).toBe(isOwn);
    }
  });

  it("has three equal sheets, with a wider space between two sheets", () => {
    for (const picture of LAST) {
      const box = (place: number): Sides => boxOf(picture, `cell ${place}`);
      const [across, down, sheet] = [
        box(1).left - box(0).left,
        box(3).top - box(0).top,
        box(12).left - box(0).left,
      ];
      const { left, right, top, bottom } = box(0);
      const space = across - (right - left);
      expect(space).toBeGreaterThan(0.3);
      expect(space).toBeLessThan(1);
      expect(down - (bottom - top)).toBeGreaterThan(0.3);
      expect(box(12).left - box(2).right).toBeGreaterThan(4 * space);
      for (const place of NUMBERS) {
        const [day, row, column] = [
          Math.floor(place / 12),
          Math.floor((place % 12) / 3),
          place % 3,
        ];
        expect(box(place).left).toBeCloseTo(left + day * sheet + column * across, 6);
        expect(box(place).top).toBeCloseTo(top + row * down, 6);
        expect(box(place).right - box(place).left).toBeCloseTo(right - left, 6);
        expect(box(place).bottom - box(place).top).toBeCloseTo(bottom - top, 6);
      }
    }
  });

  it("has clear texts at each rest", () => {
    for (const p of [...FILM.names.map(at), ...NUMBERS.map(own)]) {
      for (const k of both) {
        for (const { key, size, strength } of labelsOf(formsOf(p)[k])) {
          expect(strength, key).toBe(1);
          const least = key.startsWith("total ")
            ? [15, 8]
            : /^(cell|day) /.test(key)
              ? [6, 4.2]
              : [3.5, 2.9];
          expect(size, key).toBeGreaterThanOrEqual(least[k] ?? 0);
        }
      }
    }
  });

  /** [the shot before, the shot, the side that gets "all", the names that have a number there already] */
  const MOVES = [
    ["start", "heats", 1, (name: Name) => name[0] !== "all" && name[2] !== "all"],
    ["heats", "drinks", 0, (name: Name) => name[2] !== "all"],
    ["drinks", "days", 2, () => true],
  ] as const;
  it.each(both)(
    "adds each number of a direction at the new place, one after the other, in form %i",
    (k) => {
      const middleAt = (place: number): Place => middleOf(boxOf(LAST[k], `cell ${place}`));
      const away = (a: Place, b: Place): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
      for (const [before, after, side, isThere] of MOVES) {
        const parts = NUMBERS.filter((place) => {
          const name = nameOf(place);
          return name[side] !== "all" && isThere(name);
        });
        const goalOf = (place: number): number =>
          NAMES.findIndex((name) =>
            name.every((one, i) => one === (i === side ? "all" : nameOf(place)[i])),
          );
        const goals = [...new Set(parts.map(goalOf))];
        /** The numbers that have arrived at a place, in their order. */
        const arrived = new Map(goals.map((goal) => [goal, [] as number[]]));
        const ways = new Map(parts.map((place) => [place, [] as Place[]]));
        const steps = 120;
        for (let i = 1; i < steps; i += 1) {
          const shot = shotOf(before) + i / steps;
          const say = `${after} ${i}`;
          const picture = formsOf({ ...START, shot })[k];
          const { surfaces = [], lines = [], labels = [] } = picture.moving ?? {};
          for (const { key, tone, light, strength } of surfaces) {
            const [, from = -1, , to = -1] = key.split(" ").map(Number);
            expect(parts, say).toContain(from);
            expect(to, say).toBe(goalOf(from));
            expect([tone, light], say).toEqual([isFirst(from) ? "cups" : "sum", 1]);
            // It has its number all the time, and its edge hides what is around it.
            const text = labels.find((label) => label.key === key);
            expect([text && wordsOf(text), text?.parts[0]?.tone, text?.strength], say).toEqual([
              `${cupsBy(from)}`,
              "dark",
              strength,
            ]);
            const box = boxOf(picture, key);
            expect(isInside(boundsOf(lettersOf(text as Label<Tone>)), box)).toBe(true);
            const edge = lines.find((line) => line.key === key);
            expect([edge?.tone, edge?.strength], say).toEqual(["ground", strength]);
            expect(edge?.width).toBeGreaterThan(0.6);
            expect(edge?.width).toBeLessThan(1);
            const at = middleOf(box);
            expect(away(middleOf(boundsOf(edge?.points ?? [])), at)).toBeLessThan(1e-6);
            ways.get(from)?.push(at);
            const there = arrived.get(to) ?? [];
            if (away(at, middleAt(to)) < 0.001 && !there.includes(from)) {
              there.push(from);
            }
          }

          for (const goal of goals) {
            const there = arrived.get(goal) ?? [];
            const covers = surfaces.filter(
              ({ key }) =>
                key.endsWith(` to ${goal}`) &&
                away(middleOf(boxOf(picture, key)), middleAt(goal)) < 0.001,
            );
            const texts = picture.labels.filter(
              ({ key }) => key === `cell ${goal}` || key.startsWith(`cell ${goal} after`),
            );
            const sum = surfaceOf(picture, `cell ${goal}`)?.strength ?? 0;
            const empty = surfaceOf(picture, `empty ${goal}`)?.strength ?? 0;
            if (covers.length === 0) {
              // The place shows the sum of the numbers that have come. Before the first one, it is empty.
              expect(
                texts.map((text) => [wordsOf(text), text.strength]),
                say,
              ).toEqual(there.length === 0 ? [] : [[`${add(there.map(cupsBy))}`, 1]]);
              expect(sum, say).toBe(there.length === 0 ? 0 : 1);
              expect(there.length > 0 ? empty === 0 : i < steps / 10 || empty === 1, say).toBe(
                true,
              );
            }
            // A sum changes only below the number that has just come.
            const isStill = [sum, ...texts.map(({ strength }) => strength)].every(
              (strength) => strength < 0.001 || strength > 0.999,
            );
            expect(isStill || covers.some(({ strength }) => strength > 0.999), say).toBe(true);
          }
        }

        for (const [goal, there] of arrived) {
          // The next one comes first, and none is left out.
          const all = parts.filter((place) => goalOf(place) === goal);
          expect(there, `${after}: ${goal}`).toEqual(all.toReversed());
        }
        for (const [place, way] of ways) {
          // It starts at its own place, goes straight along the direction, and never jumps.
          const [from, to] = [middleAt(place), middleAt(goalOf(place))];
          expect(away(way[0] ?? [99, 99], from)).toBeLessThan(0.5);
          expect(away(way.at(-1) ?? [99, 99], to)).toBeLessThan(0.001);
          const still = side === 0 ? 0 : 1;
          expect(way.every((one) => Math.abs(one[still] - from[still]) < 1e-6)).toBe(true);
          const along = way.map((one) => one[still === 0 ? 1 : 0]);
          const moves = along.slice(1).map((one, i) => one - (along[i] ?? 0));
          expect(Math.min(...moves)).toBeGreaterThanOrEqual(0);
          expect(Math.max(...moves)).toBeLessThan((k === 0 ? 480 : 280) / steps);
        }
      }
    },
  );

  it("changes the ink of a number only while its ground is between dark and bright", () => {
    for (let shot = shotOf("whole"); shot < shotOf("try"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const place of NUMBERS) {
          const light = surfaceOf(picture, `cell ${place}`)?.light ?? 0;
          const ink = inkOf(textIn(picture, `cell ${place}`).parts[0]?.tone);
          if (light < 0.39 || light > 0.61) {
            expect(ink).toBe(light < 0.5 ? "text" : "dark");
          }
        }
      }
    }
  });

  it("has cream only for the large number", () => {
    for (const p of [...FILM.names.map(at), ...NUMBERS.map(own)]) {
      for (const picture of formsOf(p)) {
        const cream = shown(picture).filter(({ parts }) =>
          parts.some(({ tone }) => inkOf(tone) === "answer"),
        );
        expect(cream.every(({ key }) => /^(total|unit) /.test(key))).toBe(true);
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
    expect(tones).toEqual({
      cups: "sym-1",
      sum: "sym-2",
      answer: "sym-3",
      text: "fg",
      dark: "dark",
      muted: "muted",
      empty: "ghost",
      ground: "bg",
    });
  });

  const params: fc.Arbitrary<CubeParams> = fc.oneof(
    between(0, shotOf("try")).map((shot) => ({ ...START, shot })),
    fc.constantFrom(...NUMBERS).map(own),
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
    for (const p of [...moments, ...NUMBERS.map(own)]) {
      for (const picture of formsOf(p)) {
        expect(textsOnTexts(picture), `${p.shot}, ${p.place}`).toEqual([]);
      }
    }
  });

  it.each(both)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  it("ask for a place", () => {
    for (const place of [NONE, ...NUMBERS]) {
      for (const picture of formsOf(own(place))) {
        const { areas } = picture;
        expect(areas.map(({ label, set }) => [label, set])).toEqual(
          NAMES.map((name, one) => [name.join(", "), { place: one }]),
        );
        expect(areas.flatMap(({ pressed }, i) => (pressed ? [i] : []))).toEqual(
          place === NONE ? [] : [place],
        );
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
        expect(areasOnAreas(areas)).toEqual([]);
        areas.forEach(({ corners }, one) => {
          const [area, box] = [boundsOf(corners), boxOf(picture, `cell ${one}`)];
          expect(area.left).toBeCloseTo(box.left, 6);
          expect(area.right).toBeCloseTo(box.right, 6);
          expect(area.top).toBeCloseTo(box.top, 6);
          expect(area.bottom).toBeCloseTo(box.bottom, 6);
        });
      }
    }
    expect(scene.controls.find(({ key }) => key === "place")).toMatchObject({ min: NONE, max: 35 });
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        expect(picture.areas.length > 0).toBe(name === "try");
      }
    }
  });
});

describe("the words", () => {
  const OR = "Or click one of the first 12 numbers to see its totals.";
  const says: Readonly<Record<string, readonly [caption: string, note: string]>> = {
    start: ["A small shop sold these cups.", "3 drinks, hot or cold, on 2 days: 12 numbers."],
    heats: ["Hot and cold: one more column.", "Tea on Monday: 3 + 1 = 4 cups."],
    drinks: ["All drinks: one more row.", "27 cups on Monday: 4 + 14 + 9, and also 12 + 15."],
    days: ["Both days: one more sheet.", "Each new number is Monday plus Tuesday."],
    whole: [
      "A data cube: 4 × 3 × 3 places.",
      "In SQL, “group by cube” does this, with null for “all”.",
    ],
    one: ["Now a total has an address, too.", "Tea, all, all: 3 + 1 + 2 + 1 = 7 cups."],
    ask: ["How many numbers would grow?", "Somebody buys one more hot tea on Monday."],
    said: ["It is 8 numbers: 2 × 2 × 2.", "Tea or all, hot or all, Monday or all: 2 choices each."],
    add: ["So never add all 36 numbers.", "They give 8 × 48 = 384, but the shop sold 48 cups."],
    back: ["Click a total to see its parts.", OR],
    try: ["Click a total to see its parts.", OR],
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
      const name = FILM.names[Math.ceil((params as CubeParams).shot)] ?? "?";
      heard.set(name, (heard.get(name) ?? new Set()).add(caption));
    }
    expect([...heard].map(([name, captions]) => [name, ...captions])).toEqual(
      Object.entries(says).map(([name, [caption]]) => [name, caption]),
    );
  });

  it("have the numbers of the example", () => {
    const note = (name: string) => says[name]?.[1] ?? "";
    const cups = (...name: Name) => cupsBy(NAMES.findIndex((one) => one.join() === name.join()));
    const [hot, cold] = [cups("tea", "hot", "Monday"), cups("tea", "cold", "Monday")];
    expect(note("heats")).toContain(`${hot} + ${cold} = ${cups("tea", "all", "Monday")} cups`);
    const drinks = ["tea", "coffee", "milk"].map((drink) => cups(drink, "all", "Monday"));
    const heats = ["hot", "cold"].map((heat) => cups("all", heat, "Monday"));
    expect(note("drinks")).toBe(
      `${cups("all", "all", "Monday")} cups on Monday: ${drinks.join(" + ")}, and also ${heats.join(" + ")}.`,
    );
    const tea = SALES.filter(([drink]) => drink === "tea").map((sale) => sale[3]);
    expect(note("one")).toContain(`${tea.join(" + ")} = ${cups("tea", "all", "all")} cups.`);
    const all = add(NUMBERS.map(cupsBy));
    expect(note("add")).toBe(
      `They give 8 × ${cups("all", "all", "all")} = ${all}, but the shop sold 48 cups.`,
    );
  });

  it("have the right answer to the question", () => {
    expect(ANSWERS).toEqual(["2", "4", "8"]);
    expect(scene.controls.find(({ key }) => key === "says")).toMatchObject({
      label:
        "Somebody buys one more hot tea on Monday. How many of the 36 numbers would grow by 1?",
    });
    const starts = ["It is", "No,", "No,", "Right,"];
    starts.forEach((start, answer) => {
      expect(model({ ...START, says: answer }).says).toBe(answer === 0 ? null : answer);
      const captions = captionsOf(scene, "cup", answer === 0 ? {} : { says: answer });
      expect(captions).toEqual([
        "How many numbers would grow?",
        `${start} 8 numbers: 2 × 2 × 2.`,
        "So never add all 36 numbers.",
      ]);
    });
  });

  it("say what the picture of the person shows", () => {
    const heard = new Set<string>();
    for (const place of NUMBERS) {
      const { caption } = scene.frame(scene.duration, { place });
      const [name, cups] = [nameOf(place).join(", "), cupsBy(place)];
      const expected = `${(name[0] ?? "").toUpperCase()}${name.slice(1)}: ${cups} ${cups === 1 ? "cup" : "cups"}.`;
      expect(caption).toBe(expected);
      heard.add(caption);
      const count = brightBy(place).length;
      for (const picture of formsOf(own(place))) {
        expect(textOf(picture, "note own")).toBe(
          isFirst(place)
            ? `${cups === 1 ? "This cup is" : `These ${cups} cups are`} in ${count} of the 36 numbers.`
            : `This total adds ${count === 13 ? "all" : count - 1} of the first 12 numbers.`,
        );
      }
    }
    // Each sentence has room in the picture.
    for (const words of [...heard, ...Object.values(says).map(([caption]) => caption)]) {
      const text = typeset("caption", CAPTION, words, "text", "title", { anchor: "start" });
      expect(edgesOf(text)[1], words).toBeLessThan(800 / 9);
    }
  });
});

describe("the film", () => {
  it("has names for the steps that do not give the answer away", () => {
    expect(scene.steps.map(({ title }) => title)).toEqual([
      "One more column",
      "One more row",
      "One more sheet",
      "A total has an address",
      "One more cup",
      "Your place",
    ]);
  });

  it("rests at each shot", () => {
    const all = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.05) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as CubeParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(now);
      }
    }
    expect([...all].toSorted((a, b) => a - b)).toEqual(FILM.names.map(shotOf));
  });
});
