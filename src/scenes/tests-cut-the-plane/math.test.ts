import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, type Place, wordsOf } from "../../math/drawing";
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
import { type CutParams, model, NO_RUN, shotOf } from "./math";
import { FILM } from "./math/film";
import { badRuns, hasCell, passes } from "./math/runs";
import { scene } from "./scene";

type Picture = Drawing<string>;

const NOBODY: CutParams = {
  shot: 0,
  guess: 0,
  low: 0,
  upper: 0,
  runIndex: 0,
  runLength: NO_RUN,
};
const LAST = FILM.names.length - 1;
const at = (shot: string, person: Partial<CutParams> = {}) =>
  model({ ...NOBODY, ...person, shot: shotOf(shot) });
const both = ({ drawing, tall }: ReturnType<typeof model>) =>
  [
    [drawing, 800 / 9],
    [tall, 40],
  ] as const;

/** The numbers of the picture, written one more time. */
const INDEXES = [-2, -1, 0, 1, 2, 3, 4, 5];
const LENGTHS = [0, 1, 2, 3, 4];
const PAIRS = LENGTHS.flatMap((length) => INDEXES.map((index) => [index, length] as const));
const nameOf = (index: number, length: number): string => `${index} ${length}`;

/** The second way: a true array, and a true read. */
const isThere = (index: number, length: number): boolean =>
  index in Array.from({ length }, () => "a cell");

/** All programs of the person. */
const PROGRAMS = [0, 1].flatMap((low) => [0, 1, 2].map((upper) => ({ low, upper })));

/** The words of the tests that are bright in the picture, for example "index < length". */
const testsIn = (picture: Picture): readonly string[] =>
  ["low", "less", "atMost"]
    .filter((id) => strengthOf(picture, `test ${id}`) > 0.99)
    .map((id) => textOf(picture, `words ${id}`) ?? "");

/** Reads the words of a test, and calculates it for two numbers. */
function holds(words: string, index: number, length: number): boolean {
  const [left, sign, right] = words.split(" ");
  expect(left).toBe("index");
  const other = right === "length" ? length : Number(right);
  const signs: Readonly<Record<string, boolean>> = {
    "<": index < other,
    "≤": index < other || index === other,
    "≥": !(index < other),
  };
  const result = signs[sign ?? ""];
  if (result === undefined) {
    throw new Error(`Unknown test "${words}".`);
  }
  return result;
}

/** The runs that the picture shows, by their names. A run that a test has stopped is not one of them. */
const runsIn = (picture: Picture): readonly string[] =>
  picture.surfaces
    .filter(({ key, strength, tone }) => /^run /.test(key) && strength > 0.99 && tone === "index")
    .map(({ key }) => key.slice("run ".length));

const middle = (picture: Picture, key: string): Place => {
  const { left, right, top, bottom } = boxOf(picture, key);
  return [(left + right) / 2, (top + bottom) / 2];
};

const rests = [
  ...FILM.names.slice(0, -1).map((name) => [name, at(name)] as const),
  ...PROGRAMS.map((program) => [JSON.stringify(program), at("try", program)] as const),
];

describe("the rule, for all numbers", () => {
  const index = fc.integer({ min: -300, max: 300 });
  const length = fc.nat(300);

  test.prop([index, length])("an array has the cells that a read finds", (i, n) => {
    expect(hasCell({ index: i, length: n })).toBe(isThere(i, n));
  });

  test.prop([index, length])("a run that passes both tests finds a cell", (i, n) => {
    const run = { index: i, length: n };
    expect(passes("low", run) && passes("less", run)).toBe(isThere(i, n));
  });

  test.prop([length])("with 'at most', each array has exactly one bad run", (n) => {
    const runs = Array.from({ length: n + 5 }, (_, i) => ({ index: i - 2, length: n }));
    expect(badRuns(["low", "atMost"], runs)).toEqual([{ index: n, length: n }]);
    expect(isThere(n, n)).toBe(false);
  });
});

describe("the picture at rest", () => {
  // The first four shots have only one array.
  const grids = rests.slice(FILM.names.indexOf("rows"));

  it.each(grids)("shows the runs that pass the tests of the program: %s", (_, seen) => {
    for (const [picture] of both(seen)) {
      const tests = testsIn(picture);
      const expected = PAIRS.filter(([i, n]) => tests.every((words) => holds(words, i, n)));
      expect(runsIn(picture)).toEqual(expected.map(([i, n]) => nameOf(i, n)));
    }
  });

  it.each(grids)("has a cell where a read finds one, and no other cell: %s", (_, seen) => {
    for (const [picture] of both(seen)) {
      for (const [i, n] of PAIRS) {
        expect(strengthOf(picture, `cell ${nameOf(i, n)}`)).toBe(isThere(i, n) ? 1 : 0);
      }
    }
  });

  it.each(grids)("counts the runs that lie on no cell: %s", (name, seen) => {
    for (const [picture] of both(seen)) {
      const cells = picture.surfaces.filter(({ key }) => key.startsWith("cell "));
      const bad = runsIn(picture).filter((run) => {
        const place = middle(picture, `run ${run}`);
        return !cells.some(({ key }) => isIn(place, boxOf(picture, key)));
      });
      const count = textOf(picture, "count");
      if (count === undefined) {
        // The count is away before the first count, while the question waits, and in its answer.
        expect([
          "rows",
          "each",
          "less back",
          "other",
          "at most",
          "length three",
          "at most back",
          "again",
        ]).toContain(name);
      } else {
        expect(Number(count)).toBe(bad.length);
      }
      const cream = labelsOf(picture).filter(({ parts }) =>
        parts.some(({ tone }) => tone === "answer"),
      );
      expect(cream.length).toBe(count === undefined ? 0 : 3);
    }
  });

  it.each(grids)("has each run below its index and beside its length: %s", (_, seen) => {
    for (const [picture] of both(seen)) {
      for (const run of runsIn(picture)) {
        const [index, length] = run.split(" ");
        const [x, y] = middle(picture, `run ${run}`);
        const words = `${index}`.replace("-", "−");
        const head = picture.labels.find(({ key }) => key === `name ${index}`);
        const side = picture.labels.find(({ key }) => key === `length ${length}`);
        expect(textOf(picture, `run ${run} index`)).toBe(words);
        expect(head && wordsOf(head)).toBe(words);
        expect(side && wordsOf(side)).toBe(length);
        expect(head?.at[0]).toBeCloseTo(x, 0);
        expect(Math.abs((side?.at[1] ?? 99) - y)).toBeLessThan(1);
      }
    }
  });

  it.each(grids)("has a line with the runs that pass on one side: %s", (_, seen) => {
    for (const [picture] of both(seen)) {
      const ids = ["low", "less", "atMost"].filter(
        (id) => strengthOf(picture, `test ${id}`) > 0.99,
      );
      expect(picture.lines.map(({ key }) => key)).toEqual(ids.map((id) => `line ${id}`));
      const all = at("rows");
      const grid = picture === seen.drawing ? all.drawing : all.tall;
      for (const id of ids) {
        const points = picture.lines.find(({ key }) => key === `line ${id}`)?.points ?? [];
        for (const [i, n] of PAIRS) {
          const [x, y] = middle(grid, `run ${nameOf(i, n)}`);
          // The part of the line that goes down along this row.
          const part = points.findIndex(
            ([a, b], k) => b < y && (points[k + 1]?.[1] ?? 0) > y && points[k + 1]?.[0] === a,
          );
          const edge = points[part]?.[0] ?? Number.NaN;
          const passed = id === "low" ? edge < x : x < edge;
          expect([id, i, n, passed]).toEqual([
            id,
            i,
            n,
            holds(textOf(picture, `words ${id}`) ?? "", i, n),
          ]);
        }
      }
    }
  });

  it("starts with a read that finds a cell, and one that does not", () => {
    for (const [name, index] of [
      ["two", 2],
      ["three", 3],
    ] as const) {
      for (const [picture] of both(at(name))) {
        expect(textOf(picture, "one index")).toBe(`${index}`);
        const place = middle(picture, "one");
        const cells = [0, 1, 2].filter((i) => isIn(place, boxOf(picture, `cell ${i} 3`)));
        expect(cells).toEqual(isThere(index, 3) ? [index] : []);
        expect(textOf(picture, "length 3")).toBe("3");
      }
    }
  });

  it("does not show the answer while the question waits", () => {
    for (const [picture] of both(at("other"))) {
      expect(textOf(picture, "words atMost")).toBe("index ≤ length");
      expect(testsIn(picture)).toEqual(["index ≥ 0"]);
      expect(textOf(picture, "count")).toBeUndefined();
    }
  });
});

const params: fc.Arbitrary<CutParams> = fc.record({
  // Each shot, and moments between two shots.
  shot: fc.integer({ min: 0, max: LAST * 20 }).map((n) => n / 20),
  guess: fc.nat(3),
  low: fc.nat(1),
  upper: fc.nat(2),
  runIndex: fc.integer({ min: -2, max: 5 }),
  runLength: fc.integer({ min: NO_RUN, max: 4 }),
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
      // The last shot is the program of the person. Its lights are not a part of the film.
      expect(jumpsOf(film, LAST - 1)).toEqual([]);
    }
  });

  it("never has two programs at the same moment", () => {
    for (let shot = 0; shot < LAST - 1; shot += 0.02) {
      const { drawing } = model({ ...NOBODY, shot });
      const cut = ["less", "atMost"].filter((id) =>
        drawing.lines.some(({ key }) => key === `line ${id}`),
      );
      expect(cut.length).toBeLessThan(2);
    }
  });
});

describe("the words of the program", () => {
  it("make one sentence with the tests that the person chose", () => {
    const sentences = PROGRAMS.map((program) =>
      both(at("try", program)).map(([picture]) =>
        labelsOf(picture)
          .map(({ key }) => key)
          .filter((key) => key.startsWith("word ") || key === "then")
          .map(
            (key) =>
              `${textOf(picture, key)} ${textOf(picture, key === "then" ? "read" : key.replace("word", "words"))}`,
          ),
      ),
    );
    expect(sentences.map(([wide]) => wide)).toEqual([
      [],
      ["if index < length", "then read cell index"],
      ["if index ≤ length", "then read cell index"],
      ["if index ≥ 0", "then read cell index"],
      ["if index ≥ 0", "and index < length", "then read cell index"],
      ["if index ≥ 0", "and index ≤ length", "then read cell index"],
    ]);
    expect(sentences.map(([, phone]) => phone)).toEqual(sentences.map(([wide]) => wide));
  });
});

describe("the areas for a click", () => {
  it("change the test or the run that they name, and a second click takes it back", () => {
    for (const program of PROGRAMS) {
      for (const [picture] of both(at("try", program))) {
        expect(picture.areas).toHaveLength(3 + PAIRS.length);
        for (const area of picture.areas) {
          const after = at("try", { ...program, ...area.set }).drawing;
          const pressed = after.areas.filter((other) => other.pressed).map(({ key }) => key);
          expect(pressed).toContain(area.key);
          const [, , index, , length] =
            /(index (-?\d+) and (length (\d+)))$/.exec(area.label) ?? [];
          expect(area.key.startsWith("choose ")).toBe(true);
          expect(index === undefined).toBe(area.key.split(" ").length === 2);
          expect(length === undefined || area.key === `choose ${area.set.runIndex} ${length}`).toBe(
            true,
          );
        }
      }
    }
  });

  it("are there only at the end", () => {
    const withAreas = FILM.names.filter((name) => at(name).drawing.areas.length > 0);
    expect(withAreas).toEqual(["try"]);
  });
});

describe("the captions", () => {
  const captionOf = (own: Partial<CutParams>) => scene.frame(scene.duration, { ...own }).caption;

  it("say what the program of the person does", () => {
    for (const program of PROGRAMS) {
      const { drawing } = at("try", program);
      const tests = testsIn(drawing);
      const left = PAIRS.filter(([i, n]) => tests.every((words) => holds(words, i, n)));
      const bad = left.filter(([i, n]) => !isThere(i, n)).length;
      const caption = captionOf(program);
      if (tests.length === 0) {
        expect(caption).toMatch(/^Choose tests/);
      } else {
        expect(caption).toMatch(bad === 0 ? /^No bad run is left/ : new RegExp(`^${bad} bad runs`));
      }
      // One bad run would need another word.
      expect(bad).not.toBe(1);
    }
  });

  it("say what happens in the run that the person clicks", () => {
    for (const program of PROGRAMS) {
      const tests = testsIn(at("try", program).drawing);
      for (const [index, length] of PAIRS) {
        const caption = captionOf({ ...program, runIndex: index, runLength: length });
        const words = `${index}`.replace("-", "−");
        const goesOn = tests.every((words) => holds(words, index, length));
        expect(caption).toBe(
          !goesOn
            ? "A test stops this run."
            : isThere(index, length)
              ? `Length ${length}: cell ${words} is there.`
              : `Length ${length}: there is no cell ${words}.`,
        );
      }
    }
  });

  it("answer what the person chose", () => {
    const asked = Array.from({ length: Math.ceil(scene.duration * 4) }, (_, i) => i / 4)
      .map((t) => scene.frame(t, {}).question)
      .find((question) => question?.key === "guess");
    const replyTo = (guess: number) => scene.frame(asked?.resumeAt ?? 0, { guess }).caption;
    expect([1, 2, 3].map(replyTo)).toEqual([
      expect.stringMatching(/^No, each/),
      expect.stringMatching(/^No, each/),
      expect.stringMatching(/^Right/),
    ]);
  });

  it("tell only what the picture shows at that moment", () => {
    const seen = restsOf(scene);
    const pictureAt = (caption: string): Picture => {
      const shot = seen.get(caption);
      expect(shot, caption).toBeDefined();
      return model({ ...NOBODY, shot: shot ?? 0 }).drawing;
    };
    const badIn = (caption: string) =>
      runsIn(pictureAt(caption)).filter((run) => {
        const [index = 0, length = 0] = run.split(" ").map(Number);
        return !isThere(index, length);
      });
    expect(badIn("30 of these runs find no cell.")).toHaveLength(30);
    expect(badIn("Each run that is left finds a cell.")).toEqual([]);
    expect(badIn("So the read is safe in each run.")).toEqual([]);
    expect(badIn("Each array has a bad run.")).toEqual(LENGTHS.map((n) => nameOf(n, n)));
    expect(badIn("One bad run is enough to say no.")).toHaveLength(LENGTHS.length);
    const back = "Now no bad run is left.";
    expect(testsIn(pictureAt(back))).toEqual(["index ≥ 0", "index < length"]);
    expect(badIn(back)).toEqual([]);
    const three = pictureAt("Length 3: index 3 passes the test.");
    expect(
      three.surfaces.filter(({ key, light }) => key.startsWith("run ") && light > 0.99),
    ).toMatchObject([{ key: "run 3 3" }]);
  });
});
