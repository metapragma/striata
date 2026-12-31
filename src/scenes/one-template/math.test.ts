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
import { model, NONE, shotOf, type TemplateParams, type Tone } from "./math";
import { FILM } from "./math/film";
import {
  fitsLine,
  type Hole,
  LINES,
  type Line,
  PAIRS,
  type Pair,
  type Template,
  type Term,
  TYPES,
  type Type,
  templateFor,
} from "./math/types";
import { scene } from "./scene";
import { tones } from "./symbols";

const START: TemplateParams = { shot: 0, guess: 0, add: 0, truth: 0, same: 0, picked: NONE };
const at = (shot: string): TemplateParams => ({ ...START, shot: shotOf(shot) });
const own = (lines: readonly Line[], picked: number = NONE): TemplateParams => ({
  ...at("try"),
  ...Object.fromEntries(lines.map((line) => [line, 1])),
  picked,
});
type Picture = Drawing<Tone>;
const formsOf = (p: TemplateParams): readonly [wide: Picture, tall: Picture] => [
  model(p).drawing,
  model(p).tall,
];
const both = [0, 1] as const;

/** The example, written here one more time, in another form: "input result". */
const WORDS = ["int", "bool", "text", "date"];
const ALL = WORDS.flatMap((result) => WORDS.map((input) => `${input} ${result}`));
/** The lines, with the types that each one allows. */
const ALLOWS: Readonly<Record<Line, (pair: string) => boolean>> = {
  add: (pair) => pair.startsWith("int "),
  truth: (pair) => pair.endsWith(" bool"),
  same: (pair) => /^(\w+) \1$/.test(pair),
};
const nameOf = ({ input, result }: { input: string; result: string }): string =>
  `${input} ${result}`;
const allowed = (lines: readonly Line[]): readonly string[] =>
  ALL.filter((pair) => lines.every((line) => ALLOWS[line](pair)));
/** All sets of lines. */
const CODES = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => LINES.filter((_, i) => (n >> i) % 2 === 1));

/** True if the pair comes from the template: each hole gets one type, the same one at each place. */
const covers = ({ input, result }: Template, pair: Pair): boolean => {
  const filled = new Map<Term, Type>(input.length === 1 ? [[input, pair.input]] : []);
  const [left, right] = [filled.get(input) ?? input, filled.get(result) ?? result];
  return left === pair.input && (right === pair.result || right.length === 1);
};
/** All templates of the first types: a hole can be X or Y, and "Y X" is the same as "X Y". */
const TEMPLATES: readonly Template[] = [...TYPES, "X" as const].flatMap((input) =>
  [...TYPES, "Y" as const, ...(input === "X" ? ["X" as const] : [])].map((result) => ({
    input,
    result,
  })),
);
const coveredBy = (template: Template): readonly string[] =>
  PAIRS.filter((pair) => covers(template, pair)).map(nameOf);

describe("the types", () => {
  it("fit exactly the lines of the example", () => {
    expect(PAIRS.map(nameOf)).toEqual(ALL);
    for (const lines of CODES) {
      expect(
        PAIRS.filter((pair) => lines.every((line) => fitsLine(pair, line))).map(nameOf),
      ).toEqual(allowed(lines));
    }
  });

  it("that fit always come from one type with holes, or there are none", () => {
    for (const lines of CODES) {
      const template = templateFor(lines);
      expect(template === null ? [] : coveredBy(template), lines.join()).toEqual(allowed(lines));
      // The order of the lines does not change the answer.
      for (const other of [lines.toReversed(), [...lines.slice(1), ...lines.slice(0, 1)]]) {
        expect(templateFor(other)).toEqual(template);
      }
    }
    // A line that comes two times says nothing new.
    for (const line of LINES) {
      expect(templateFor([line, line])).toEqual(templateFor([line]));
    }
    expect(CODES.map(templateFor)).toEqual([
      { input: "X", result: "Y" },
      { input: "int", result: "Y" },
      { input: "X", result: "bool" },
      { input: "int", result: "bool" },
      { input: "X", result: "X" },
      { input: "int", result: "int" },
      { input: "bool", result: "bool" },
      null,
    ]);
  });

  it("have only 26 templates, and two of them together leave one again, or nothing", () => {
    const sets = TEMPLATES.map((template) => coveredBy(template));
    expect(sets).toHaveLength(26);
    expect(new Set(sets.map((set) => set.join())).size).toBe(26);
    expect([16, 4, 1].map((n) => sets.filter((set) => set.length === n).length)).toEqual([
      1, 9, 16,
    ]);
    for (const a of sets) {
      for (const b of sets) {
        const shared = a.filter((pair) => b.includes(pair));
        expect(
          shared.length === 0 || sets.some((set) => set.join() === shared.join()),
          `${a} and ${b}`,
        ).toBe(true);
      }
    }
  });

  it("of the mix have only the template that covers all types", () => {
    const covering = TEMPLATES.map(coveredBy).filter(
      (set) => set.includes("int bool") && set.includes("bool int"),
    );
    expect(covering).toEqual([ALL]);
  });

  const term = (hole: Hole): fc.Arbitrary<Term> => fc.constantFrom<Term>(...TYPES, hole);
  test.prop([term("X"), term("Y"), fc.constantFrom(...PAIRS)])(
    "fill each hole with one type",
    (input, result, pair) => {
      const isIn = (one: Term, type: Type): boolean => one.length === 1 || one === type;
      expect(covers({ input, result }, pair)).toBe(
        isIn(input, pair.input) && isIn(result, pair.result),
      );
      expect(covers({ input: "X", result: "X" }, pair)).toBe(pair.input === pair.result);
    },
  );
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
const SIDES = ["input", "result"] as const;
const halfKey = (pair: string, side: "input" | "result"): string => `${side} of ${pair}`;
/** The box around both halves of a tile. */
const tileOf = (picture: Picture, pair: string): Sides => ({
  ...boxOf(picture, halfKey(pair, "input")),
  right: boxOf(picture, halfKey(pair, "result")).right,
});

const CODE: Readonly<Record<Line, string>> = {
  add: "x + 1",
  truth: "return true",
  same: "return x",
};

/** What a picture at rest shows. */
interface State {
  /** The lines of the code, and "on" for each one that the tiles show. Null: no code. */
  readonly code: Partial<Readonly<Record<Line, "on" | "new">>> | null;
  /** The types that are bright. */
  readonly bright: readonly string[];
  /** The one type for all that fit, the words "No type fits", or nothing. */
  readonly large: readonly [input: string, result: string] | "none" | null;
  /** The two tiles that no type covers alone. */
  readonly isMix?: boolean;
  readonly picked?: string;
}

const LAST = formsOf(at("try"));

function expectTiles(picture: Picture, { bright }: State, about: string, k: 0 | 1): void {
  const [first, right, below] = ["int int", "bool int", "int bool"].map((pair) =>
    tileOf(LAST[k], pair),
  ) as [Sides, Sides, Sides];
  const [across, down] = [right.left - first.left, below.top - first.top];
  // There is some space between two tiles, and much less between the two halves of a tile.
  expect(across - (first.right - first.left)).toBeGreaterThan(1.5);
  expect(down - (first.bottom - first.top)).toBeGreaterThan(1.5);
  ALL.forEach((pair, i) => {
    const [say, isBright] = [`${about}: ${pair}`, bright.includes(pair)];
    const words = pair.split(" ");
    SIDES.forEach((side, j) => {
      const key = halfKey(pair, side);
      const surface = surfaceOf(picture, key);
      expect([surface?.tone, surface?.light, surface?.strength], say).toEqual([
        side,
        isBright ? 1 : 0,
        1,
      ]);
      expect(textOf(picture, key), say).toBe(words[j]);
      expect(inkOf(textIn(picture, key).parts[0]?.tone), say).toBe(isBright ? "dark" : "text");
      const [box, text] = [boxOf(picture, key), boundsIn(picture, key)];
      expect(isInside(text, box), say).toBe(true);
      expect(middleOf(text)[0]).toBeCloseTo(middleOf(box)[0], 6);
      expect(Math.abs(middleOf(text)[1] - middleOf(box)[1]), say).toBeLessThan(0.8);
    });
    const [left, other] = SIDES.map((side) => boxOf(picture, halfKey(pair, side)));
    expect((other?.left ?? 0) - (left?.right ?? 0)).toBeGreaterThan(0.2);
    expect((other?.left ?? 0) - (left?.right ?? 0)).toBeLessThan(1);
    // Equal inputs are in one column, and equal results are in one row.
    const tile = tileOf(picture, pair);
    expect(tile.left, say).toBeCloseTo(first.left + (i % 4) * across, 6);
    expect(tile.top, say).toBeCloseTo(first.top + Math.floor(i / 4) * down, 6);
    expect(tile.bottom - tile.top, say).toBeCloseTo(first.bottom - first.top, 6);
    expect(tile.right - tile.left, say).toBeCloseTo(first.right - first.left, 6);
  });
  // The table goes on, to the right and down.
  const [last, low] = [tileOf(picture, "date int"), tileOf(picture, "int date")];
  const [more, under] = [boundsIn(picture, "more right"), boundsIn(picture, "more below")];
  expect([textOf(picture, "more right"), textOf(picture, "more below")]).toEqual(["…", "…"]);
  expect(more.left).toBeGreaterThan(last.right);
  expect(more.left).toBeLessThan(last.right + 2);
  expect(under.bottom).toBeGreaterThan(low.bottom + 1);
  expect(under.bottom).toBeLessThan(low.bottom + 6);
  expect(middleOf(under)[0]).toBeCloseTo(middleOf(low)[0], 0);
}

function expectCode(picture: Picture, { code }: State, about: string): void {
  expect(textOf(picture, "function"), about).toBe(code === null ? undefined : "f(x)");
  if (code !== null) {
    expect(inkOf(textIn(picture, "function").parts[0]?.tone)).toBe("text");
  }
  let above = code === null ? 0 : boundsIn(picture, "function").bottom;
  for (const line of LINES) {
    const state = code?.[line];
    expect(textOf(picture, `code ${line}`), `${about}: ${line}`).toBe(
      state === undefined ? undefined : CODE[line],
    );
    expect(surfaceOf(picture, `${line} off`)?.strength).toBe(state === undefined ? undefined : 1);
    const on = surfaceOf(picture, line);
    expect([on?.strength, on?.tone], `${about}: ${line}`).toEqual(
      state === "on" ? [1, "line"] : [undefined, undefined],
    );
    if (state !== undefined) {
      const [box, text] = [boxOf(picture, `${line} off`), boundsIn(picture, `code ${line}`)];
      expect(isInside(text, box)).toBe(true);
      expect(inkOf(textIn(picture, `code ${line}`).parts[0]?.tone)).toBe(
        state === "on" ? "text" : "muted",
      );
      // Each line is directly below the line before it.
      expect(box.top - above, `${about}: ${line}`).toBeGreaterThan(0.5);
      expect(box.top - above, `${about}: ${line}`).toBeLessThan(4);
      above = box.bottom;
    }
  }
}

function expectLarge(picture: Picture, { large, isMix = false }: State, about: string): void {
  const isType = large !== null && large !== "none";
  // In the mix, only two tiles are bright, and this type covers more.
  const words = labelsOf(picture).filter(({ key }) => key.startsWith("above"));
  expect(words.map(wordsOf), about).toEqual(
    !isType ? [] : [isMix ? "One type for both tiles" : "One type for all that fit"],
  );
  expect(textOf(picture, "none"), about).toBe(large === "none" ? "No type fits" : undefined);
  const edge = picture.lines.find(({ key }) => key === "large edge");
  expect([edge?.strength, edge?.tone]).toEqual(isType ? [1, "answer"] : [undefined, undefined]);
  if (edge !== undefined) {
    const [title, line] = [boundsOf(lettersOf(words[0] as Label<Tone>)), boundsOf(edge.points)];
    expect(line.top - title.bottom, about).toBeGreaterThan(0.5);
    expect(line.top - title.bottom, about).toBeLessThan(3);
    expect(Math.abs(line.left - title.left), about).toBeLessThan(2);
    expect(edge.width).toBeGreaterThan(0.3);
    // It is beside or below the code, and never on it.
    for (const { key } of picture.surfaces.filter((one) => one.key.endsWith(" off"))) {
      const bar = boxOf(picture, key);
      expect(line.left > bar.right || line.top > bar.bottom, `${about}: ${key}`).toBe(true);
    }
  }
  SIDES.forEach((side, i) => {
    const texts = labelsOf(picture).filter(({ key }) => key.startsWith(`large ${side} `));
    const word = isType ? large[i] : undefined;
    expect(texts.map(wordsOf), `${about}: ${side}`).toEqual(word === undefined ? [] : [word]);
    const isHole = word === "X" || word === "Y";
    const ground = surfaceOf(picture, `large ${side}`);
    expect([ground?.tone, ground?.light, ground?.strength], `${about}: ${side}`).toEqual(
      isType && !isHole ? [side, 1, 1] : [undefined, undefined, undefined],
    );
    const hole = surfaceOf(picture, `large ${side} hole`);
    expect([hole?.tone, hole?.strength]).toEqual(isType ? ["empty", 1] : [undefined, undefined]);
    const [text] = texts;
    if (text !== undefined && edge !== undefined) {
      expect(inkOf(text.parts[0]?.tone)).toBe(isHole ? "answer" : "dark");
      const box = boxOf(picture, `large ${side} hole`);
      expect(isInside(boundsOf(lettersOf(text)), box)).toBe(true);
      expect(isInside(box, boundsOf(edge.points))).toBe(true);
    }
  });
}

function expectPicture(picture: Picture, state: State, about: string, k: 0 | 1): void {
  expectTiles(picture, state, about, k);
  expectCode(picture, state, about);
  expectLarge(picture, state, about);
  const picked = picture.lines.find(({ key }) => key === "picked");
  expect(picked !== undefined, about).toBe(state.picked !== undefined);
  if (picked !== undefined && state.picked !== undefined) {
    const [line, tile] = [boundsOf(picked.points), tileOf(picture, state.picked)];
    expect(isInside(tile, line)).toBe(true);
    expect(line.left).toBeGreaterThan(tile.left - 1);
    expect(line.top).toBeGreaterThan(tile.top - 1);
    expect([picked.tone, picked.strength]).toEqual(["text", 1]);
    expect(picked.width).toBeGreaterThan(0.3);
  }
  // The code and the large type stand beside the table, or below it.
  const [corner, low] = [tileOf(picture, "date int"), tileOf(picture, "int date")];
  const others = labelsOf(picture).filter(({ key }) =>
    /^(code|function|above|large|none)/.test(key),
  );
  for (const text of others) {
    const box = boundsOf(lettersOf(text));
    expect(k === 0 ? box.left - corner.right : box.top - low.bottom, text.key).toBeGreaterThan(4);
  }
  const notes = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
  for (const note of notes) {
    expect(inkOf(note.parts[0]?.tone)).toBe("text");
    const box = boundsOf(lettersOf(note));
    expect(box.top, about).toBeGreaterThan(k === 0 ? low.bottom + 8 : 36);
    expect(box.bottom, about).toBeLessThan(49.5);
    expect(box.left - low.left).toBeLessThan(1);
  }
}

const film: Readonly<Record<string, State>> = {
  tiles: { code: null, bright: ALL, large: null },
  code: { code: {}, bright: ALL, large: null },
  holes: { code: {}, bright: ALL, large: ["X", "Y"] },
  "add line": { code: { add: "new" }, bright: ALL, large: ["X", "Y"] },
  add: { code: { add: "on" }, bright: allowed(["add"]), large: ["int", "Y"] },
  "truth line": { code: { truth: "new" }, bright: ALL, large: ["X", "Y"] },
  truth: { code: { truth: "on" }, bright: allowed(["truth"]), large: ["X", "bool"] },
  "both lines": {
    code: { add: "new", truth: "on" },
    bright: allowed(["truth"]),
    large: ["X", "bool"],
  },
  both: { code: { add: "on", truth: "on" }, bright: ["int bool"], large: ["int", "bool"] },
  "same line": { code: { same: "new" }, bright: ALL, large: ["X", "Y"] },
  same: { code: { same: "on" }, bright: allowed(["same"]), large: ["X", "X"] },
  ask: { code: { add: "new", same: "on" }, bright: allowed(["same"]), large: ["X", "X"] },
  one: { code: { add: "on", same: "on" }, bright: ["int int"], large: ["int", "int"] },
  "all lines": {
    code: { add: "on", truth: "new", same: "on" },
    bright: ["int int"],
    large: ["int", "int"],
  },
  none: { code: { add: "on", truth: "on", same: "on" }, bright: [], large: "none" },
  mix: { code: null, bright: ["bool int", "int bool"], large: null },
  "holes again": {
    code: null,
    bright: ["bool int", "int bool"],
    large: ["X", "Y"],
    isMix: true,
  },
  other: { code: null, bright: ALL, large: ["X", "Y"] },
  never: { code: null, bright: ALL, large: ["X", "Y"] },
  proved: { code: { same: "on" }, bright: allowed(["same"]), large: ["X", "X"] },
  back: { code: { add: "new", truth: "new", same: "new" }, bright: ALL, large: ["X", "Y"] },
  try: { code: { add: "new", truth: "new", same: "new" }, bright: ALL, large: ["X", "Y"] },
};
/** The one type of each code, in the order of `CODES`. */
const LARGE: readonly State["large"][] = [
  ["X", "Y"],
  ["int", "Y"],
  ["X", "bool"],
  ["int", "bool"],
  ["X", "X"],
  ["int", "int"],
  ["bool", "bool"],
  "none",
];
const EACH_PICK = [NONE, ...ALL.keys()];
const OWN = CODES.flatMap((lines) => EACH_PICK.map((picked) => ({ lines, picked })));

describe("the picture", () => {
  it("starts with one large type: first what goes in, and then what comes out", () => {
    formsOf(at("input")).forEach((picture, k) => {
      expect(labelsOf(picture).map(wordsOf)).toEqual(["int"]);
      expect(surfaceOf(picture, "result place")).toMatchObject({ tone: "empty", strength: 1 });
      const [half, place] = [boxOf(picture, "input of int bool"), boxOf(picture, "result place")];
      expect(place.left - half.right).toBeGreaterThan(0);
      expect(place.left - half.right).toBeLessThan(2);
      const next = formsOf(at("result"))[k] as Picture;
      const words = labelsOf(next).filter(({ key }) => !key.startsWith("note "));
      expect(words.map(wordsOf)).toEqual(["int", "bool"]);
      expect(surfaceOf(next, "result place")).toBeUndefined();
      expect(boxOf(next, "result of int bool")).toEqual(place);
      const [near, far] = [tileOf(next, "int bool"), tileOf(LAST[k] as Picture, "int bool")];
      expect(near.right - near.left).toBeGreaterThan(3 * (far.right - far.left));
      expect(middleOf(near)[0]).toBeCloseTo(0, 6);
      expect(Math.abs(middleOf(near)[1] + 5)).toBeLessThan(10);
      expect(boundsIn(next, "result of int bool").bottom).toBeLessThan(near.bottom);
      expect(next.surfaces.map(({ tone, light }) => [tone, light])).toEqual([
        ["input", 1],
        ["result", 1],
      ]);
    });
  });

  it("puts the first type at its place, and then the others come from there", () => {
    const steps = 60;
    for (const k of both) {
      const goal = LAST[k];
      const seen: string[] = [];
      let before = Number.POSITIVE_INFINITY;
      for (let i = 0; i <= steps; i += 1) {
        const picture = formsOf({ ...START, shot: shotOf("result") + i / steps })[k];
        const [now, end] = [tileOf(picture, "int bool"), tileOf(goal, "int bool")];
        const wide = now.right - now.left;
        expect(wide).toBeLessThanOrEqual(before + 1e-9);
        before = wide;
        for (const pair of ALL.filter((one) => one !== "int bool")) {
          const strength = surfaceOf(picture, halfKey(pair, "input"))?.strength ?? 0;
          if (strength > 0) {
            // Another type comes only when the first one is at its place.
            expect(now.left).toBeCloseTo(end.left, 6);
            if (!seen.includes(pair)) {
              seen.push(pair);
            }
          }
        }
      }
      const far = (pair: string): number => (ALL.indexOf(pair) % 4) + (ALL.indexOf(pair) >> 2);
      expect(seen).toHaveLength(15);
      expect(seen.map(far)).toEqual(seen.map(far).toSorted((a, b) => a - b));
    }
  });

  it("has the right types, lines and answer at each rest of the film", () => {
    expect(["input", "result", ...Object.keys(film)]).toEqual(FILM.names);
    for (const [name, state] of Object.entries(film)) {
      for (const k of both) {
        expectPicture(formsOf(at(name))[k], state, name, k);
      }
    }
  });

  it("has the right types and the right answer for each code of the person", () => {
    for (const { lines, picked } of OWN) {
      const pair = ALL[picked];
      const state: State = {
        code: Object.fromEntries(
          LINES.map((line) => [line, lines.includes(line) ? "on" : "new"] as const),
        ),
        bright: allowed(lines),
        large: LARGE[CODES.indexOf(lines)] ?? null,
        ...(pair === undefined ? {} : { picked: pair }),
      };
      for (const k of both) {
        expectPicture(formsOf(own(lines, picked))[k], state, `${lines.join()} ${pair}`, k);
      }
    }
  });

  it("belongs to the film until the last shot, and then to the person", () => {
    const shot = shotOf("try") - 0.5;
    formsOf({ ...own(["add"], 5), shot }).forEach((picture, k) => {
      expect(picture).toEqual(formsOf({ ...START, shot })[k]);
      expect(picture.areas).toEqual([]);
    });
    const direct = ["add", "truth", "same", "picked"];
    for (let t = 0; t < scene.duration; t += 0.1) {
      const { params, controls } = scene.frame(t, {});
      const isOwn = (params as TemplateParams).shot === shotOf("try");
      expect(
        direct.map((key) => controls.includes(key as never)),
        `${t}`,
      ).toEqual(direct.map(() => isOwn));
    }
  });

  it("has tiles with round corners outside and straight edges between the two halves", () => {
    for (const picture of LAST) {
      for (const pair of ALL) {
        SIDES.forEach((side, i) => {
          const box = boxOf(picture, halfKey(pair, side));
          const outline = surfaceOf(picture, halfKey(pair, side))?.outline ?? [];
          const isCorner = (x: number, y: number): boolean =>
            outline.some(([a, b]) => Math.hypot(a - x, b - y) < 0.01);
          const [out, inside] = i === 0 ? [box.left, box.right] : [box.right, box.left];
          for (const y of [box.top, box.bottom]) {
            expect([isCorner(out, y), isCorner(inside, y)], pair).toEqual([false, true]);
          }
          // The corner is cut by more than a small part of the height.
          const away = Math.min(...outline.map(([x, y]) => Math.hypot(x - out, y - box.top)));
          expect(away / (box.bottom - box.top)).toBeGreaterThan(0.05);
          expect(away / (box.bottom - box.top)).toBeLessThan(0.15);
        });
      }
    }
  });

  it("makes room for a line before the line comes, and never shows two answers", () => {
    for (let shot = 0; shot <= shotOf("try"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        const lines = LINES.filter(
          (line) => (surfaceOf(picture, `${line} off`)?.strength ?? 0) > 0.05,
        ).map((line) => boxOf(picture, `${line} off`));
        lines.slice(1).forEach((box, i) => {
          expect(box.top, `${shot}`).toBeGreaterThan(lines[i]?.bottom ?? 0);
        });
        const answers = ["above", "none"].filter((key) =>
          labelsOf(picture).some((label) => label.key === key && label.strength > 0.001),
        );
        expect(answers.length, `${shot}`).toBeLessThan(2);
      }
    }
  });

  it("has clear texts at each rest", () => {
    for (const p of [
      ...FILM.names.map(at),
      ...OWN.map(({ lines, picked }) => own(lines, picked)),
    ]) {
      for (const k of both) {
        for (const { key, size, strength } of labelsOf(formsOf(p)[k])) {
          expect(strength, key).toBe(1);
          const least = key.startsWith("large ")
            ? [9, 6]
            : /^(input|result|code|function)/.test(key)
              ? [4.2, 3.4]
              : [3.5, 3.2];
          expect(size, key).toBeGreaterThanOrEqual(least[k] ?? 0);
        }
      }
    }
  });

  it("changes the ink of a word only while its ground is between dark and bright", () => {
    for (let shot = shotOf("holes"); shot < shotOf("try"); shot += 0.02) {
      for (const picture of formsOf({ ...START, shot })) {
        for (const pair of ALL) {
          const light = surfaceOf(picture, halfKey(pair, "input"))?.light ?? 0;
          const ink = inkOf(textIn(picture, halfKey(pair, "input")).parts[0]?.tone);
          if (light < 0.45 || light > 0.55) {
            expect(ink).toBe(light < 0.5 ? "text" : "dark");
          }
        }
      }
    }
  });

  it("draws what is full over its empty place", () => {
    for (const p of [
      ...FILM.names.map(at),
      ...CODES.map((lines) => own(lines)),
      { ...START, shot: shotOf("result") - 0.5 },
    ]) {
      for (const picture of formsOf(p)) {
        const keys = picture.surfaces.map(({ key }) => key);
        const pairs = [
          ...LINES.map((line) => [`${line} off`, line]),
          ...SIDES.map((side) => [`large ${side} hole`, `large ${side}`]),
          ["result place", "result of int bool"],
        ];
        for (const [empty = "", full = ""] of pairs) {
          if (keys.includes(empty) && keys.includes(full)) {
            expect(keys.indexOf(full), full).toBeGreaterThan(keys.indexOf(empty));
            expect(boxOf(picture, full)).toEqual(boxOf(picture, empty));
          }
        }
        // The ends of a line are round.
        for (const { key, outline } of picture.surfaces.filter((one) => one.key.endsWith(" off"))) {
          const { left, top, bottom } = boxOf(picture, key);
          const near = Math.min(...outline.map(([x, y]) => Math.hypot(x - left, y - top)));
          expect(near / (bottom - top)).toBeGreaterThan(0.15);
        }
      }
    }
  });

  it("has only two bright tiles in the mix, also on the way to it", () => {
    for (let k = 0; k <= 1; k += 0.02) {
      for (const picture of formsOf({ ...START, shot: shotOf("none") + k })) {
        for (const pair of ALL.filter((one) => !["int bool", "bool int"].includes(one))) {
          expect(surfaceOf(picture, halfKey(pair, "input"))?.light ?? 0, pair).toBeLessThan(0.1);
        }
      }
    }
  });

  it("has cream only for the answer", () => {
    for (const p of [
      ...FILM.names.map(at),
      ...OWN.map(({ lines, picked }) => own(lines, picked)),
    ]) {
      for (const picture of formsOf(p)) {
        const cream = [
          ...labelsOf(picture)
            .filter(({ parts }) => parts.some(({ tone }) => inkOf(tone) === "answer"))
            .map(({ key }) => key),
          ...picture.lines.filter(({ tone }) => tone === "answer").map(({ key }) => key),
        ];
        expect(cream.every((key) => /^(large|above|none)/.test(key))).toBe(true);
        const titles = labelsOf(picture).filter(({ key }) => /^(above|none)/.test(key));
        expect(titles.every(({ key }) => cream.includes(key))).toBe(true);
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
    expect(tones).toEqual({
      input: "sym-1",
      result: "sym-2",
      answer: "sym-3",
      line: "region",
      empty: "ghost",
      text: "fg",
      muted: "muted",
      dark: "dark",
    });
  });

  const params: fc.Arbitrary<TemplateParams> = fc.oneof(
    between(0, shotOf("try")).map((shot) => ({ ...START, shot })),
    fc.constantFrom(...OWN).map(({ lines, picked }) => own(lines, picked)),
  );
  test.prop([params])("stays in the picture, and has each key one time", (p) => {
    const [wide, tall] = formsOf(p);
    expect(outsideOf(wide, 88.9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    expect(doubleKeys(wide)).toEqual([]);
    expect(doubleKeys(tall)).toEqual([]);
  });

  it("has no text on another text at any moment", () => {
    const moments = Array.from({ length: shotOf("try") * 20 + 1 }, (_, i) => ({
      ...START,
      shot: i / 20,
    }));
    for (const p of [...moments, ...CODES.map((lines) => own(lines))]) {
      for (const picture of formsOf(p)) {
        expect(textsOnTexts(picture), `${p.shot}`).toEqual([]);
      }
    }
  });

  it.each(both)("has no part that comes or goes at once, in form %i", (k) => {
    const pictureAt = (shot: number) => formsOf({ ...START, shot })[k];
    expect(jumpsOf(pictureAt, shotOf("try"), "lines too")).toEqual([]);
  });
});

describe("the clicks", () => {
  it("choose a line, or ask for a type", () => {
    for (const { lines, picked } of OWN) {
      for (const picture of formsOf(own(lines, picked))) {
        const { areas } = picture;
        expect(areas.map(({ label, set }) => [label, set])).toEqual([
          ["The line x + 1", { add: 1 }],
          ["The line return true", { truth: 1 }],
          ["The line return x", { same: 1 }],
          ...ALL.map((pair, i) => {
            const [input, result] = pair.split(" ");
            return [`Ask for the type ${input} in, ${result} out`, { picked: i }];
          }),
        ]);
        expect(areas.map(({ pressed }) => pressed)).toEqual([
          ...LINES.map((line) => lines.includes(line)),
          ...ALL.map((_, i) => i === picked),
        ]);
        expect(areas.map(({ tabStop }) => tabStop)).toEqual([
          ...LINES.map(() => true),
          ...ALL.map((pair) => pair.startsWith("int ")),
        ]);
        expect(areasOnAreas(areas)).toEqual([]);
        areas.forEach(({ corners }, i) => {
          const line = LINES[i];
          const box =
            line === undefined
              ? tileOf(picture, ALL[i - LINES.length] ?? "")
              : boxOf(picture, `${line} off`);
          const area = boundsOf(corners);
          for (const side of ["left", "right", "top", "bottom"] as const) {
            expect(area[side]).toBeCloseTo(box[side], 6);
          }
        });
      }
    }
    for (const name of FILM.names) {
      for (const picture of formsOf(at(name))) {
        expect(picture.areas.length > 0).toBe(name === "try");
      }
    }
    expect(scene.controls.find(({ key }) => key === "picked")).toMatchObject({
      min: NONE,
      max: 15,
    });
  });
});

describe("the words", () => {
  const says: Readonly<Record<string, readonly [captions: readonly string[], note: string]>> = {
    input: [["This function takes an int."], ""],
    result: [
      ["And it gives back a bool."],
      "In many languages, we write this type as int -> bool.",
    ],
    tiles: [
      ["Each tile is the type of a function."],
      "These are only the first types. The table goes on without end.",
    ],
    code: [
      ["A compiler must find the type of f.", "It has read nothing: all types fit."],
      "The language is like ML. For example, + takes only ints.",
    ],
    holes: [
      ["So the answer is a type with holes."],
      "X and Y are holes, or open types. A hole takes any one type.",
    ],
    "add line": [["The first line is x + 1."], ""],
    add: [
      ["So an int must go in."],
      "The hole X is filled now. Y is still open: no line returns yet.",
    ],
    "truth line": [["Now f only returns true."], ""],
    truth: [
      ["So a bool must come out."],
      "X is open, and each type fits there. In a data cube, “all” says the same.",
    ],
    "both lines": [["Now f has both of these lines."], ""],
    both: [
      ["So one type is left."],
      "Both holes are filled. Only this type is right for both lines.",
    ],
    "same line": [["Now f only returns x."], ""],
    same: [
      ["So the two types must be the same."],
      "X stands in both places. It is one hole, so it takes the same type two times.",
    ],
    ask: [["Now it also has the line x + 1.", "How many types fit both lines?"], ""],
    one: [
      ["One: an int in, and an int out."],
      "An int fills the hole X, so it stands in both places.",
    ],
    "all lines": [
      ["Now it also returns true."],
      "It returns true in one case, and x in another case.",
    ],
    none: [
      ["No tile is left: a type error."],
      "The result must be an int and a bool. The compiler stops with an error.",
    ],
    mix: [["Can only these two types fit?"], ""],
    "holes again": [
      ["One type for both needs two holes."],
      "Int and bool go in: the left half is a hole. Both come out: the right half is one, too.",
    ],
    other: [
      ["Then all the others fit, too."],
      "With two holes, each tile fits, and not only these two.",
    ],
    never: [
      ["So an answer is never such a mix."],
      "This is true for a language like ML. With overloading, such a mix can fit.",
    ],
    proved: [
      ["One type with holes is enough."],
      "Proved for the core of ML. The type for exactly these is called principal type.",
    ],
    back: [["Choose lines, or click a tile."], "A second click takes a line away again."],
    try: [["Choose lines, or click a tile."], "A second click takes a line away again."],
  };

  it("stand at the right picture, also while it is on its way", () => {
    expect(Object.keys(says)).toEqual(FILM.names);
    for (const [name, [, note]] of Object.entries(says)) {
      for (const picture of formsOf(at(name))) {
        const texts = labelsOf(picture).filter(({ key }) => key.startsWith("note "));
        expect(texts.map(wordsOf).join(" "), name).toBe(note);
      }
    }
    // The words of a shot start with the motion to it, and stay until the next motion.
    const heard = new Map<string, Set<string>>();
    for (let t = 0; t < scene.duration; t += 0.05) {
      const { params, caption } = scene.frame(t, {});
      const name = FILM.names[Math.ceil((params as TemplateParams).shot)] ?? "?";
      heard.set(name, (heard.get(name) ?? new Set()).add(caption));
    }
    expect([...heard].map(([name, captions]) => [name, ...captions])).toEqual(
      Object.entries(says).map(([name, [captions]]) => [name, ...captions]),
    );
  });

  it("have the right answer to the question", () => {
    expect(allowed(["add", "same"])).toHaveLength(1);
    expect(scene.controls.find(({ key }) => key === "guess")).toMatchObject({
      label: "How many types fit both lines?",
      options: ["None", "One", "Endlessly many"],
    });
    const starts = ["One:", "No, one:", "Right:", "No, one:"];
    starts.forEach((start, guess) => {
      expect(model({ ...START, guess }).guess).toBe([null, "none", "one", "endless"][guess]);
      const captions = captionsOf(scene, "same", guess === 0 ? {} : { guess });
      expect(captions.slice(-2)).toEqual([
        "How many types fit both lines?",
        `${start} an int in, and an int out.`,
      ]);
    });
  });

  it("say what the picture of the person shows", () => {
    const heard = new Set(Object.values(says).flatMap(([captions]) => captions));
    const captionFor = (lines: readonly Line[], picked: number): string => {
      const { caption } = scene.frame(scene.duration, own(lines, picked));
      heard.add(caption);
      return caption;
    };
    expect(CODES.map((lines) => captionFor(lines, NONE))).toEqual([
      "Choose lines, or click a tile.",
      "One half is known, one is open.",
      "One half is known, one is open.",
      "One type is left.",
      "All types with two equal halves fit.",
      "One type is left.",
      "One type is left.",
      "No type fits all three lines.",
    ]);
    for (const { lines, picked } of OWN.filter((one) => one.picked !== NONE)) {
      const caption = captionFor(lines, picked);
      const pair = ALL[picked] ?? "";
      const [input = "", result = ""] = pair.split(" ");
      const wrong = lines.find((line) => !ALLOWS[line](pair));
      const about = `${lines.join()}: ${pair}`;
      const an = (type: string): string => (type === "int" ? "an int" : `a ${type}`);
      if (wrong === undefined) {
        const large: readonly string[] = [LARGE[CODES.indexOf(lines)] ?? []].flat();
        const filled = [
          ...(large.includes("X") ? [`X is ${input}`] : []),
          ...(large.includes("Y") ? [`Y is ${result}`] : []),
        ].join(", ");
        expect(caption, about).toBe(
          filled === "" ? "It fits: no hole is left." : `It fits: ${filled}.`,
        );
      } else {
        // The first line that does not allow it.
        expect(caption, about).toBe(
          {
            add: `x + 1 needs an int, not ${an(input)}.`,
            truth: `It returns a bool, not ${an(result)}.`,
            same: `return x gives ${an(input)}, not ${an(result)}.`,
          }[wrong],
        );
      }
    }
    // Each sentence has room in the picture.
    for (const words of heard) {
      const text = typeset("caption", CAPTION, words, "text", "title", { anchor: "start" });
      expect(edgesOf(text)[1], words).toBeLessThan(800 / 9);
    }
  });
});

describe("the film", () => {
  it("has names for the steps", () => {
    expect(scene.steps.map(({ title }) => title)).toEqual([
      "The type of a function",
      "Two holes",
      "A line fills a hole",
      "One hole, two places",
      "No type fits",
      "Never a mix",
      "Write your own function",
    ]);
  });

  it("rests at each shot", () => {
    const all = new Set<number>();
    for (let t = 0.05; t < scene.duration; t += 0.05) {
      const [now, before] = [t, t - 0.04].map(
        (one) => (scene.frame(one, {}).params as TemplateParams).shot,
      );
      if (now === before && now !== undefined) {
        all.add(now);
      }
    }
    expect([...all].toSorted((a, b) => a - b)).toEqual(FILM.names.map(shotOf));
  });
});
