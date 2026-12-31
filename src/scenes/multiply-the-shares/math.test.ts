import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing, Label, Place } from "../../math/drawing";
import { wordsOf } from "../../math/drawing";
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
import { ANSWERS, model, type SharesParams, shotOf, type Tone } from "./math";
import { FILM, NOTES } from "./math/film";
import {
  BASES,
  FIELDS,
  guessOf,
  LANGUAGES,
  languageAfter,
  MOST_SWAPS,
  PILOTS,
} from "./math/pilots";
import { scene } from "./scene";

const START: SharesParams = { shot: 0, most: 0, field: 0, swaps: MOST_SWAPS };
const at = (shot: string): SharesParams => ({ ...START, shot: shotOf(shot) });
type Picture = Drawing<Tone>;
const formsOf = (p: SharesParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);

/** What the person can choose in the last step. */
const own = fc.record({
  field: fc.integer({ min: 0, max: FIELDS.length }),
  swaps: fc.integer({ min: 0, max: MOST_SWAPS }),
});
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<SharesParams> = fc.oneof(
  film,
  own.map((values) => ({ ...at("try"), ...values })),
);
const ALL_SWAPS = Array.from({ length: MOST_SWAPS + 1 }, (_, i) => i);

/** The numbers of the language and of the base in a field that the person clicks on. */
const placesOf = (field: number): readonly [language: number, base: number] =>
  field === 0 ? [0, 0] : [Math.floor((field - 1) / 3), (field - 1) % 3];

/** The table by a second way: start with equal shares, and do each swap on the counts. */
function tableAfter(swaps: number): readonly (readonly number[])[] {
  const table = [0.2, 0.3, 0.5].map((share) => [20, 30, 50].map((n) => Math.round(share * n)));
  const add = (language: number, base: number, n: number) => {
    const line = table[language] ?? [];
    line[base] = (line[base] ?? 0) + n;
  };
  for (const pilot of PILOTS) {
    const { swap, base, before } = pilot;
    if (swap !== null && swap.number <= swaps) {
      add(before, base, -1);
      add(swap.after, base, 1);
    }
  }
  return table;
}

describe("the pilots", () => {
  it("are 100, and the shares of the bases and of the languages are the ones of the words", () => {
    expect(PILOTS).toHaveLength(100);
    const count = (values: readonly { readonly count: number }[]) =>
      values.reduce((sum, { count: n }) => sum + n, 0);
    expect([count(BASES), count(LANGUAGES)]).toEqual([100, 100]);
    expect(new Set(PILOTS.map(({ id }) => id)).size).toBe(100);
  });

  it("keep the count of each base and of each language in every swap", () => {
    for (const swaps of ALL_SWAPS) {
      for (const [i, { count }] of BASES.entries()) {
        expect(PILOTS.filter(({ base }) => base === i)).toHaveLength(count);
      }
      for (const [i, { count }] of LANGUAGES.entries()) {
        expect(PILOTS.filter((pilot) => languageAfter(pilot, swaps) === i)).toHaveLength(count);
      }
    }
  });

  it("swap by two: they have two bases, and each one gets the language of the other one", () => {
    for (const number of ALL_SWAPS.slice(1)) {
      const two = PILOTS.filter(({ swap }) => swap?.number === number);
      expect(two).toHaveLength(2);
      const [a, b] = two;
      expect(a?.base).not.toBe(b?.base);
      expect(a?.swap?.after).toBe(b?.before);
      expect(b?.swap?.after).toBe(a?.before);
    }
  });

  it("change all fields at the same time: after half of the swaps, each field is half way", () => {
    const tables = [0, MOST_SWAPS / 2, MOST_SWAPS].map((swaps) => tableAfter(swaps).flat());
    const [start, half, end] = tables as [number[], number[], number[]];
    for (const i of FIELDS.keys()) {
      const middle = ((start[i] ?? Number.NaN) + (end[i] ?? Number.NaN)) / 2;
      expect(Math.abs((half[i] ?? Number.NaN) - middle)).toBeLessThanOrEqual(1);
    }
  });

  it("match the guess in each field at the start, and in no field at the end", () => {
    const [start, end] = [tableAfter(0), tableAfter(MOST_SWAPS)];
    for (const field of FIELDS) {
      expect(start[field.language]?.[field.base]).toBe(guessOf(field));
    }
    // 6, 10 and 12 swaps between two bases. This is the second table of the research file.
    expect(end).toEqual([
      [20, 0, 0],
      [0, 27, 3],
      [0, 3, 47],
    ]);
  });
});

describe("the words", () => {
  const all = scene.steps.flatMap(({ id }) => captionsOf(scene, id));

  it("tell the shares, the guess and the rows of the data", () => {
    const [oslo, norwegian] = [BASES[0], LANGUAGES[0]];
    expect(all).toContain(`${oslo.count} of 100 have the base Oslo.`);
    expect(all).toContain(`${norwegian.count} of 100 speak Norwegian.`);
    expect(all).toContain(`The usual way: 20% of 20% is ${(oslo.count * norwegian.count) / 100}%.`);
    expect(all).toContain("So the guess is 4 rows.");
    expect(all).toContain("4 rows. The guess is right.");
    expect(all).toContain(`Both shares stay. Now ${tableAfter(1)[0]?.[0]} match.`);
    expect(all).toContain(`${MOST_SWAPS - 1} more swaps. Both shares stay.`);
    expect(all).toContain(`${tableAfter(MOST_SWAPS)[0]?.[0]} rows. The guess is still 4.`);
    expect(all).toContain(`The guess is 6 rows. But ${tableAfter(MOST_SWAPS)[1]?.[0]} match.`);
  });

  it("tell in the notes what the picture has", () => {
    const [start, end] = [tableAfter(0), tableAfter(MOST_SWAPS)];
    const places = `In ${BASES[0].name}, in ${BASES[1].name} and in ${BASES[2].name}`;
    expect(NOTES.mix).toBe(`${places}, 20% speak ${LANGUAGES[0].name}.`);
    expect(start[0]?.map((n, i) => n / (BASES[i]?.count ?? 0))).toEqual([0.2, 0.2, 0.2]);
    expect(NOTES.cross).toContain(` ${guessOf({ base: 0, language: 0 })} of the 100 places`);
    const names = PILOTS.filter(({ swap }) => swap?.number === 1)
      .toSorted((a, b) => a.base - b.base)
      .map(
        ({ base, swap }) =>
          `One in ${BASES[base]?.name} gets ${LANGUAGES[swap?.after ?? -1]?.name}.`,
      );
    expect(NOTES.who).toBe(names.join(" "));
    const withOslo = PILOTS.filter(
      ({ base, before, swap }) => base === 0 && before !== 0 && swap !== null && swap.number > 1,
    );
    expect(NOTES.more).toContain(`In ${withOslo.length} of them,`);
    expect(withOslo.every(({ swap }) => swap?.after === 0)).toBe(true);
    expect(end.map((line) => line[0])).toEqual([BASES[0].count, 0, 0]);
    expect(NOTES.most).toContain(`All ${end[0]?.[0]} in Oslo speak Norwegian.`);
    // "Most": more than half of the pilots of each base.
    for (const [i, { count }] of BASES.entries()) {
      expect(end[i]?.[i]).toBeGreaterThan(count / 2);
    }
  });

  it("answer the question with all counts that the two shares allow", () => {
    // The four parts of 100 pilots: both, only Oslo, only Norwegian, none. No part can be below 0.
    const possible = Array.from({ length: 101 }, (_, both) => both).filter((both) =>
      [both, 20 - both, 20 - both, 100 - 40 + both].every((part) => part >= 0),
    );
    expect(ANSWERS[1]).toBe(`${possible[0]} to ${possible.at(-1)}`);
    // The two reasons, one after the other, while the caption stands.
    const notes = ["upper", "lower"].map((name) => textOf(model(at(name)).drawing, `note ${name}`));
    expect(notes).toEqual([
      `At most ${possible.at(-1)}: there are only ${BASES[0].count} pilots in Oslo.`,
      `At least ${possible[0]}: all ${BASES[0].count} can speak another language.`,
    ]);
    const said = ANSWERS.map((_, i) =>
      captionsOf(scene, "swaps", { most: i + 1 }).find((one) => one.endsWith("it can be 0 to 20.")),
    );
    expect(said).toEqual([
      "No: it can be 0 to 20.",
      "Right: it can be 0 to 20.",
      "No: it can be 0 to 20.",
    ]);
  });

  test.prop([own])("say how good the guess is for the field of the person", ({ field, swaps }) => {
    const caption = captionsOf(scene, "try", { field, swaps }).at(-1);
    if (field === 0 && swaps === MOST_SWAPS) {
      expect(caption).toBe("Click an area. Move the slider.");
      return;
    }
    const [language, base] = placesOf(field);
    const rows = tableAfter(swaps)[language]?.[base] ?? -1;
    const guess = tableAfter(0)[language]?.[base] ?? -1;
    const word = rows === guess ? "right" : rows > guess ? "too low" : "too high";
    expect(caption).toBe(`Guess ${guess}, real ${rows}: ${word}.`);
  });

  it("stand with the note that explains them", () => {
    const notes = [...restsOf(scene)].flatMap(([caption, shot]) =>
      shown(model({ ...START, shot }).drawing)
        .filter(({ key }) => key.startsWith("note"))
        .map((note) => [caption, wordsOf(note)]),
    );
    expect(notes).toEqual([
      ["First, a database guesses it.", NOTES.need],
      ["The square is all 100 pilots.", NOTES.row],
      ["20 of 100 have the base Oslo.", NOTES.share],
      ["20 of 100 speak Norwegian.", NOTES.share],
      ["The usual way: 20% of 20% is 4%.", NOTES.cross],
      ["So the guess is 4 rows.", NOTES.blind],
      ["Each base has the same mix.", NOTES.mix],
      ["4 rows. The guess is right.", NOTES.free],
      ["Must it be 4 with these shares?", NOTES.corner],
      ["It can be 0 to 20.", NOTES.lower],
      ["Two pilots swap their languages.", NOTES.who],
      ["Both shares stay. Now 5 match.", NOTES.same],
      ["27 more swaps. Both shares stay.", NOTES.more],
      ["20 rows. The guess is still 4.", NOTES.most],
      ["A wrong guess can cost much time.", NOTES.way],
      ["The guess is 6 rows. But 0 match.", NOTES.nobody],
      ["Base and language are linked.", NOTES.depend],
      ["The shares do not show this.", NOTES.both],
      ["Some systems can count pairs too.", NOTES.many],
      ["Click an area. Move the slider.", "28 swaps of languages. All shares stay the same."],
    ]);
  });
});

type Bounds = readonly [left: number, top: number, right: number, bottom: number];
const boundsOf = (places: readonly Place[]): Bounds => [
  Math.min(...places.map(([x]) => x)),
  Math.min(...places.map(([, y]) => y)),
  Math.max(...places.map(([x]) => x)),
  Math.max(...places.map(([, y]) => y)),
];
const isIn = ([x, y]: Place, [left, top, right, bottom]: Bounds): boolean =>
  left < x && x < right && top < y && y < bottom;
/** The line around the guess. */
const guessLine = ({ lines }: Picture): Bounds | undefined => {
  const line = lines.find(({ key }) => key === "guess line");
  return line === undefined ? undefined : boundsOf(line.points);
};
const isCream = ({ tone }: Picture["dots"][number]): boolean =>
  typeof tone === "object" && tone.to === "answer" && tone.k > 0.5;

describe("the picture", () => {
  test.prop([own])("has as many dots in each field as there are rows", (values) => {
    const table = tableAfter(values.swaps);
    for (const picture of formsOf({ ...at("try"), ...values })) {
      expect(picture.dots).toHaveLength(100);
      for (const [i, { corners }] of picture.areas.entries()) {
        const inside = picture.dots.filter((dot) => isIn(dot.at, boundsOf(corners)));
        expect(inside).toHaveLength(table[Math.floor(i / 3)]?.[i % 3] ?? -1);
      }
      // The line goes around the field of the person, and only the pilots in it have the color of the answer.
      const field = boundsOf(picture.areas[Math.max(values.field - 1, 0)]?.corners ?? []);
      for (const [side, place] of (guessLine(picture) ?? []).entries()) {
        expect(place).toBeCloseTo(field[side] ?? Number.NaN, 9);
      }
      const cream = picture.dots.filter(isCream);
      expect(cream.every((dot) => isIn(dot.at, field))).toBe(true);
      expect(textOf(picture, "rows number")).toBe(`${cream.length}`);
    }
  });

  test.prop([own])("names the two conditions, and is quiet about the other pilots", (values) => {
    const [language, base] = placesOf(values.field);
    for (const picture of formsOf({ ...at("try"), ...values })) {
      const bright = shown(picture).flatMap(({ key, parts: [part] }) =>
        typeof part?.tone === "object" && part.tone.to === "text" && part.tone.k > 0.5 ? [key] : [],
      );
      expect(bright).toEqual([
        `base ${base} name`,
        `base ${base} count`,
        `language ${language} name`,
        `language ${language} count`,
      ]);
      const [one, other] = [BASES[base], LANGUAGES[language]];
      expect(textOf(picture, "query base")).toBe(`base is ${one?.name}`);
      expect(textOf(picture, `query language ${language}`)).toBe(`and language is ${other?.name}`);
      expect(textOf(picture, "guess small")).toBe(`${one?.count}% × ${other?.count}% of 100`);
      expect(textOf(picture, "note own")).toBe(
        values.swaps === 0
          ? "No swaps: each base has the same mix of languages."
          : `${values.swaps} ${values.swaps === 1 ? "swap" : "swaps"} of languages. All shares stay the same.`,
      );
      for (const dot of picture.dots) {
        expect(dot.strength).toBe(isCream(dot) ? 1 : 0.55);
      }
    }
  });

  it("changes to another field only while the strip and the numbers are away", () => {
    for (const name of ["spanish", "try"]) {
      for (const picture of formsOf({ ...START, shot: shotOf(name) - 0.5 })) {
        const parts = [
          ...shown(picture),
          ...picture.surfaces.filter(({ strength }) => strength > 0.02),
        ];
        const there = parts
          .map(({ key }) => key)
          .filter((key) => !/^(field|base|language) /.test(key));
        expect(there.toSorted()).toEqual(["query base", "share base", "strip base"]);
      }
    }
  });

  it("has the guess as an area of the square, and as so many small squares", () => {
    for (const [i, field] of FIELDS.entries()) {
      for (const picture of formsOf({ ...at("try"), field: i + 1 })) {
        const [left, top, right, bottom] = guessLine(picture) ?? [0, 0, 0, 0];
        const whole = boundsOf(picture.areas.flatMap(({ corners }) => corners));
        const share =
          ((right - left) * (bottom - top)) / ((whole[2] - whole[0]) * (whole[3] - whole[1]));
        expect(100 * share).toBeCloseTo(guessOf(field), 9);
        expect(textOf(picture, "guess number")).toBe(`${Math.round(100 * share)}`);
        const tiles = picture.surfaces.filter(({ key }) => /^tile \d+ base$/.test(key));
        expect(tiles).toHaveLength(Math.round(100 * share));
      }
    }
  });

  it("has the shares as the parts of the two sides that the strips cover", () => {
    for (const picture of formsOf(at("language"))) {
      const [base, language] = [boxOf(picture, "strip base"), boxOf(picture, "strip language")];
      const side = language.right - language.left;
      expect((base.right - base.left) / side).toBeCloseTo(0.2, 1);
      expect((language.bottom - language.top) / side).toBeCloseTo(0.2, 1);
      expect(base.bottom - base.top).toBeCloseTo(side, 9);
      expect(textOf(picture, "share base")).toBe("20%");
      expect(textOf(picture, "share language")).toBe("20%");
    }
  });

  it("has the two strips and their crossing where the person clicks, each in its color", () => {
    for (const i of FIELDS.keys()) {
      for (const picture of formsOf({ ...at("try"), field: i + 1 })) {
        const whole = boundsOf(picture.areas.flatMap(({ corners }) => corners));
        const [left, top, right, bottom] = boundsOf(picture.areas[i]?.corners ?? []);
        const parts = [
          ["strip base", "base", [left, whole[1], right, whole[3]]],
          ["strip language", "language", [whole[0], top, whole[2], bottom]],
          ["crossing", "empty", [left, top, right, bottom]],
        ] as const;
        for (const [key, tone, sides] of parts) {
          const box = boxOf(picture, key);
          for (const [side, place] of [box.left, box.top, box.right, box.bottom].entries()) {
            // Between two fields there is a narrow gap.
            expect(Math.abs(place - (sides[side] ?? Number.NaN)), key).toBeLessThan(0.5);
          }
          const surface = picture.surfaces.find((one) => one.key === key);
          expect([surface?.tone, surface?.strength]).toEqual([tone, 1]);
        }
      }
    }
  });

  it("has each pilot at the last place when the swaps of the film are done", () => {
    const [film, own] = [formsOf(at("low")), formsOf(at("try"))];
    for (const [k, { dots }] of film.entries()) {
      expect(dots.map((dot) => dot.at)).toEqual(own[k]?.dots.map((dot) => dot.at));
    }
  });

  it("moves only two pilots in the first swap, and each pilot only in the own column", () => {
    for (const k of [0, 1]) {
      const dotsAt = (shot: number) => (formsOf({ ...START, shot })[k] as Picture).dots;
      const [before, after] = [dotsAt(shotOf("must")), dotsAt(shotOf("swap"))];
      const moved = before.filter(({ at: [x, y] }, i) => {
        const [toX, toY] = after[i]?.at ?? [0, 0];
        return Math.hypot(toX - x, toY - y) > 1e-9;
      });
      expect(moved).toHaveLength(2);
      // A line shows the way of each of them.
      const trails = (formsOf(at("swap"))[k] as Picture).lines.filter(({ key }) =>
        key.startsWith("trail"),
      );
      expect(trails.map(({ points }) => points[0])).toEqual(moved.map((dot) => dot.at));
      // On the way, the line ends at the pilot.
      const half = formsOf({ ...START, shot: shotOf("swap") - 0.4 })[k] as Picture;
      for (const { key, points } of half.lines.filter(({ key }) => key.startsWith("trail"))) {
        const pilot = half.dots.find((dot) => dot.key === key.replace("trail", "pilot"));
        expect(points.at(-1)).toEqual(pilot?.at);
      }
      const picture = formsOf(at("try"))[k] as Picture;
      const columns = BASES.map((_, i) => boundsOf(picture.areas[i]?.corners ?? []));
      for (let shot = shotOf("must"); shot <= shotOf("low"); shot += 0.1) {
        for (const [i, dot] of dotsAt(shot).entries()) {
          const [left, , right] = columns[PILOTS[i]?.base ?? -1] ?? [0, 0, 0, 0];
          expect(dot.at[0]).toBeGreaterThan(left);
          expect(dot.at[0]).toBeLessThan(right);
        }
      }
    }
  });

  it("has no dot on another dot when the pilots stand still", () => {
    for (const swaps of ALL_SWAPS) {
      for (const { dots } of formsOf({ ...at("try"), swaps })) {
        for (const [i, a] of dots.entries()) {
          for (const b of dots.slice(i + 1)) {
            const apart = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]);
            expect(apart).toBeGreaterThan(a.radius + b.radius);
          }
        }
      }
    }
  });

  it("has cream only for the pilots who match both, and for their number", () => {
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        const words = shown(picture).filter(({ key }) => key === "rows number");
        const cream = shown(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream).toEqual(words);
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
        const line = guessLine(picture);
        for (const dot of picture.dots.filter(isCream)) {
          expect(line !== undefined && isIn(dot.at, line), name).toBe(true);
        }
      }
    }
  });

  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p) as [Picture, Picture];
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  test.prop([params])("has no text on another text", (p) => {
    for (const picture of formsOf(p)) {
      expect(textsOnTexts(picture)).toEqual([]);
    }
  });

  it.each([0, 1])("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k] as Picture;
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  it("take one of the nine fields, in the last step only", () => {
    for (const picture of formsOf({ ...at("try"), field: 5 })) {
      expect(picture.areas.map(({ set }) => set.field)).toEqual(FIELDS.map((_, i) => i + 1));
      expect(picture.areas.filter(({ pressed }) => pressed).map(({ label }) => label)).toEqual([
        "Lima and Spanish",
      ]);
    }
    for (const name of FILM.names.filter((name) => name !== "try")) {
      expect(model(at(name)).drawing.areas).toEqual([]);
    }
  });
});

describe("the film", () => {
  it("shows the rows and the guess that the captions say", () => {
    const seen = [...restsOf(scene)].flatMap(([caption, shot]) => {
      const { drawing } = model({ ...START, shot });
      const rows = /^(\d+) rows\.|(?:Now|But) (\d+) match/.exec(caption);
      const guess = /guess is (?:still )?(\d+)/.exec(caption);
      return [
        ...(rows === null ? [] : [[rows[1] ?? rows[2], textOf(drawing, "rows number")]]),
        ...(guess === null ? [] : [[guess[1], textOf(drawing, "guess number")]]),
      ];
    });
    expect(seen).toHaveLength(7);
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
    expect(FILM.names.filter((name) => !stops.has(shotOf(name)))).toEqual([]);
  });

  it("has the words of a text of the picture only while its number is there", () => {
    for (const picture of formsOf(at("query"))) {
      const words = shown(picture).map(wordsOf);
      expect(words).toContain("base is Oslo");
      expect(words).toContain("and language is Norwegian");
      expect(words).not.toContain("guess");
      expect(words).not.toContain("rows");
    }
  });
});
