import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Label, Place } from "../../math/drawing";
import { wordsOf } from "../../math/drawing";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, shotOf, type WiresParams } from "./math";
import { FILM } from "./math/film";
import {
  ALL_WIRES,
  CHOICES,
  largerWires,
  nameOf,
  type Pair,
  resultsOf,
  SECOND,
  VALUES,
} from "./math/wires";
import { scene } from "./scene";

type Picture = Drawing<string>;

const NOBODY: WiresParams = { shot: 0, guess: 0, upper: 0, lower: 0, values: 0 };
const LAST = FILM.names.length - 1;
const at = (shot: string, person: Partial<WiresParams> = {}) =>
  model({ ...NOBODY, ...person, shot: shotOf(shot) });
const both = ({ drawing, tall }: ReturnType<typeof model>) =>
  [
    [drawing, 800 / 9],
    [tall, 40],
  ] as const;

/** All that a person can set in the last step. */
const PERSONS = [0, 1].flatMap((upper) =>
  [0, 1].flatMap((lower) => CHOICES.map((_, values) => ({ upper, lower, values }))),
);

/*
 * The second way: all functions from two values to two values, for a type with only two values. A
 * function that does not look at the values gives the same if the values get new names before it or
 * after it.
 */
const BITS = [0, 1] as const;
const PAIRS = BITS.flatMap((a) => BITS.map((b) => [a, b] as const));
type Table = readonly (readonly [number, number])[];
const callOf = (table: Table, [a = 0, b = 0]: readonly number[]) => table[2 * a + b] ?? [0, 0];
const TABLES: readonly Table[] = Array.from({ length: 4 ** 4 }, (_, n) =>
  PAIRS.map((_, i) => PAIRS[Math.floor(n / 4 ** i) % 4] ?? [0, 0]),
);
const RENAMES = PAIRS.map(
  (names) =>
    (bit: number): number =>
      names[bit] ?? 0,
);
const looksNever = (table: Table): boolean =>
  RENAMES.every((rename) =>
    PAIRS.every((pair) => {
      const first = callOf(table, pair.map(rename));
      const last = callOf(table, pair).map(rename);
      return first.join() === last.join();
    }),
  );

describe("the functions with wires", () => {
  it("are all functions for which new names before and after are the same", () => {
    const found = TABLES.filter(looksNever).map((table) => JSON.stringify(table));
    const ours = ALL_WIRES.map((wires) =>
      JSON.stringify(PAIRS.map((pair) => resultsOf(wires, pair))),
    );
    expect(TABLES).toHaveLength(256);
    expect(found).toHaveLength(4);
    expect([...ours].sort()).toEqual([...found].sort());
  });

  test.prop([
    fc.constantFrom(...ALL_WIRES),
    fc.tuple(fc.string(), fc.string()),
    fc.func(fc.integer()),
  ])("give the same with new names before and after", (wires, values, rename) => {
    const before = resultsOf(wires, [rename(values[0]), rename(values[1])]);
    const after = resultsOf(wires, values).map((value) => rename(value));
    expect(before).toEqual(after);
  });

  it("have four different names", () => {
    expect(new Set(ALL_WIRES.map(nameOf)).size).toBe(4);
  });

  test.prop([fc.tuple(fc.integer(), fc.integer())])(
    "are not enough for the larger number: its wires come from the values",
    (values) => {
      const larger = Math.max(...values);
      expect(resultsOf(largerWires(values), values)).toEqual([larger, larger]);
    },
  );

  it("one test with two values tells which one it is, but not for the larger number", () => {
    const small = VALUES.small.map(Number) as unknown as Pair<number>;
    const large = VALUES.large.map(Number) as unknown as Pair<number>;
    const results = ALL_WIRES.map((wires) => resultsOf(wires, small).join());
    expect(new Set(results).size).toBe(4);
    expect(new Set(ALL_WIRES.map((wires) => resultsOf(wires, VALUES.equal).join())).size).toBe(1);
    expect(resultsOf(largerWires(small), small)).toEqual(resultsOf(SECOND, small));
    expect(resultsOf(largerWires(large), large)).not.toEqual(resultsOf(SECOND, large));
  });
});

const middleOf = (picture: Picture, key: string): Place => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
const has = (picture: Picture, key: string): boolean =>
  [...picture.surfaces, ...(picture.moving?.surfaces ?? [])].some((one) => one.key === key);

/** For each result: the input at the other end of its wire, as the picture shows it. */
function wiresIn(picture: Picture, name: string): readonly number[] {
  return [0, 1].flatMap((i) => {
    const line = picture.lines.find(({ key }) => key === `${name} wire ${i}`);
    if (line === undefined) {
      return [];
    }
    const [from, to] = [line.points[0] ?? [0, 0], line.points.at(-1) ?? [0, 0]];
    const place = boxOf(picture, `${name} place ${i}`);
    expect(from[0]).toBeCloseTo(place.left);
    expect(isIn([place.left, from[1]], place)).toBe(true);
    return [0, 1].filter((input) => {
      if (!has(picture, `${name} input ${input}`)) {
        return false;
      }
      const tile = boxOf(picture, `${name} input ${input}`);
      return Math.abs(to[0] - tile.right) < 0.01 && tile.top < to[1] && to[1] < tile.bottom;
    });
  });
}

/** The words that a person can read on a card. */
const wordsAt = (labels: readonly Label<string>[], [x, y]: Place): readonly string[] =>
  labels
    .filter(
      ({ at: [left, top], strength }) =>
        strength > 0.5 && Math.abs(left - x) < 6 && Math.abs(top - y) < 6,
    )
    .map((label) => wordsOf(label));
const inputsIn = (picture: Picture): readonly string[] =>
  [0, 1]
    .filter((i) => has(picture, `value ${i}`))
    .flatMap((i) => wordsAt(picture.labels, middleOf(picture, `value ${i}`)));
const resultsIn = (picture: Picture): readonly string[] =>
  [0, 1]
    .filter((i) => has(picture, `empty ${i}`))
    .flatMap((i) => wordsAt(picture.moving?.labels ?? [], middleOf(picture, `empty ${i}`)));

describe("the picture of a function", () => {
  it.each(PERSONS)("shows the results at the other end of the wires: %o", (person) => {
    const values = VALUES[CHOICES[person.values] ?? "animals"];
    const wanted = [values[person.upper], values[person.lower]];
    const result = at("try", person);
    expect(result.results).toEqual(wanted);
    for (const [picture] of both(result)) {
      expect(wiresIn(picture, "g")).toEqual([person.upper, person.lower]);
      expect(inputsIn(picture)).toEqual(values);
      expect(resultsIn(picture)).toEqual(wanted);
    }
  });

  it("shows results that follow from the wires in each shot, if the function is open", () => {
    let seen = 0;
    for (const name of FILM.names) {
      for (const [picture] of both(at(name))) {
        const results = resultsIn(picture);
        const wires = wiresIn(picture, has(picture, "g box") ? "g" : "f swap");
        if (results.length > 0 && !has(picture, "g inside")) {
          seen += 1;
          const inputs = inputsIn(picture);
          expect(results, name).toEqual(wires.map((input) => inputs[input]));
        }
      }
    }
    expect(seen).toBeGreaterThan(10);
  });

  it("has the wires of the larger number for each pair in the step about numbers", () => {
    for (const name of ["also 2 and 2", "9 and 9"]) {
      for (const [picture] of both(at(name))) {
        const values = inputsIn(picture).map(Number) as unknown as Pair<number>;
        expect(wiresIn(picture, "g")).toEqual(largerWires(values));
        expect(resultsIn(picture).map(Number)).toEqual([Math.max(...values), Math.max(...values)]);
      }
    }
  });

  it("shows each of the four functions one time, with its results for 1 and 2", () => {
    for (const [picture] of both(at("numbers"))) {
      const names = ALL_WIRES.map(nameOf);
      const shown = names.map((name) => wiresIn(picture, `f ${name}`));
      expect(shown).toEqual(ALL_WIRES);
      for (const [n, name] of names.entries()) {
        expect(textOf(picture, `name ${name}`)).toBe(name);
        const beside = (way: string) => [0, 1].map((i) => textOf(picture, `f ${name} ${way} ${i}`));
        expect(beside("from")).toEqual(["1", "2"]);
        expect(beside("to")).toEqual(ALL_WIRES[n]?.map((input) => VALUES.small[input]));
        // The name is below its own function, and the numbers are beside its rows.
        const box = boxOf(picture, `f ${name} box`);
        const label = labelsOf(picture).find(({ key }) => key === `name ${name}`);
        expect(label?.at[0]).toBeCloseTo((box.left + box.right) / 2, 0);
        expect(label?.at[1]).toBeGreaterThan(box.bottom);
        expect((label?.at[1] ?? 0) - box.bottom).toBeLessThan(6);
      }
      expect(textOf(picture, "count")).toBe("4");
    }
  });

  it("shows nothing of the wires while the function is closed", () => {
    for (let shot = shotOf("closed"); shot <= shotOf("ask"); shot += 0.05) {
      for (const [picture] of both(model({ ...NOBODY, shot }))) {
        expect(picture.lines, `${shot}`).toEqual([]);
        const inner = boxOf(picture, "g inside");
        const moving = picture.moving?.surfaces ?? [];
        for (const { key, strength } of moving) {
          const [x] = middleOf(picture, key);
          expect(x > inner.left && x < inner.right ? strength : 0, `${shot} ${key}`).toBe(0);
          // The color of a result would tell where it comes from.
          expect(x > inner.right && !key.endsWith(" plain") ? strength : 0).toBe(0);
        }
        expect(picture.surfaces.some(({ key }) => /place \d (first|second)$/.test(key))).toBe(
          false,
        );
      }
    }
  });
});

const params: fc.Arbitrary<WiresParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 40 }).map((n) => n / 40),
  guess: fc.nat(3),
  upper: fc.nat(1),
  lower: fc.nat(1),
  values: fc.nat(CHOICES.length - 1),
});

const cardsIn = ({ moving }: Picture) =>
  (moving?.surfaces ?? []).filter(({ key }) => key.endsWith(" card") || key.endsWith(" plain"));

describe("the picture in motion", () => {
  test.prop([params])("has all of its parts inside, and each part one time", (p) => {
    for (const [picture, right] of both(model(p))) {
      expect(outsideOf(picture, right), `${p.shot}`).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(textsOnTexts(picture), `${p.shot}`).toEqual([]);
    }
  });

  it("has no part that comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      const film = (shot: number) => model({ ...NOBODY, shot })[form];
      expect(jumpsOf(film, LAST - 0.001, "lines too")).toEqual([]);
    }
  });

  it("changes nothing when the person gets the function", () => {
    const [before, after] = [model({ ...NOBODY, shot: LAST - 1e-7 }), at("try")];
    for (const form of ["drawing", "tall"] as const) {
      expect(wiresIn(before[form], "g")).toEqual(wiresIn(after[form], "g"));
      expect(inputsIn(before[form])).toEqual(inputsIn(after[form]));
      expect(resultsIn(before[form])).toEqual(resultsIn(after[form]));
    }
  });

  it("moves each value along a wire while it goes to a result", () => {
    let seen = 0;
    for (let shot = 0; shot < LAST; shot += 0.02) {
      for (const [picture] of both(model({ ...NOBODY, shot }))) {
        for (const { key } of cardsIn(picture)) {
          const [x, y] = middleOf(picture, key);
          const near = picture.lines.map(({ points }) => {
            const [from, to] = [points[0]?.[0] ?? 0, points.at(-1)?.[0] ?? 0];
            const i = ((x - from) / (to - from)) * (points.length - 1);
            const [one, other] = [points[Math.floor(i)], points[Math.ceil(i)]];
            return one === undefined || other === undefined
              ? null
              : one[1] + (other[1] - one[1]) * (i % 1) - y;
          });
          const ways = near.filter((way) => way !== null);
          if (ways.length > 0) {
            seen += 1;
            // Two wires to one input start a little above and below its middle.
            expect(Math.min(...ways.map(Math.abs)), `${shot} ${key}`).toBeLessThan(2.1);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(100);
  });

  it("shows a value in a generic function only as T, and in the function for numbers as a number", () => {
    const seen = { generic: 0, numbers: 0 };
    for (let shot = 0; shot <= LAST; shot += 0.02) {
      const { drawing } = model({ ...NOBODY, shot });
      const inside = { left: -30, right: 30 };
      const texts = (drawing.moving?.labels ?? []).filter(
        ({ at: [x] }) => inside.left < x && x < inside.right,
      );
      const isInt = labelsOf(drawing).some(({ key }) => key === "g place 0 int");
      for (const text of texts) {
        seen[isInt ? "numbers" : "generic"] += 1;
        expect(wordsOf(text), `${shot}`).toMatch(isInt ? /^\d$/ : /^T$/);
      }
    }
    expect(Math.min(seen.generic, seen.numbers)).toBeGreaterThan(10);
  });
});

describe("the areas for a click", () => {
  const press = (person: Partial<WiresParams>, key: string) => {
    const area = at("try", person).drawing.areas.find((one) => one.key === key);
    expect(area, key).toBeDefined();
    return { person: { ...person, ...area?.set }, label: area?.label ?? "" };
  };

  it("change one wire, and a second click changes it back", () => {
    for (const person of PERSONS) {
      for (const [i, name] of (["upper", "lower"] as const).entries()) {
        const once = press(person, `result ${i}`);
        expect(once.person).toEqual({ ...person, [name]: 1 - person[name] });
        expect(press(once.person, `result ${i}`).person).toEqual(person);
        const [now, next] = person[name] === 0 ? ["first", "second"] : ["second", "first"];
        expect(once.label).toBe(
          `The ${i === 0 ? "first" : "second"} result is the ${now} input. Change it to the ${next} input`,
        );
      }
    }
  });

  it("go through all values, and come back", () => {
    let person: Partial<WiresParams> = { values: 0 };
    const seen = CHOICES.map(() => {
      const words = inputsIn(at("try", person).drawing).join(" and ");
      const next = press(person, "values");
      person = next.person;
      const after = inputsIn(at("try", person).drawing).join(" and ");
      expect(next.label).toBe(`Inputs: ${words}. Change them to ${after}`);
      return words;
    });
    expect(new Set(seen).size).toBe(CHOICES.length);
    expect(person).toEqual({ values: 0 });
  });

  it("lie on the parts that they change, and only at the end", () => {
    for (const [picture] of both(at("try"))) {
      const sidesOf = (key: string) => {
        const corners = picture.areas.find((area) => area.key === key)?.corners ?? [];
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        return {
          left: Math.min(...xs),
          right: Math.max(...xs),
          top: Math.min(...ys),
          bottom: Math.max(...ys),
        };
      };
      for (const i of [0, 1]) {
        expect(isIn(middleOf(picture, `value ${i}`), sidesOf("values"))).toBe(true);
        for (const key of [`g place ${i}`, `empty ${i}`]) {
          expect(isIn(middleOf(picture, key), sidesOf(`result ${i}`))).toBe(true);
          expect(isIn(middleOf(picture, key), sidesOf(`result ${1 - i}`))).toBe(false);
        }
      }
    }
    expect(FILM.names.filter((name) => at(name).drawing.areas.length > 0)).toEqual(["try"]);
  });
});

describe("the captions", () => {
  it("say the results of the person", () => {
    for (const person of PERSONS) {
      const { caption } = scene.frame(scene.duration, person);
      const values = VALUES[CHOICES[person.values] ?? "animals"];
      const results = `${values[person.upper]} and ${values[person.lower]}`;
      expect(caption).toBe(
        values[0] === values[1]
          ? `All four give ${results}.`
          : `For ${values.join(" and ")}: ${results}.`,
      );
    }
    // For equal values, all four functions give the same.
    const equal = CHOICES.indexOf("equal");
    const all = PERSONS.filter(({ values }) => values === equal).map(
      (person) => scene.frame(scene.duration, person).caption,
    );
    expect(new Set(all).size).toBe(1);
  });

  it("answer what the person chose", () => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === "guess");
    const replyTo = (guess: number) => scene.frame(asked?.resumeAt ?? 0, { guess }).caption;
    expect([1, 2, 3].map(replyTo)).toEqual([
      expect.stringMatching(/^No/),
      expect.stringMatching(/^Right/),
      expect.stringMatching(/^No/),
    ]);
  });

  it("tell only what the picture shows at that moment", () => {
    const seen = restsOf(scene);
    const pictureAt = (caption: string): Picture => {
      const shot = seen.get(caption);
      expect(shot, caption).toBeDefined();
      return model({ ...NOBODY, shot: shot ?? 0 }).drawing;
    };
    /** "For a and b, it gives c and d." */
    for (const [caption, inputs, results] of [
      ["For 1 and 2, it gives 2 and 2.", ["1", "2"], ["2", "2"]],
      ["What does it give for 9 and 3?", ["9", "3"], []],
      ["It cannot see that 9 is larger.", ["9", "3"], ["3", "3"]],
      ["For cat and dog: dog and dog.", ["cat", "dog"], ["dog", "dog"]],
      ["For 1 and 2, it also gives 2 and 2.", ["1", "2"], ["2", "2"]],
      ["But it can compare 9 and 3.", ["9", "3"], []],
      ["So here, one test is not enough.", ["9", "3"], ["9", "9"]],
      ["This function swaps the values.", ["cat", "dog"], ["dog", "cat"]],
      ["So it must give the key back.", ["key"], ["key"]],
    ] as const) {
      const picture = pictureAt(caption);
      expect(inputsIn(picture), caption).toEqual(inputs);
      expect(resultsIn(picture), caption).toEqual(results);
    }
    const closed = pictureAt("Here is one of the four. Which one?");
    expect(has(closed, "g inside")).toBe(true);
    expect(wiresIn(pictureAt("So each result has a wire back."), "f swap")).toEqual([1, 0]);
    expect(textOf(pictureAt("So there are only four functions."), "count")).toBe("4");
    expect(textOf(pictureAt("This one is only for numbers."), "g input 0 int")).toBe("int");
    expect(textOf(pictureAt("The type alone tells us this."), "note name 0")).toMatch(
      /parametricity/,
    );
    const one = pictureAt("Now only one T goes in.");
    expect(inputsIn(one)).toEqual(["key"]);
    expect(wiresIn(one, "g")).toEqual([0]);
    expect(one.lines).toHaveLength(1);
  });

  it("have the word parametricity only after the idea", () => {
    const first = FILM.names.findIndex((name) =>
      labelsOf(at(name).drawing).some((label) => /parametricity/.test(wordsOf(label))),
    );
    expect(FILM.names[first]).toBe("name");
  });
});
