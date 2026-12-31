import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, type Place, wordsOf } from "../../math/drawing";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { type ColumnsParams, GUESSES, model, shotOf } from "./math";
import {
  ALL_VALUES,
  type Column,
  functionsOf,
  kindOf,
  type Picks,
  pairsOf,
  SETTINGS,
  STATEMENTS,
  SUMS,
} from "./math/columns";
import { FILM } from "./math/film";
import { scene } from "./scene";

type Picture = Drawing<string>;

const NOBODY: ColumnsParams = { shot: 0, guess: 0, wifi: 1, size: 2, sound: 0 };
const LAST = FILM.names.length - 1;
const at = (shot: string, person: Partial<ColumnsParams> = {}) =>
  model({ ...NOBODY, ...person, shot: shotOf(shot) });
const both = ({ drawing, tall }: ReturnType<typeof model>) =>
  [
    [drawing, 800 / 9],
    [tall, 40],
  ] as const;

/** All that a person can pick. */
const PERSONS = [0, 1, 2].flatMap((wifi) =>
  [0, 1, 2, 3].flatMap((size) => [0, 1, 2].map((sound) => ({ wifi, size, sound }))),
);
type Person = (typeof PERSONS)[number];
const NAMES = ["wifi", "size", "sound"] as const;
/** The functions that have all picks of the person, from the tables with only allowed words. */
const fitting = (person: Person): number =>
  rightTables.filter((words) =>
    NAMES.every((name, i) => [undefined, words[i]].includes(wordOf(person, name))),
  ).length;
/** The value of each setting in words, written a second time by hand. */
const WORDS = { wifi: ["on", "off"], size: ["S", "M", "L"], sound: ["on", "off"] } as const;
const wordOf = (person: Person, name: (typeof NAMES)[number]): string | undefined =>
  WORDS[name][person[name] - 1];
const pickedBy = (person: Person) =>
  NAMES.flatMap((name) => {
    const value = wordOf(person, name);
    return value === undefined ? [] : [`${name} ${value}`];
  });

/*
 * The second way: all tables from the three names to the five words, and all pairs of a name and a
 * word. A table or a pair is right if each word is allowed for its name.
 */
const FIVE = ["on", "off", "S", "M", "L"];
const isAllowed = (name: string, word: string): boolean =>
  name === "size" ? "SML".includes(word) : word.startsWith("o");
const TABLES = FIVE.flatMap((a) => FIVE.flatMap((b) => FIVE.map((c) => [a, b, c] as const)));
const rightTables = TABLES.filter((words) =>
  words.every((word, i) => isAllowed(NAMES[i] ?? "", word)),
);
const rightPairs = NAMES.flatMap((name) =>
  FIVE.filter((word) => isAllowed(name, word)).map((word) => `${name} ${word}`),
);
const inWords = (picks: Picks): readonly string[] =>
  SETTINGS.flatMap(({ name, values }, i) => {
    const value = values[picks[i] ?? -1];
    return value === undefined ? [] : [`${name} ${value}`];
  });

const columnsOf = (sizes: readonly number[]): readonly Column[] =>
  sizes.map((size, i) => ({
    name: `${i}`,
    values: Array.from({ length: size }, (_, n) => `${n}`),
  }));

describe("the picks", () => {
  it("are the tables and the pairs with only allowed words", () => {
    expect([...ALL_VALUES].sort()).toEqual([...FIVE].sort());
    expect(TABLES).toHaveLength(125);
    expect(functionsOf(SETTINGS).map((picks) => inWords(picks).join())).toEqual(
      expect.arrayContaining(
        rightTables.map((words) => words.map((w, i) => `${NAMES[i]} ${w}`).join()),
      ),
    );
    expect(functionsOf(SETTINGS)).toHaveLength(rightTables.length);
    expect(pairsOf(SETTINGS).map((picks) => inWords(picks).join())).toEqual(rightPairs);
    expect([rightTables.length, rightPairs.length]).toEqual([12, 7]);
  });

  test.prop([fc.array(fc.nat(4), { minLength: 1, maxLength: 4 })])(
    "are times for the functions, and plus for the pairs",
    (sizes) => {
      const columns = columnsOf(sizes);
      expect(functionsOf(columns)).toHaveLength(sizes.reduce((all, size) => all * size, 1));
      expect(pairsOf(columns)).toHaveLength(sizes.reduce((all, size) => all + size, 0));
      expect(new Set(functionsOf(columns).map((p) => p.join())).size).toBe(
        functionsOf(columns).length,
      );
      expect(new Set(pairsOf(columns).map((p) => p.join())).size).toBe(pairsOf(columns).length);
      if (sizes.length > 1) {
        expect(functionsOf(columns).every((picks) => kindOf(picks) === "function")).toBe(true);
        expect(pairsOf(columns).every((picks) => kindOf(picks) === "pair")).toBe(true);
      }
    },
  );

  it("have a proof for each even number, and none for the others", () => {
    for (const { name, values } of [...STATEMENTS, ...SUMS]) {
      const words = name.replace(" is even", "").split(" + ").map(Number);
      const number = words.reduce((sum, word) => sum + word, 0);
      expect(values).toEqual(number % 2 === 0 ? [`2 × ${number / 2}`] : []);
    }
    expect(STATEMENTS.map(({ name }) => name)).toEqual(["4 is even", "5 is even", "6 is even"]);
    expect(SUMS.map(({ name }) => name)).toEqual([1, 2, 3].map((n) => `${n} + ${n} is even`));
    // The rule: the proof for n + n is 2 × n.
    expect(SUMS.map(({ values }) => values)).toEqual([1, 2, 3].map((n) => [`2 × ${n}`]));
  });
});

const middleOf = (picture: Picture, key: string): Place => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};
/** The bright values, and the end of the line of each. */
const picksIn = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ tone, light, strength }) => tone === "value" && light > 0.99 && strength > 0.99)
    .map(({ key }) => key);
const linesIn = (picture: Picture): readonly string[] =>
  picture.lines.map(({ key }) => key.replace("line ", ""));

/** The words in the picture for each column, from the top. */
function columnsIn(picture: Picture): readonly (readonly string[])[] {
  return [0, 1, 2].map((place) => {
    const name = boxOf(picture, `name ${place}`);
    return picture.surfaces
      .filter(({ tone, strength }) => tone === "value" && strength > 0.99)
      .map(({ key }) => ({ key, at: middleOf(picture, key) }))
      .filter(({ at: [x] }) => name.left < x && x < name.right)
      .sort((one, other) => one.at[1] - other.at[1])
      .map(({ key }) => textOf(picture, `${key} word`) ?? "");
  });
}

/** The count below the columns, as text from the left to the right. */
const countIn = (picture: Picture): string =>
  picture.labels
    .filter(({ key }) => /^(size|result) (settings|statements) |^sign |^equal$/.test(key))
    .sort(
      (one, other) =>
        one.at[0] - other.at[0] + 100 * Math.sign(Math.round((one.at[1] - other.at[1]) / 9)),
    )
    .map((label) => wordsOf(label))
    .join(" ");

/** The picks of a small picture: its bright dots, from the left. */
function smallIn(picture: Picture, kind: "function" | "pair") {
  const cards = picture.surfaces.filter(({ key }) => new RegExp(`^${kind} \\d+ card$`).test(key));
  return cards.map(({ key }) => {
    const box = boxOf(picture, key);
    const dots = picture.dots.filter(({ at: place }) => isIn(place, box));
    const xs = [...new Set(dots.map(({ at: [x] }) => Math.round(x * 100)))].sort((a, b) => a - b);
    const picks = xs.map((x) => {
      const column = dots
        .filter(({ at: [other] }) => Math.round(other * 100) === x)
        .sort((one, other) => one.at[1] - other.at[1]);
      const found = column.findIndex(({ tone }) => tone === "value");
      return { size: column.length, pick: found < 0 ? null : found };
    });
    const chosen = strengthOf(picture, key.replace("card", "chosen"));
    return { sizes: picks.map(({ size }) => size), picks: picks.map(({ pick }) => pick), chosen };
  });
}

describe("the picture", () => {
  it.each(PERSONS)("shows the picks of the person, and what they are: %o", (person) => {
    const result = at("try", person);
    const picked = pickedBy(person);
    const kind = (["nothing", "pair", "open", "function"] as const)[picked.length];
    expect(result.kind).toBe(kind);
    for (const [picture] of both(result)) {
      expect(picksIn(picture)).toEqual(picked);
      expect(linesIn(picture)).toEqual(picked);
      const isPair = kind === "pair";
      expect(countIn(picture)).toBe(isPair ? "2 + 3 + 2 = 7" : "2 × 3 × 2 = 12");
      expect(textOf(picture, `result word settings ${isPair ? "+" : "×"}`)).toBe(
        isPair ? "pairs" : "functions",
      );
      const shown = smallIn(picture, isPair ? "pair" : "function");
      const other = smallIn(picture, isPair ? "function" : "pair");
      expect(other).toEqual([]);
      expect(shown.map(({ sizes }) => sizes.join())).toEqual(shown.map(() => "2,3,2"));
      expect(shown.map(({ picks }) => inWords(picks).join()).sort()).toEqual(
        (isPair
          ? rightPairs
          : rightTables.map((words) => words.map((word, i) => `${NAMES[i]} ${word}`).join())
        )
          .slice()
          .sort(),
      );
      // The bright small pictures are those that have all picks of the person.
      for (const { picks, chosen } of shown) {
        const has = picked.every((pick) => inWords(picks).includes(pick));
        expect(chosen).toBe(has && picked.length > 0 ? 1 : 0);
      }
    }
  });

  it("has only the allowed words in each column, or all five words", () => {
    for (const [picture] of both(at("one type"))) {
      expect(columnsIn(picture)).toEqual([FIVE, FIVE, FIVE]);
    }
    for (const name of ["own columns", "function", "12", "pair", "7", "back"]) {
      for (const [picture] of both(at(name))) {
        expect(columnsIn(picture), name).toEqual(NAMES.map((column) => [...WORDS[column]]));
        expect(columnsIn(picture)).toEqual(
          NAMES.map((n) => FIVE.filter((word) => isAllowed(n, word))),
        );
      }
    }
    for (const [picture] of both(at("statements"))) {
      expect(columnsIn(picture)).toEqual([["2 × 2"], [], ["2 × 3"]]);
      expect(textOf(picture, "5 is even no proof")).toBe("no proof");
    }
    for (const [picture] of both(at("rule picks"))) {
      expect(columnsIn(picture)).toEqual([["2 × 1"], ["2 × 2"], ["2 × 3"]]);
    }
  });

  it("has a line from each name to its picked value, and not through another value", () => {
    const persons = PERSONS.map((person) => at("try", person));
    const shots = FILM.names.slice(0, -1).map((name) => at(name));
    let seen = 0;
    for (const [picture] of [...persons, ...shots].flatMap(both)) {
      expect(linesIn(picture)).toEqual(picksIn(picture));
      for (const { key, points } of picture.lines) {
        seen += 1;
        const [value, from, to] = [key.replace("line ", ""), points[0], points.at(-1)];
        const place = [0, 1, 2].findIndex((i) => {
          const { left, right, bottom } = boxOf(picture, `name ${i}`);
          return (
            from !== undefined &&
            left < from[0] &&
            from[0] < right &&
            Math.abs(from[1] - bottom) < 0.01
          );
        });
        const names = [`name ${place} setting`, `name ${place} statement`, `name ${place} sum`].map(
          (k) => textOf(picture, k),
        );
        expect(
          names.some((name) => name !== undefined && value.startsWith(name)),
          key,
        ).toBe(true);
        const box = boxOf(picture, value);
        expect(to?.[0]).toBeCloseTo(box.left);
        expect(to?.[1]).toBeCloseTo((box.top + box.bottom) / 2);
        for (const surface of picture.surfaces.filter(({ tone }) => tone === "value")) {
          const other = boxOf(picture, surface.key);
          const inner = { ...other, left: other.left + 0.01 };
          expect(
            points.some((point) => isIn(point, inner)),
            key,
          ).toBe(false);
        }
      }
    }
    expect(seen).toBeGreaterThan(100);
  });
});

const params: fc.Arbitrary<ColumnsParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 40 }).map((n) => n / 40),
  guess: fc.nat(3),
  wifi: fc.nat(2),
  size: fc.nat(3),
  sound: fc.nat(2),
});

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

  it("changes nothing when the person gets the picks", () => {
    const [before, after] = [model({ ...NOBODY, shot: LAST - 1e-7 }), at("try")];
    for (const form of ["drawing", "tall"] as const) {
      const partsOf = (picture: Picture) => [
        picksIn(picture),
        countIn(picture),
        smallIn(picture, "function").map((one) => ({ ...one, chosen: Math.round(one.chosen) })),
        smallIn(picture, "pair"),
      ];
      expect(partsOf(before[form])).toEqual(partsOf(after[form]));
    }
  });

  it("has each word inside its card", () => {
    for (const name of FILM.names) {
      for (const [picture] of both(at(name))) {
        const labels = labelsOf(picture).filter(({ key }) => /^name | word$| no proof$/.test(key));
        for (const label of labels.filter(({ key }) => !key.startsWith("result"))) {
          const [left, right] = edgesOf(label);
          const middle: Place = [(left + right) / 2, label.at[1] - 0.2 * label.size];
          const around = picture.surfaces
            .map(({ key }) => boxOf(picture, key))
            .filter((box) => isIn(middle, box));
          expect(around.length, `${name}: ${label.key}`).toBeGreaterThan(0);
          for (const box of around) {
            expect(left - box.left, `${name}: ${label.key}`).toBeGreaterThan(0.8);
            expect(box.right - right, `${name}: ${label.key}`).toBeGreaterThan(0.8);
          }
        }
      }
    }
  });

  it("has the columns in the middle until the count has its place", () => {
    for (const name of FILM.names) {
      for (const [picture] of both(at(name))) {
        const [left, right] = [boxOf(picture, "name 0").left, boxOf(picture, "name 2").right];
        const hasCount = FILM.numberOf(name) >= FILM.numberOf("sizes");
        if (!hasCount) {
          expect((left + right) / 2, name).toBeCloseTo(0);
        }
      }
    }
  });

  it("has no small picture on another part", () => {
    for (const name of FILM.names) {
      for (const [picture] of both(at(name))) {
        const cards = picture.surfaces.filter(({ key }) => / (card|chosen)$/.test(key));
        const others = picture.surfaces.filter(({ key }) => !/ (card|chosen)$/.test(key));
        for (const { key } of cards) {
          const card = boxOf(picture, key);
          for (const other of others) {
            const box = boxOf(picture, other.key);
            const apart =
              card.left > box.right ||
              box.left > card.right ||
              card.top > box.bottom ||
              box.top > card.bottom;
            expect(apart, `${name}: ${key} on ${other.key}`).toBe(true);
          }
          for (const label of labelsOf(picture)) {
            const [start, end] = edgesOf(label);
            const top = label.at[1] - 0.7 * label.size;
            const beside = end < card.left || start > card.right;
            const apart = top > card.bottom || label.at[1] < card.top;
            expect(beside || apart, `${name}: ${label.key} on ${key}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("the areas for a click", () => {
  it("pick a value, and a second click removes it", () => {
    for (const person of PERSONS) {
      const { areas } = at("try", person).drawing;
      expect(areas.map(({ key }) => key)).toEqual(rightPairs);
      for (const { key, set, label } of areas) {
        const [name = "", value = ""] = key.split(" ");
        const after = { ...person, ...set };
        const was = pickedBy(person).includes(key);
        expect(pickedBy(after).includes(key)).toBe(!was);
        // The other columns do not change.
        const others = (one: Person) => pickedBy(one).filter((pick) => !pick.startsWith(name));
        expect(others(after)).toEqual(others(person));
        expect(label).toBe(was ? `${name} is ${value}. Remove it` : `Pick ${value} for ${name}`);
        const again = at("try", after).drawing.areas.find((area) => area.key === key);
        expect(pickedBy({ ...after, ...again?.set }).includes(key)).toBe(was);
      }
    }
  });

  it("lie on their values, and only at the end", () => {
    for (const [picture] of both(at("try"))) {
      for (const { key, corners } of picture.areas) {
        const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
        const sides = {
          left: Math.min(...xs),
          right: Math.max(...xs),
          top: Math.min(...ys),
          bottom: Math.max(...ys),
        };
        const inside = rightPairs.filter((pair) => isIn(middleOf(picture, pair), sides));
        expect(inside).toEqual([key]);
      }
    }
    expect(FILM.names.filter((name) => at(name).drawing.areas.length > 0)).toEqual(["try"]);
  });
});

describe("the captions", () => {
  it("say what the picks of the person are", () => {
    for (const person of PERSONS) {
      const { caption } = scene.frame(scene.duration, person);
      const picked = pickedBy(person);
      const open = NAMES.filter((name) => person[name] === 0);
      expect(caption).toBe(
        [
          "Nothing is picked yet.",
          `One pick: the pair ${picked[0]}.`,
          `No pick for ${open[0]}: ${fitting(person)} functions fit.`,
          "One in each column: a function.",
        ][picked.length],
      );
    }
  });

  it("answer what the person chose", () => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === "guess");
    const replyTo = (guess: number) => scene.frame(asked?.resumeAt ?? 0, { guess }).caption;
    expect([1, 2, 3].map(replyTo)).toEqual(
      GUESSES.map((count) => expect.stringMatching(count === rightPairs.length ? /^Right/ : /^No/)),
    );
    // The wrong answers are the count of the words, and the count of the functions.
    expect(GUESSES).toEqual([FIVE.length, rightPairs.length, rightTables.length]);
  });

  it("tell only what the picture shows at that moment", () => {
    const seen = restsOf(scene);
    const pictureAt = (caption: string): Picture => {
      const shot = seen.get(caption);
      expect(shot, caption).toBeDefined();
      return model({ ...NOBODY, shot: shot ?? 0 }).drawing;
    };
    for (const [caption, picks, count] of [
      ["A function gives a value for each.", ["wifi on", "size M", "sound off"], ""],
      ["Then size can be on. That is wrong.", ["wifi on", "size on", "sound off"], ""],
      ["No pick for sound: not a function.", ["wifi on", "size M"], ""],
      ["One in each column: a function.", ["wifi on", "size M", "sound off"], ""],
      ["How many functions are there?", ["wifi on", "size M", "sound off"], "2 × 3 × 2"],
      ["2 times 3 times 2: there are 12.", ["wifi on", "size M", "sound off"], "2 × 3 × 2 = 12"],
      ["How many such pairs are there?", ["size M"], ""],
      ["One pick in all: 2 + 3 + 2 is 7.", ["size M"], "2 + 3 + 2 = 7"],
      ["The word on is in two pairs.", ["wifi on", "sound on"], "2 + 3 + 2 = 7"],
      ["4 is even, because it is 2 × 2.", ["4 is even proof"], ""],
      ["5 has no proof: an empty column.", [], ""],
      ["“All are even” needs one in each.", [], "1 × 0 × 1"],
      ["5 has none, so “all” has no proof.", [], "1 × 0 × 1 = 0"],
      ["“Some are even” needs only one.", ["6 is even proof"], "1 + 0 + 1"],
      ["“Some”: one proof for 4, one for 6.", ["6 is even proof"], "1 + 0 + 1 = 2"],
      ["n + n is even, for each n.", SUMS.map(({ name }) => `${name} proof`), ""],
    ] as const) {
      const picture = pictureAt(caption);
      expect(picksIn(picture), caption).toEqual(picks);
      expect(countIn(picture), caption).toBe(count);
    }
    expect(columnsIn(pictureAt("Result type: one of five values."))[0]).toHaveLength(5);
  });

  it("have the count of the functions with one common type", () => {
    const note = `${textOf(at("125").drawing, "note wrong 0")}`;
    expect(note).toContain(`= ${TABLES.length} `);
    // "Most of them have a wrong value."
    expect(rightTables.length / TABLES.length).toBeLessThan(0.5);
  });
});
