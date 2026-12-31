import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Label, wordsOf } from "../../math/drawing";
import { between } from "../../test/arbitraries";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { GUESSES, model, type OrderParams, shotOf, type Tone } from "./math";
import { FILM, NOTES } from "./math/film";
import { ALL_GONE, answerOf, BITS, middleOf, ORDERS, rowsLeft, TABLES } from "./math/tables";
import { scene } from "./scene";

const START: OrderParams = { shot: 0, guess: 0, gone: 0, order: 0 };
const at = (shot: string): OrderParams => ({ ...START, shot: shotOf(shot) });
type Picture = Drawing<Tone>;
const formsOf = (p: OrderParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

const { speaks, flies, stops } = TABLES;
/** The rows that a person can take away, and the order that they choose. */
const own = fc.record({
  gone: fc.integer({ min: 0, max: ALL_GONE }),
  order: fc.integer({ min: 0, max: ORDERS.length }),
});
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<OrderParams> = fc.oneof(
  film,
  own.map((values) => ({ ...at("try"), ...values })),
);

/** The rows that are left, by a second way: the bits of the number as text, from the last one to the first one. */
function left(gone: number) {
  const bits = [...gone.toString(2).padStart(15, "0")].reverse().map((bit) => bit === "0");
  return {
    speaks: speaks.filter((_, i) => bits[i]),
    flies: flies.filter((_, i) => bits[6 + i]),
    stops: stops.filter((_, i) => bits[12 + i]),
  };
}
type Left = ReturnType<typeof left>;
const countBy = (keys: readonly (string | number)[], key: string | number): number =>
  keys.filter((one) => one === key).length;
/** The sizes of the three middles: for each id, and for each code, the rows of the two tables multiply. */
function sizesBy({ speaks, flies, stops }: Left): readonly [number, number, number] {
  const [spoken, flown] = [speaks.map(({ id }) => id), flies.map(({ id }) => id)];
  const [codes, stopped] = [flies.map(({ code }) => code), stops.map(({ code }) => code)];
  const sum = (keys: readonly (string | number)[], other: readonly (string | number)[]) =>
    [...new Set(keys)].reduce<number>(
      (all, key) => all + countBy(keys, key) * countBy(other, key),
      0,
    );
  return [sum(spoken, flown), sum(codes, stopped), speaks.length * stops.length];
}
/** The answer from its definition: all triples, and both conditions at the end. */
const answerBy = ({ speaks, flies, stops }: Left): readonly string[] =>
  speaks.flatMap((a) =>
    flies.flatMap((b) =>
      stops
        .filter((c) => a.id === b.id && b.code === c.code)
        .map((c) => `${a.language} ${a.id} ${b.code} ${b.day} ${c.city}`),
    ),
  );
const wordsOfRow = (row: { speaks?: number; flies?: number; stops?: number }): string => {
  const [a, b, c] = [speaks[row.speaks ?? -1], flies[row.flies ?? -1], stops[row.stops ?? -1]];
  return `${a?.language} ${a?.id} ${b?.code} ${b?.day} ${c?.city}`;
};

describe("the joins", () => {
  test.prop([own])("give the rows of the definition in each order", ({ gone }) => {
    const want = answerBy(left(gone)).toSorted();
    for (const order of ORDERS) {
      expect(answerOf(order, rowsLeft(gone)).map(wordsOfRow).toSorted()).toEqual(want);
    }
  });

  test.prop([own])("have a middle of the size that the ids and the codes say", ({ gone }) => {
    const sizes = ORDERS.map((order) => middleOf(order, rowsLeft(gone)).length);
    expect(sizes).toEqual(sizesBy(left(gone)));
  });

  it("have the sizes of the scene: 9, 3 and 18 rows in the middle, and 5 in the answer", () => {
    const { sizes, answer } = model(START);
    expect(sizes).toEqual([9, 3, 18]);
    expect(answer).toBe(5);
    expect(answerBy(left(0))).toHaveLength(5);
  });

  it("have the flights and the languages of the scene about the number of rows", () => {
    // The numbers are the ones of the scene "Join: count the rows": 9 rows, and flight 40 has no language.
    expect(sizesBy(left(0))[0]).toBe(9);
    expect(speaks.some(({ id }) => (id as number) === 40)).toBe(false);
  });
});

describe("the words", () => {
  const model0 = model(START);
  const first = answerBy(left(0))[0];

  it("tell the first row of the answer in the first step", () => {
    expect(first).toBe("Danish 10 OS2 Fri Riga");
    expect(captionsOf(scene, "one-row")).toEqual([
      "Which languages reach each stop?",
      "Pilot 10 speaks Danish.",
      "Pilot 10 flies OS2.",
      "OS2 stops in Riga.",
      "So Danish reaches Riga.",
      "Now find all such rows.",
    ]);
  });

  it("name the size of each middle, and the rows that find no stop", () => {
    const all = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
    expect(all).toContain(`${model0.sizes[0]} rows are in the middle.`);
    expect(all).toContain(`Only ${model0.sizes[1]} rows are in the middle.`);
    expect(all).toContain(`${model0.sizes[2]} rows are in the middle.`);
    const codes = stops.map(({ code }) => code as string);
    const lost = speaks.flatMap(({ id }) =>
      flies.filter((flight) => flight.id === id && !codes.includes(flight.code)),
    );
    expect(all).toContain(`${lost.length} rows find no stop.`);
    expect(all).toContain("These 5 rows are the answer.");
    expect(all).toContain("The same 5 rows.");
    expect(all).toContain("Again the same 5 rows.");
  });

  it("say in the notes what the tables have", () => {
    expect(NOTES.three).toContain(
      `Pilot 10 speaks ${countBy(
        speaks.map(({ id }) => id),
        10,
      )} `,
    );
    expect(Object.keys(speaks[0])).toEqual(["language", "id"]);
    expect(Object.keys(stops[0])).toEqual(["code", "city"]);
    expect(NOTES.columns).toBe("speaks has language and id. stops has code and city.");
  });

  it("answer each guess with the pair that is right", () => {
    const said = GUESSES.map((_, i) => captionsOf(scene, "speaks-flies", { guess: i + 1 }).at(-1));
    expect(GUESSES).toEqual(["flies and stops", "speaks and stops", "no, 9 is the smallest"]);
    expect(said).toEqual([
      "Yes: flies and stops.",
      "Yes, but with flies and stops.",
      "There is one: flies and stops.",
    ]);
  });

  test.prop([own])("name the smallest middle for the rows of the person", ({ gone, order }) => {
    const caption = captionsOf(scene, "try", { gone, order }).at(-1);
    const sizes = sizesBy(left(gone));
    const size = Math.min(...sizes);
    const names = ["speaks and flies", "flies and stops", "speaks and stops"];
    const best = names.filter((_, i) => sizes[i] === size);
    const rows = size === 1 ? "1 row." : `${size} rows.`;
    if (gone === 0) {
      expect(caption).toBe("Click on rows to take them away.");
    } else if (best.length === 1) {
      expect(caption).toBe(`Fewest: ${best[0]}, ${rows}`);
    } else {
      expect(caption).toBe(
        best.length === 2 ? `Two pairs tie with ${rows}` : `All pairs tie with ${rows}`,
      );
    }
  });
});

/** The strips of a picture: the words on each one, from left to right. */
function stripsIn(picture: Picture): readonly string[] {
  const strips = new Map<string, Label<Tone>[]>();
  for (const text of shown(picture)) {
    const strip = /^((?:one )?strip.*) (?:language|id|code|city)$/.exec(text.key)?.[1];
    if (strip !== undefined) {
      strips.set(strip, [...(strips.get(strip) ?? []), text]);
    }
  }
  return [...strips.values()].map((texts) =>
    texts
      .toSorted((a, b) => a.at[0] - b.at[0])
      .map(wordsOf)
      .join(" "),
  );
}
/** The lines of a picture that show: the two rows of each one. */
const linesIn = ({ lines }: Picture) =>
  lines
    .filter(({ strength, points }) => strength > 0.02 && points.length > 1)
    .map(({ key, ...line }) => {
      const [, a = "", i = "", b = "", j = ""] = /link (\w+) (\d) (\w+) (\d)$/.exec(key) ?? [];
      return { ...line, key, from: [a, Number(i)] as const, to: [b, Number(j)] as const };
    });
type RowOf = { readonly id?: number; readonly code?: string };
const rowOf = ([table, row]: readonly [string, number]): RowOf =>
  (TABLES[table as keyof typeof TABLES] as readonly RowOf[])[row] ?? {};

describe("the picture", () => {
  it("shows the rows of the first join, and then the rows of the answer", () => {
    const answers = answerBy(left(0)).map((row) => row.replace(/ (Mon|Tue|Fri) /, " "));
    const middles = [
      speaks.flatMap(({ language, id }) =>
        flies.filter((flight) => flight.id === id).map(({ code }) => `${language} ${id} ${code}`),
      ),
      flies.flatMap(({ id, code }) =>
        stops.filter((stop) => stop.code === code).map(({ city }) => `${id} ${code} ${city}`),
      ),
      speaks.flatMap(({ language, id }) =>
        stops.map(({ code, city }) => `${language} ${id} ${code} ${city}`),
      ),
    ];
    for (const [i, name] of ["a", "b", "c"].entries()) {
      for (const [k, picture] of formsOf(at(`${name} size`)).entries()) {
        expect(stripsIn(picture), `${name} ${k}`).toEqual(middles[i]);
        expect(textOf(picture, "middle count")).toBe(`${middles[i]?.length}`);
        expect(textOf(picture, `bill ${i} number`)).toBe(`${middles[i]?.length}`);
      }
      for (const picture of formsOf(at(`${name} closed`))) {
        expect(stripsIn(picture).toSorted()).toEqual(answers.toSorted());
        expect(textOf(picture, "answer count")).toBe("5");
        expect(textOf(picture, `bill ${i} answer`)).toBe("5");
      }
    }
  });

  it("has the rows of the answer at the same places in each order", () => {
    const placesOf = (picture: Picture) =>
      shown(picture)
        .filter(({ key }) => key.startsWith("strip"))
        .map((text) => [wordsOf(text), ...text.at.map((x) => x.toFixed(3))].join(" "))
        .toSorted();
    for (const k of [0, 1]) {
      const [a, b, c] = ["a", "b", "c"].map((name) =>
        placesOf(formsOf(at(`${name} closed`))[k] as Picture),
      );
      expect(a).toHaveLength(20);
      expect(b).toEqual(a);
      expect(c).toEqual(a);
    }
  });

  test.prop([film])("has a line only between two equal numbers, or in a product", (p) => {
    for (const { from, to } of linesIn(model(p).drawing)) {
      const [a, b] = [rowOf(from), rowOf(to)];
      if (from[0] === "speaks" && to[0] === "stops") {
        expect(Math.floor(p.shot)).toBeGreaterThanOrEqual(shotOf("c apart"));
      } else if (from[0] === "speaks") {
        expect(a.id).toBe(b.id);
      } else {
        expect(a.code).toBe(b.code);
      }
    }
  });

  it("has no line of a table that is not joined yet", () => {
    const tablesIn = (shot: string) => [
      ...new Set(linesIn(model(at(shot)).drawing).map(({ from, to }) => `${from[0]} ${to[0]}`)),
    ];
    expect(tablesIn("a")).toEqual([]);
    expect(tablesIn("a made")).toEqual(["speaks flies"]);
    expect(tablesIn("b made")).toEqual(["flies stops"]);
    expect(tablesIn("c made")).toEqual(["speaks stops"]);
    expect(tablesIn("c closed").toSorted()).toEqual(["flies stops", "speaks flies"]);
  });

  it("makes the lines and the rows quiet that are not on a way of the answer", () => {
    const ways = answerBy(left(0)).map((row) => row.split(" "));
    const isOn = (table: string, row: number): boolean => {
      const values = Object.values(TABLES[table as keyof typeof TABLES][row] ?? {}).map(String);
      return ways.some((way) => values.every((value) => way.includes(value)));
    };
    for (const name of ["a", "b", "c"]) {
      for (const picture of formsOf(at(`${name} last`))) {
        for (const { from, to, strength } of linesIn(picture)) {
          expect(strength > 0.5).toBe(isOn(...from) && isOn(...to));
        }
        const rows = picture.surfaces.filter(({ key }) => /^(speaks|flies|stops) \d$/.test(key));
        expect(rows).toHaveLength(BITS.length);
        for (const { key, light } of rows) {
          const [table = "", row] = key.split(" ");
          expect(light, key).toBe(isOn(table, Number(row)) ? 1 : 0);
        }
      }
    }
  });

  it("takes the flights away only while the product is made", () => {
    const without = FILM.names.filter((name) =>
      model(at(name)).drawing.surfaces.every(({ key }) => !key.startsWith("flies")),
    );
    expect(without).toEqual(["c apart", "c made", "c size"]);
  });

  test.prop([own])(
    "shows the person all lines, and the ways of the answer in its color",
    (values) => {
      const rest = left(values.gone);
      const [spoken, stopped] = sizesBy(rest);
      const answers = answerBy(rest);
      const ways = new Set(
        answers.flatMap((row) => {
          const [language, id, code, day] = row.split(" ");
          return [`${language} ${id} ${code} ${day}`, `${id} ${code} ${day}`];
        }),
      );
      for (const picture of formsOf({ ...at("try"), ...values })) {
        const lines = linesIn(picture);
        expect(lines).toHaveLength(spoken + stopped);
        expect(lines.filter(({ tone }) => tone === "answer")).toHaveLength(ways.size);
        expect(stripsIn(picture)).toHaveLength(
          sizesBy(rest)[values.order === 0 ? 1 : values.order - 1] ?? -1,
        );
        for (const [i, size] of sizesBy(rest).entries()) {
          expect(textOf(picture, `bill ${i} number`)).toBe(`${size}`);
          expect(textOf(picture, `bill ${i} answer`)).toBe(`${answers.length}`);
          const marks = picture.surfaces.filter(({ key }) => key.startsWith(`bill ${i} `));
          expect(marks).toHaveLength(size);
          // The line of the order that shows is the bright one.
          const isShown = i === (values.order === 0 ? 1 : values.order - 1);
          expect(marks.every(({ strength }) => strength > 0.8 === isShown)).toBe(true);
        }
        expect(textOf(picture, "middle count")).toBe(`${stripsIn(picture).length}`);
      }
    },
  );

  test.prop([own])("keeps a strip of the person bright only if it reaches the answer", (values) => {
    const answers = answerBy(left(values.gone));
    const { drawing } = model({ ...at("try"), ...values });
    const dark = drawing.surfaces.filter(
      ({ key, light }) => key.startsWith("strip") && !key.endsWith("empty") && light === 0,
    );
    const lost = new Set(dark.map(({ key }) => key.replace(/ \w+$/, ""))).size;
    const note = shown(drawing).find(({ key }) => key === "note own");
    const middle = stripsIn(drawing).length;
    if (values.gone > 0) {
      expect(note === undefined ? "" : wordsOf(note)).toBe(
        middle === 0
          ? "The middle is empty, so the answer is empty too."
          : lost === 0
            ? "Each row in the middle reaches the answer."
            : `${lost} of ${middle} in the middle ${lost === 1 ? "does" : "do"} not reach the answer.`,
      );
    }
    expect(lost).toBeLessThanOrEqual(middle);
    expect(answers.length === 0).toBe(lost === middle);
  });

  it("shows the two lines of the first row, one after the other, and then its strip", () => {
    const linesOf = (name: string) =>
      linesIn(model(at(name)).drawing).map(({ from, to }) => [rowOf(from), rowOf(to)]);
    const [id, code] = [
      [speaks[0], flies[1]],
      [flies[1], stops[0]],
    ];
    expect(linesOf("danish")).toEqual([]);
    expect(linesOf("pilot")).toEqual([id]);
    expect(linesOf("riga")).toEqual([id, code]);
    for (const picture of formsOf(at("row"))) {
      expect(stripsIn(picture)).toEqual(["Danish 10 OS2 Riga"]);
    }
  });

  it("has only the first way of the answer bright when the words speak of one way", () => {
    for (const name of ["way", "both"]) {
      const { drawing } = model(at(name));
      const bright = linesIn(drawing).filter(({ strength }) => strength > 0.5);
      expect(bright.map(({ from, to }) => [rowOf(from), rowOf(to)])).toEqual([
        [flies[1], stops[0]],
        [speaks[0], flies[1]],
      ]);
      const strips = drawing.surfaces.filter(
        ({ key, light }) => /^strip.* city$/.test(key) && light > 0.5,
      );
      expect(strips).toHaveLength(1);
    }
  });

  it("has cream only for the answer: its number, its rows in the bill, and its ways", () => {
    for (const name of FILM.names) {
      const picture = model(at(name)).drawing;
      const cream = shown(picture).filter(({ parts }) =>
        parts.some(({ tone }) => tone === "answer"),
      );
      expect(
        cream.filter(({ key }) => !/^(answer count|bill \d answer)$/.test(key)),
        name,
      ).toEqual([]);
      expect(picture.surfaces.filter(({ tone }) => tone === "answer")).toEqual([]);
      // A line gets the color when the rows of the answer are there.
      const isCream = (tone: Picture["lines"][number]["tone"]): boolean =>
        tone === "answer" || (typeof tone === "object" && tone.to === "answer" && tone.k > 0);
      const ends = [...picture.lines, ...picture.dots].some(({ tone }) => isCream(tone));
      const hasAnswer =
        name === "row" || textOf(picture, "answer count") !== undefined || name === "try";
      expect(ends, name).toBe(hasAnswer);
    }
  });

  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p) as [Picture, Picture];
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  it.each(["a", "b", "c"])(
    "has no text on another text while the answer of order %s comes",
    (name) => {
      for (let k = 0; k <= 1; k += 0.01) {
        for (const picture of formsOf({ ...START, shot: shotOf(`${name} last`) + k })) {
          expect(textsOnTexts(picture), `${name} ${k}`).toEqual([]);
        }
      }
    },
  );

  test.prop([params])("has no text on another text", (p) => {
    for (const picture of formsOf(p)) {
      expect(textsOnTexts(picture)).toEqual([]);
    }
  });

  it.each([0, 1])("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k] as Picture;
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });

  it("keeps the words of a strip inside of its part", () => {
    for (const name of ["a closed", "b size", "c size", "c closed", "row"]) {
      for (const picture of formsOf(at(name))) {
        const parts = picture.surfaces.filter(
          ({ key, strength }) => /strip/.test(key) && strength > 0.9,
        );
        for (const text of shown(picture).filter(({ key }) => /strip/.test(key))) {
          const strip = text.key.replace(/ \w+$/, "");
          const own = parts
            .filter(({ key }) => key.replace(/ \w+$/, "") === strip)
            .map(({ key }) => boxOf(picture, key));
          const wide = 0.24 * text.size * wordsOf(text).length;
          const inside = own.some(
            ({ left, right }) => left <= text.at[0] - wide && text.at[0] + wide <= right,
          );
          expect(inside, `${name}: ${wordsOf(text)}`).toBe(true);
        }
      }
    }
  });
});

describe("the clicks", () => {
  test.prop([own])("take one row away or put it back, or choose the first two tables", (values) => {
    const p = { ...at("try"), ...values };
    for (const { areas } of formsOf(p)) {
      expect(areas).toHaveLength(BITS.length + ORDERS.length);
      const now = left(values.gone);
      const total = now.speaks.length + now.flies.length + now.stops.length;
      for (const { key, label, set, pressed } of areas) {
        if (key.startsWith("row")) {
          const next = left(set.gone ?? -1);
          const after = next.speaks.length + next.flies.length + next.stops.length;
          expect(after).toBe(label.startsWith("Take away") ? total - 1 : total + 1);
          expect(set.gone).toBeLessThanOrEqual(ALL_GONE);
        } else {
          expect(pressed).toBe(set.order === values.order);
        }
      }
    }
  });

  it("are there only in the last step", () => {
    for (const name of FILM.names.filter((name) => name !== "try")) {
      expect(model(at(name)).drawing.areas).toEqual([]);
    }
  });
});

describe("the film", () => {
  it("shows the number that the caption says", () => {
    const rests = restsOf(scene);
    const seen = [...rests].flatMap(([caption, shot]) => {
      const n = /(\d+) rows (?:are in the middle|are the answer)|same (\d+) rows/.exec(caption);
      const { drawing } = model({ ...START, shot });
      const key = caption.includes("middle") ? "middle count" : "answer count";
      return n === null ? [] : [[n[1] ?? n[2], textOf(drawing, key)]];
    });
    expect(seen).toHaveLength(6);
    for (const [said, there] of seen) {
      expect(there).toBe(said);
    }
  });

  it("rests at each shot", () => {
    const stops = new Set<number | undefined>();
    for (let t = 0.05; t < scene.duration; t += 0.1) {
      const [now, before] = [scene.frame(t, {}), scene.frame(t - 0.05, {})];
      if (now.params.shot === before.params.shot) {
        stops.add(now.params.shot);
      }
    }
    // Two shots are only a way to another one: the marks of the bill come when the rows are there.
    const passed = FILM.names.filter((name) => !stops.has(shotOf(name)));
    expect(passed).toEqual(["a made", "b made", "c made"]);
  });
});
