import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, type Label, wordsOf } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { between } from "../../test/arbitraries";
import {
  boxOf,
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
} from "../../test/picture";
import { KEY_CHOICES, model, OWN, SIGN_CHOICES, shotOf, type Tone, type WaysParams } from "./math";
import {
  FILM,
  FULL,
  FULL_WAY,
  keyIn,
  MILLION,
  MILLION_WAY,
  MOST,
  MOST_WAY,
  wayIn,
  words,
} from "./math/film";
import { askedOn, levelsOf, questionsOf, wayTo } from "./math/tree";
import { scene } from "./scene";

/** A page of a tree that is built with all of its keys. */
interface Built {
  readonly keys: readonly number[];
  readonly parts: readonly (Built | number)[];
}

/** Cuts a list into pages that have equally many things, or one more. */
function pagesFrom<Thing>(things: readonly Thing[], most: number): readonly (readonly Thing[])[] {
  const pages = Math.ceil(things.length / most);
  return Array.from({ length: pages }, (_, i) =>
    things.slice(
      Math.floor((i * things.length) / pages),
      Math.floor(((i + 1) * things.length) / pages),
    ),
  );
}

/** Builds the tree from its last level up, and gives all levels from the top. */
function built(keys: number, signs: number): readonly (readonly Built[])[] {
  const all = Array.from({ length: keys }, (_, key) => key);
  const levels: (readonly Built[])[] = [
    pagesFrom(all, signs).map((page) => ({ keys: page, parts: page })),
  ];
  while ((levels[0] ?? []).length > 1) {
    levels.unshift(
      pagesFrom(levels[0] ?? [], signs + 1).map((page) => ({
        keys: page.flatMap((one) => one.keys),
        parts: page,
      })),
    );
  }
  return levels;
}

const START: WaysParams = { shot: 0, guess: 0, ...OWN };
const at = (shot: string): WaysParams => ({ ...START, shot: shotOf(shot) });
type Picture = Drawing<Tone>;
const formsOf = (p: WaysParams): readonly Picture[] => [model(p).drawing, model(p).tall];
const shown = (picture: Picture): readonly Label<Tone>[] =>
  labelsOf(picture).filter(({ strength }) => strength > 0.02);
const wordsIn = (picture: Picture, key: RegExp): readonly string[] =>
  shown(picture)
    .filter((text) => key.test(text.key))
    .sort((a, b) => a.at[1] - b.at[1])
    .map(wordsOf);
/** The number of the pages, its unit and the time. */
const countIn = (picture: Picture): string =>
  shown(picture)
    .filter(({ key }) => /count|unit|time/.test(key))
    .map(wordsOf)
    .join(" ");
const surfacesOf = (picture: Picture, key: RegExp) =>
  picture.surfaces.filter((surface) => key.test(surface.key) && surface.strength > 0.98);
const widthOf = (picture: Picture, key: string): number => {
  const { left, right } = boxOf(picture, key);
  return right - left;
};
const middleOf = (picture: Picture, key: string): number => {
  const { left, right } = boxOf(picture, key);
  return (left + right) / 2;
};

const own = fc.record({ signs: fc.nat(2), keys: fc.nat(2), tenth: fc.nat(9) });
const ofPerson = (values: Pick<WaysParams, "signs" | "keys" | "tenth">): WaysParams => ({
  ...at("try"),
  ...values,
});
const film = between(0, shotOf("try")).map((shot) => ({ ...START, shot }));
const params: fc.Arbitrary<WaysParams> = fc.oneof(film, own.map(ofPerson));

describe("the tree", () => {
  const small = fc
    .record({ keys: fc.integer({ min: 1, max: 1500 }), signs: fc.integer({ min: 2, max: 20 }) })
    .chain(({ keys, signs }) =>
      fc.record({ keys: fc.constant(keys), signs: fc.constant(signs), key: fc.nat(keys - 1) }),
    );

  test.prop([small])("has the same way to a key as a tree with all of its keys", (tree) => {
    const { key, keys, signs } = tree;
    const levels = built(keys, signs);
    expect(levelsOf(keys, signs)).toEqual(levels.map((pages) => pages.length));
    let [page] = levels[0] ?? [];
    const way = levels.map((pages, i) => {
      const parts = page?.parts ?? [];
      const chosen = parts.findIndex((one) =>
        typeof one === "number" ? one === key : one.keys.includes(key),
      );
      const last = i === levels.length - 1;
      const found = { keys: page?.keys.length, parts: parts.length, chosen, last };
      const next = parts[chosen];
      page = typeof next === "object" ? next : undefined;
      return { ...found, level: pages.length };
    });
    expect(wayTo(key, keys, signs).map(({ questions: _, ...rest }) => rest)).toEqual(way);
  });

  test.prop([small])(
    "has pages that are a B+-tree: not too full, and at least half full",
    (tree) => {
      const levels = built(tree.keys, tree.signs);
      for (const [i, pages] of levels.entries()) {
        const last = i === levels.length - 1;
        const most = last ? tree.signs : tree.signs + 1;
        for (const { parts } of pages) {
          expect(parts.length).toBeLessThanOrEqual(most);
          expect(parts.length).toBeGreaterThanOrEqual(i > 0 ? Math.ceil(most / 2) : last ? 1 : 2);
        }
      }
    },
  );

  it("has three levels for 990,000 keys, and four for a million, also if each page is half full", () => {
    expect(99 * 100 * 100).toBe(FULL);
    expect(levelsOf(FULL, 99)).toEqual([1, 100, 10_000]);
    expect(levelsOf(FULL + 1, 99)).toHaveLength(4);
    expect(levelsOf(MILLION, 99)).toEqual([1, 2, 102, 10_102]);
    expect(levelsOf(MILLION, 49)).toHaveLength(4);
    expect(levelsOf(MOST, 99)).toEqual([1, 100, 10_000, 1_000_000]);
    expect(levelsOf(MOST + 1, 99)).toHaveLength(5);
  });
});

describe("the questions", () => {
  const page = fc
    .integer({ min: 1, max: 500 })
    .chain((parts) => fc.record({ parts: fc.constant(parts), chosen: fc.nat(parts - 1) }));

  test.prop([page, fc.boolean()])(
    "take away about one half each, until the key is there",
    (own, last) => {
      const { parts, chosen } = own;
      const questions = questionsOf(parts, chosen, last);
      let left = [0, parts] as readonly [number, number];
      for (const question of questions) {
        expect([question.from, question.to]).toEqual(left);
        const size = question.to - question.from;
        expect(Math.abs(question.at - (question.from + question.to) / 2)).toBeLessThanOrEqual(0.5);
        left = question.left;
        expect(left[0]).toBeLessThanOrEqual(chosen);
        expect(left[1]).toBeGreaterThan(chosen);
        expect(left[1] - left[0]).toBeLessThanOrEqual(Math.max(1, (size + 1) / 2));
      }
      expect(left).toEqual([chosen, chosen + 1]);
      expect(questions.length).toBeLessThanOrEqual(Math.floor(Math.log2(parts)) + 1);
    },
  );

  it("are 20 for the key of the film, as in a tree with one key on each page", () => {
    expect(FULL_WAY.map(({ questions }) => questions.length)).toEqual([7, 7, 6]);
    expect(askedOn(MILLION_WAY)).toBe(20);
    // A tree with 20 levels and one key on each page has 2^20 - 1 keys.
    expect(2 ** 19).toBeLessThan(FULL);
    expect(2 ** 20 - 1).toBeGreaterThan(MILLION);
  });
});

describe("the film", () => {
  it("counts the pages and their time", () => {
    const counts = {
      four: "4 pages read",
      one: "7 pages read",
      two: "14 pages read",
      all: "20 pages read",
      time: "20 pages read 82 ms",
      merged: "3 pages read 12 ms",
      first: "1 page read 4.1 ms",
      middle: "2 pages read 8.2 ms",
      last: "3 pages read 12 ms",
      full: "3 pages read 12 ms",
      million: "4 pages read 16 ms",
      most: "4 pages read 16 ms",
      memory: "4 pages, 1 from the disk 4.1 ms",
      try: "4 pages read 16 ms",
    };
    for (const [shot, words] of Object.entries(counts)) {
      expect(formsOf(at(shot)).map(countIn)).toEqual([words, words]);
    }
    for (const shot of ["keys", "sign", "half"]) {
      expect(formsOf(at(shot)).map(countIn)).toEqual(["", ""]);
    }
  });

  test.prop([between(shotOf("page"), shotOf("all"))])(
    "counts a page only when its row is there",
    (shot) => {
      for (const picture of formsOf({ ...START, shot })) {
        const rows = picture.surfaces.filter(
          ({ key, strength }) => /^page \d+\.\d+$/.test(key) && strength > 0.9,
        );
        const count = Number(textOf(picture, "each count") ?? 1);
        expect(count).toBeLessThanOrEqual(Math.max(1, rows.length));
      }
    },
  );

  it("shows the keys at each page, and the pages of each level", () => {
    const [wide, tall] = formsOf(at("numbers")) as [Picture, Picture];
    expect(wordsIn(wide, /^left \d/)).toEqual(["990,000", "9,900", "99"]);
    expect(wordsIn(tall, /^left/)).toEqual(["990,000 keys", "9,900 keys", "99 keys"]);
    const [grown] = formsOf(at("million")) as [Picture];
    expect(wordsIn(grown, /^left \d/)).toEqual(["1,000,000", "500,000", "9,800", "99"]);
    expect(wordsIn(grown, /^level/)).toEqual([]);
    const [most, phone] = formsOf(at("counts")) as [Picture, Picture];
    expect(wordsIn(most, /^left \d/)).toEqual(["99,000,000", "990,000", "9,900", "99"]);
    expect(wordsIn(most, /^level/)).toEqual(["1 page of", "1", "100", "10,000", "1,000,000"]);
    expect(wordsIn(phone, /^level/)).toEqual([
      "1 of 1 page",
      "1 of 100 pages",
      "1 of 10,000 pages",
      "1 of 1,000,000 pages",
    ]);
  });

  it("does not say what a page leaves before a page has many signs", () => {
    for (const shot of ["keys", "one", "all", "time", "merged"]) {
      for (const picture of formsOf(at(shot))) {
        expect(wordsIn(picture, /^left \d/).map((text) => text.replace(" keys", ""))).toEqual([
          "990,000",
        ]);
      }
    }
  });

  it("has one row for each question, and each half is a half of the one above", () => {
    for (const shot of ["all", "merged"]) {
      for (const picture of formsOf(at(shot))) {
        const signs = picture.lines.filter(({ key }) => key.startsWith("sign"));
        expect(signs).toHaveLength(20);
        for (const [page, { questions, parts }] of FULL_WAY.entries()) {
          const name = 2 - page;
          const whole = widthOf(picture, `rest ${name}`);
          for (const [i, { left, at: sign }] of questions.entries()) {
            const last = i === questions.length - 1;
            const half = last ? `chosen ${name}` : `half ${name}.${i}`;
            expectClose(widthOf(picture, half), (whole * (left[1] - left[0])) / parts, 1e-9);
            const { left: start } = boxOf(picture, `rest ${name}`);
            const line = picture.lines.find(({ key }) => key === `sign ${name}.${i}`);
            expectClose(line?.points[0]?.[0] ?? 0, start + (whole * sign) / parts, 1e-9);
            if (!last) {
              // The next row starts with the half that is left.
              const { top, ...sides } = boxOf(picture, `rest ${name}.${i + 1}`);
              const above = boxOf(picture, half);
              expectClose(sides.left, above.left, 1e-9);
              expectClose(sides.right, above.right, 1e-9);
              expect(top).toBeGreaterThan(above.bottom);
            }
          }
        }
      }
    }
  });

  it("has a page around each question, and then one page around all questions of a level", () => {
    for (const picture of formsOf(at("all"))) {
      expect(surfacesOf(picture, /^page/)).toHaveLength(20);
    }
    for (const picture of formsOf(at("merged"))) {
      const pages = surfacesOf(picture, /^page/).map(({ key }) => key);
      expect(pages).toEqual(["page 2", "page 1", "page 0"]);
      for (const [page, { questions }] of FULL_WAY.entries()) {
        const ground = boxOf(picture, `page ${2 - page}`);
        for (const [i] of questions.slice(0, -1).entries()) {
          const row = boxOf(picture, `half ${2 - page}.${i}`);
          expect(row.top).toBeGreaterThan(ground.top);
          expect(row.bottom).toBeLessThan(ground.bottom);
        }
      }
    }
  });

  test.prop([fc.constantFrom("folded", "million", "most", "counts")])(
    "draws each page as a row with its signs, and the part with the key opens to the next page",
    (shot) => {
      const way = shot === "folded" ? FULL_WAY : shot === "million" ? MILLION_WAY : MOST_WAY;
      for (const picture of formsOf(at(shot))) {
        for (const [i, { parts, chosen, last }] of way.entries()) {
          const name = way.length - 1 - i;
          const { left, right, bottom } = boxOf(picture, `rest ${name}`);
          const part = (right - left) / parts;
          expectClose(widthOf(picture, `chosen ${name}`), part, 1e-9);
          expectClose(middleOf(picture, `chosen ${name}`), left + (chosen + 0.5) * part, 1e-9);
          // One upright piece between two parts, with four corners.
          const signs = picture.surfaces.find(({ key }) => key === `signs ${parts} ${name}`);
          expect(signs?.outline.length).toBe(last ? undefined : 4 * (parts - 1));
          const cuts = picture.surfaces.find(({ key }) => key === `cuts ${parts} ${name}`);
          expect(cuts?.outline).toHaveLength(4 * (parts - 1));
          if (!last) {
            const next = boxOf(picture, `rest ${name - 1}`);
            const opens = picture.surfaces.find(({ key }) => key === `opens ${name - 1}`);
            const above = boxOf(picture, `chosen ${name}`);
            expect(opens?.outline).toHaveLength(4);
            const corners = [
              [above.left, bottom],
              [above.right, bottom],
              [next.right, next.top],
              [next.left, next.top],
            ] as const;
            for (const [k, place] of (opens?.outline ?? []).entries()) {
              expectClose(place?.[0] ?? 0, corners[k]?.[0] ?? 0, 1e-9);
              expectClose(place?.[1] ?? 0, corners[k]?.[1] ?? 0, 1e-9);
            }
          }
        }
      }
    },
  );

  it("has only the part of this page bright when it speaks about one page", () => {
    const bright = (shot: string) =>
      formsOf(at(shot)).map((picture) =>
        surfacesOf(picture, /^chosen/).flatMap(({ key, light }) => (light > 0.99 ? [key] : [])),
      );
    expect(bright("first")).toEqual([["chosen 2"], ["chosen 2"]]);
    expect(bright("middle")).toEqual([["chosen 1"], ["chosen 1"]]);
    expect(bright("last")).toEqual([["chosen 0"], ["chosen 0"]]);
    expect(bright("full")[0]).toHaveLength(3);
  });

  it("has only the number bright that the caption says", () => {
    const tones = (shot: string) =>
      formsOf(at(shot)).map((picture) =>
        shown(picture).flatMap(({ key, parts }) => {
          const tone = parts[0]?.tone;
          const isBright = tone === "text" || (typeof tone === "object" && tone.k === 0);
          return /^left \d/.test(key) && isBright ? [key.slice(5, 6)] : [];
        }),
      );
    expect(tones("folded")).toEqual([
      ["2", "1", "0"],
      ["2", "1", "0"],
    ]);
    expect(tones("first")).toEqual([["1"], ["1"]]);
    expect(tones("middle")).toEqual([["0"], ["0"]]);
    expect(tones("last")).toEqual([[], []]);
  });

  it("puts a frame around the pages above the keys while it speaks about them", () => {
    for (const shot of FILM.names) {
      for (const picture of formsOf(at(shot))) {
        const frames = surfacesOf(picture, /^frame/).map(({ key }) => key);
        expect(frames).toEqual(
          ["upper", "memory", "data"].includes(shot) ? ["frame 3", "frame 2", "frame 1"] : [],
        );
      }
    }
  });

  it("does not show the answer before the person has answered", () => {
    for (const picture of formsOf(at("time"))) {
      expect(shown(picture).map(wordsOf)).not.toContain("3");
    }
  });

  it("has no part that comes or goes at once", () => {
    // How well a part shows does not depend on the form.
    expect(
      jumpsOf((shot) => model({ ...START, shot }).drawing, shotOf("try"), "lines too"),
    ).toEqual([]);
  });

  it("starts the last step with the picture of the film", () => {
    /** Two ways to calculate a place can be different in the last digit. */
    const placeOf = (place: readonly number[]) => place.map((one) => Math.round(one * 1e6) + 0);
    const partsOf = (picture: Picture) => [
      ...picture.surfaces
        .filter(({ strength }) => strength > 0)
        .map(({ key, outline }) => [key, ...outline.map(placeOf)]),
      ...shown(picture)
        .filter(({ key }) => !key.startsWith("note"))
        .map((text) => [text.key, wordsOf(text), placeOf(text.at)]),
    ];
    const last = formsOf(at("counts")).map(partsOf);
    // Also on the way into the last step, no part goes to another place.
    for (const k of [0.01, 0.2, 0.5, 0.8, 0.99, 1]) {
      const shot = shotOf("data") + k * (shotOf("try") - shotOf("data"));
      const now = formsOf({ ...START, shot }).map((picture) =>
        partsOf(picture).filter(([key]) => !/^frame|disk$|unit$|time$/.test(`${key}`)),
      );
      const before = last.map((parts) =>
        parts.filter(([key]) => !/^frame|disk$|unit$|time$/.test(`${key}`)),
      );
      expect(now).toEqual(before);
    }
    expect(formsOf(at("try")).map(partsOf)).toEqual(last);
  });
});

describe("the last step", () => {
  test.prop([own])("shows the way of the person, with one row for each page", (values) => {
    const [signs, keys] = [SIGN_CHOICES[values.signs] ?? 0, KEY_CHOICES[values.keys]?.keys ?? 0];
    const p = ofPerson(values);
    const { pages } = model(p).own;
    for (const picture of formsOf(p)) {
      expect(textOf(picture, "many count")).toBe(`${pages}`);
      // Each key of the table needs the same number of pages.
      expect(pages).toBe(levelsOf(keys, signs).length);
      expect(surfacesOf(picture, /^page \d+$/)).toHaveLength(pages);
      const levels = wordsIn(picture, /^level \d/);
      expect(levels.map((text) => text.replace(/^1 of | pages?$/g, ""))).toEqual(
        levelsOf(keys, signs).map(words),
      );
      expect(wordsIn(picture, /^left \d/)[0]?.replace(" keys", "")).toBe(words(keys));
    }
  });

  it("says that the keys must be short if a page has very many signs", () => {
    const notes = SIGN_CHOICES.map((_, signs) =>
      formsOf(ofPerson({ ...OWN, signs })).flatMap((picture) => wordsIn(picture, /^note/)),
    );
    const slow = "Here, all pages come from the disk.";
    const short = "For so many signs on a page, the keys must be short.";
    expect(notes).toEqual([
      [slow, slow],
      [slow, slow],
      [short, short],
    ]);
  });

  test.prop([own])("searches the key in its tenth of the keys", (values) => {
    const keys = KEY_CHOICES[values.keys]?.keys ?? 0;
    const key = keyIn(values.tenth, keys);
    expect(Math.floor((10 * key) / keys)).toBe(values.tenth);
    const way = wayIn(values.tenth, keys, SIGN_CHOICES[values.signs] ?? 0);
    expect(way.at(-1)?.last).toBe(true);
    for (const picture of formsOf(ofPerson(values))) {
      const first = surfacesOf(picture, /^rest/)[0];
      const { left, right } = boxOf(picture, first?.key ?? "");
      // The place that the person clicked is in the bright part of the first page.
      const at = left + ((right - left) * (key + 0.5)) / keys;
      const sides = boxOf(picture, `chosen ${first?.key.slice(5)}`);
      expect(at).toBeGreaterThanOrEqual(sides.left - 1e-9);
      expect(at).toBeLessThanOrEqual(sides.right + 1e-9);
    }
  });

  test.prop([own])(
    "has a place for a click in each tenth, and a second click goes back",
    (values) => {
      for (const { areas } of formsOf(ofPerson(values))) {
        const set = new Map(areas.map(({ key, set }) => [key, set]));
        for (let tenth = 0; tenth < 10; tenth += 1) {
          const back = values.tenth === tenth;
          expect(set.get(`tenth ${tenth}`)).toEqual(
            back && tenth === 3 ? undefined : { tenth: back ? 3 : tenth },
          );
        }
      }
    },
  );

  it("is the only step with places for a click", () => {
    for (const shot of FILM.names) {
      const areas = formsOf(at(shot)).flatMap((picture) => picture.areas);
      expect(areas.length > 0).toBe(shot === "try");
    }
  });

  test.prop([own])("keeps the numbers beside the rows, and not on them", (values) => {
    const { drawing } = model(ofPerson(values));
    const rows = drawing.surfaces.filter(({ key }) => /^(page|rest)/.test(key));
    const [left, right] = [
      Math.min(...rows.map(({ key }) => boxOf(drawing, key).left)),
      Math.max(...rows.map(({ key }) => boxOf(drawing, key).right)),
    ];
    for (const text of shown(drawing)) {
      if (/^left/.test(text.key)) {
        expect(edgesOf(text)[1]).toBeLessThan(left);
      }
      if (/^level/.test(text.key)) {
        expect(edgesOf(text)[0]).toBeGreaterThan(right);
      }
    }
  });
});

describe("the picture", () => {
  test.prop([params])("stays inside of its edges in both forms", (p) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
  });

  /** The pairs of texts that lie on each other. */
  const pairsOf = (picture: Picture): readonly string[] => {
    const texts = shown(picture).map((text) => ({ key: text.key, box: lettersOf(text) }));
    return texts.flatMap(({ key, box: [from, to] }, i) =>
      texts.slice(i + 1).flatMap(({ key: other, box: [start, end] }) => {
        const across = Math.min(to[0], end[0]) - Math.max(from[0], start[0]);
        const down = Math.min(to[1], end[1]) - Math.max(from[1], start[1]);
        return Math.min(across, down) > 0.01 ? [`${key} on ${other}`] : [];
      }),
    );
  };

  it("has no text on another text, also while the picture moves", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.05) {
      expect(formsOf({ ...START, shot }).flatMap(pairsOf), `shot ${shot}`).toEqual([]);
    }
  });

  test.prop([own])("has no text on another text for each choice of the person", (values) => {
    expect(formsOf(ofPerson(values)).flatMap(pairsOf)).toEqual([]);
  });

  test.prop([params])("shows the same parts in both forms", (p) => {
    const [wide = [], tall = []] = formsOf(p).map((picture) =>
      [...picture.surfaces, ...picture.lines, ...shown(picture)]
        .map(({ key }) => key)
        .filter((key) => !key.includes("head")),
    );
    expect(tall).toEqual(wide);
  });

  test.prop([params])("has one name for each part, and cream only for the number of pages", (p) => {
    for (const picture of formsOf(p)) {
      expect(doubleKeys(picture)).toEqual([]);
      const cream = labelsOf(picture).filter(({ parts }) =>
        parts.some(
          ({ tone }) =>
            tone === "answer" ||
            (typeof tone === "object" && [tone.from, tone.to].includes("answer")),
        ),
      );
      expect(cream.every(({ key }) => key.endsWith("count"))).toBe(true);
      expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
    }
  });

  test.prop([params, params])("depends only on the parameters", (p, other) => {
    const before = model(p);
    model(other);
    expect(model(p)).toEqual(before);
  });
});

describe("the captions", () => {
  const captions = (id: string, overrides: Record<string, number> = {}): readonly string[] => {
    const step = scene.steps.find((one) => one.id === id);
    const all: string[] = [];
    for (let t = (step?.start ?? 0) + 0.05; t < (step?.end ?? 0); t += 0.1) {
      const { caption } = scene.frame(t, overrides);
      if (all.at(-1) !== caption) {
        all.push(caption);
      }
    }
    return all;
  };

  it("say the numbers of the film", () => {
    const numbers = (id: string) => captions(id).filter((text) => /\d/.test(text));
    expect(numbers("half")).toEqual(["Find one key in 990,000.", "20 pages from the disk: 82 ms."]);
    expect(numbers("many")).toEqual([
      "Next try: 99 signs on a page.",
      "So a page leaves 1 part in 100.",
      "We need 3 pages: 12 ms.",
    ]);
    expect(numbers("same")).toEqual([
      "There are still 20 questions.",
      "Now 7 of them are on page 1.",
      "The last page has 99 keys.",
      "Page 1 leaves 9,900 keys.",
      "Page 2 leaves 99.",
      "And page 3 has the key.",
    ]);
    expect(numbers("million")).toEqual([
      "Full: 100 \u00d7 100 \u00d7 99 = 990,000.",
      "The new page on top has 2 parts.",
      "Now we read 4 pages: 16 ms.",
      "Fill all pages: 99 million keys.",
      "99 times the keys, again 4 pages.",
    ]);
    expect(numbers("top")).toEqual([
      "On top is 1 page. Below are 100.",
      "These 3 levels are 1% of all pages.",
      "Only 1 page is from the disk.",
      "99 million keys, and 1 slow page.",
    ]);
    expect(MILLION_WAY[0]?.parts).toBe(2);
    // The note says that the second page is half full.
    expect(MILLION_WAY[1]?.parts).toBe(51);
    expect(Math.abs((100 * 10_101) / 1_010_101 - 1)).toBeLessThan(0.001);
  });

  it("answer the person", () => {
    expect(captions("many", { guess: 5 })).toContain("You said 5. It is 3: 12 ms.");
  });

  test.prop([own])("say how many pages the search of the person needs", (values) => {
    const end = (scene.steps.at(-1)?.end ?? 0) - 0.01;
    const { caption } = scene.frame(end, values);
    const { pages } = model(ofPerson(values)).own;
    const signs = SIGN_CHOICES[values.signs];
    expect(caption).toBe(
      values.signs !== OWN.signs || values.keys !== OWN.keys
        ? `Room for ${signs} signs: ${pages} pages.`
        : values.tenth === OWN.tenth
          ? "Can 3 pages be enough?"
          : "Another key, again 4 pages.",
    );
    // With 499 signs, 3 pages are enough.
    expect(model(ofPerson({ ...OWN, signs: 2 })).own.pages).toBe(3);
  });

  it("shows the picture of the person at the stop of the last step", () => {
    const start = scene.steps.at(-1)?.start ?? 0;
    expect((scene.frame(start, {}).params as WaysParams).shot).toBe(shotOf("try"));
  });
});
