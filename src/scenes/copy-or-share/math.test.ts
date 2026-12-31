import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { CAPTION, type Drawing, edgesOf, type Place, typeset } from "../../math/drawing";
import { areasOnAreas, boundsOf } from "../../test/area";
import { captionsOf, restsOf } from "../../test/film";
import {
  doubleKeys,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  textsOnTexts,
} from "../../test/picture";
import { type CopyParams, model, type Tone } from "./math";
import { ANSWERS } from "./math/draw";
import { FILM, NOTES, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { judge, type Program, RULES, type Rule, VALUES } from "./math/program";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * A second way: the compiler as a book has it. A type is an unknown, a known type, or a function. A name with
 * a definition keeps its type and the unknowns that are general. Each use puts new unknowns in their place.
 */
type Type =
  | { readonly unknown: string }
  | { readonly known: string }
  | { readonly from: Type; readonly to: Type };
type World = ReadonlyMap<string, Type>;
const unknownsOf = (type: Type): string[] =>
  "unknown" in type
    ? [type.unknown]
    : "known" in type
      ? []
      : [...unknownsOf(type.from), ...unknownsOf(type.to)];
const put = (type: Type, world: World): Type =>
  "unknown" in type
    ? (world.get(type.unknown) ?? type)
    : "known" in type
      ? type
      : { from: put(type.from, world), to: put(type.to, world) };

/** All types that are equal, as groups. The unknowns have the names Y, X, and the same with the number of the use. */
function compile(rule: Rule, { values, trim }: Program) {
  const groups: string[][] = [];
  const equal = (a: Type, b: Type) => {
    const [first, second] = [a, b].map((type) => {
      const name = "unknown" in type ? type.unknown : "known" in type ? type.known : "function";
      return groups.find((group) => group.includes(name)) ?? [name];
    }) as [string[], string[]];
    const rest = groups.filter((group) => group !== first && group !== second);
    groups.splice(0, groups.length, ...rest, [...new Set([...first, ...second])]);
  };
  const x: Type = { unknown: "X" };
  const log: Type = { from: { unknown: "Y" }, to: x };
  // The unknowns of the type that the code around the function does not have.
  const around = unknownsOf(x);
  const general = {
    share: [],
    own: unknownsOf(log).filter((one) => !around.includes(one)),
    all: unknownsOf(log),
  }[rule];
  const results = values.map((value, i) => {
    const use = put(log, new Map(general.map((one) => [one, { unknown: `${one}${i + 1}` }])));
    if (!("from" in use)) {
      throw new Error("log is a function.");
    }
    equal(use.from, { known: value === "1" ? `int ${i + 1}` : `text ${i + 1}` });
    return use;
  });
  if (trim && results[0] !== undefined) {
    equal(results[0].to, { known: "text of trim" });
  }
  equal(x, { known: "int of f(5)" });
  const errors = groups.filter(
    (group) =>
      group.some((one) => one.startsWith("int")) && group.some((one) => one.startsWith("text")),
  );
  return { groups, errors, uses: results };
}

/** A second way: the program runs. */
function run({ values, trim }: Program): boolean {
  const trimmed = (value: unknown): string => {
    if (typeof value !== "string") {
      throw new TypeError("trim takes a text.");
    }
    return value.trim();
  };
  const f = (x: unknown) => {
    const log = (_: unknown) => x;
    const [first, second] = values.map((value) => (value === "1" ? 1 : "a"));
    trim ? trimmed(log(first)) : log(first);
    log(second);
  };
  try {
    f(5);
    return true;
  } catch (error) {
    expect(error).toBeInstanceOf(TypeError);
    return false;
  }
}

const PROGRAMS: readonly Program[] = VALUES.flatMap((first) =>
  VALUES.flatMap((second) =>
    [false, true].map((trim): Program => ({ values: [first, second], trim })),
  ),
);

describe("the three rules", () => {
  it("say the same as the second way", () => {
    for (const rule of RULES) {
      for (const program of PROGRAMS) {
        const { errors } = compile(rule, program);
        const { ownFails, outerFails, fits, crashes } = judge(rule, program);
        const name = `${rule} ${JSON.stringify(program)}`;
        expect(fits, name).toBe(errors.length === 0);
        expect(ownFails, name).toBe(errors.some((group) => group.includes("Y")));
        expect(outerFails, name).toBe(errors.some((group) => group.includes("X")));
        expect(crashes, name).toBe(!run(program));
      }
    }
  });

  it("have the counts of the research file", () => {
    const counts = RULES.map((rule) => {
      const all = PROGRAMS.map((program) => judge(rule, program));
      const [pass, refused] = [all.filter(({ fits }) => fits), all.filter(({ fits }) => !fits)];
      return [
        pass.length,
        pass.filter(({ crashes }) => crashes).length,
        refused.length,
        refused.filter(({ crashes }) => !crashes).length,
      ];
    });
    expect(counts).toEqual([
      [2, 0, 6, 2],
      [4, 0, 4, 0],
      [8, 4, 0, 0],
    ]);
  });
});

type Picture = Drawing<Tone>;
const NOTHING: CopyParams = { shot: 0, guess: 0, rule: 1, first: 0, second: 1, trim: 0 };
const SHOTS: readonly CopyParams[] = FILM.names.map((_, shot) => ({ ...NOTHING, shot }));
const TRY: CopyParams = { ...NOTHING, shot: shotOf("try") };
const CHOICES: readonly CopyParams[] = RULES.flatMap((_, rule) =>
  PROGRAMS.map(({ values: [first, second], trim }) => ({
    ...TRY,
    rule,
    first: VALUES.indexOf(first),
    second: VALUES.indexOf(second),
    trim: trim ? 1 : 0,
  })),
);
const programOf = ({ first, second, trim }: CopyParams): Program => ({
  values: [VALUES[first] ?? "1", VALUES[second] ?? "1"],
  trim: trim === 1,
});
const FORMS = [
  { form: "wide", size: WIDE, right: 88.9 },
  { form: "phone", size: TALL, right: 40 },
] as const;
const picturesOf = (p: CopyParams) => {
  const { drawing, tall } = model(p);
  return FORMS.map((form) => ({ ...form, picture: form.form === "wide" ? drawing : tall }));
};
/** The pictures at rest. Many tests look at them, so each one is drawn one time. */
const known = new Map([...SHOTS, ...CHOICES].map((p) => [p, picturesOf(p)] as const));
const formsOf = (p: CopyParams) => known.get(p) ?? picturesOf(p);
const wordsOf = ({ parts }: { readonly parts: readonly { readonly text: string }[] }): string =>
  parts.map(({ text }) => text).join("");
const surfacesOf = ({ surfaces, moving }: Picture) => [...surfaces, ...(moving?.surfaces ?? [])];
const inOrder = (texts: readonly string[]): string[] => [...texts].sort();

type Sides = ReturnType<typeof boundsOf>;
const isInside = ([x, y]: Place, { left, right, top, bottom }: Sides, free = 0.01): boolean =>
  x > left - free && x < right + free && y > top - free && y < bottom + free;
const middleOf = ({ left, right, top, bottom }: Sides): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];

/** What a person sees: the tiles with their words, the blocks around them, and the lines between them. */
function seenIn(picture: Picture, size: typeof WIDE) {
  const strong = surfacesOf(picture).filter(({ strength }) => strength > 0.5);
  // The blocks and the boxes are below all tiles.
  const isBelow = strong.map(({ tone }) => tone === "block" || tone === "ground");
  expect(isBelow.lastIndexOf(true)).toBeLessThan(
    isBelow.includes(false) ? isBelow.indexOf(false) : 99,
  );
  const boxesOf = (tone: Tone) =>
    strong.filter((one) => one.tone === tone).map(({ outline }) => boundsOf(outline));
  const all = strong
    .filter(({ tone }) => ["own", "outer", "known", "clash"].includes(tone))
    .map(({ outline, tone, light }) => ({ sides: boundsOf(outline), tone, light }));
  // A tile that lies on another one hides it.
  const tiles = all
    .filter(({ sides }, i) => !all.slice(i + 1).some((one) => same(one.sides, sides)))
    .map((tile) => {
      const place = middleOf(tile.sides);
      const label = labelsOf(picture).find(
        (one) =>
          one.strength > 0.5 &&
          Math.abs((edgesOf(one)[0] + edgesOf(one)[1]) / 2 - place[0]) < 0.01 &&
          lettersOf(one).every((corner) => isInside(corner, tile.sides)),
      );
      const arrow = picture.lines.find(
        ({ points }) => points.length === 5 && points.every((point) => isInside(point, tile.sides)),
      );
      expect((label === undefined) === (arrow !== undefined), "one word or an arrow").toBe(true);
      const [, tip, up, , down] = arrow?.points ?? [];
      if (tip !== undefined && up !== undefined && down !== undefined) {
        expect(up[0] < tip[0] && down[0] < tip[0], "the head points to the right").toBe(true);
        expect(up[1] - tip[1], "the head has two sides").toBeCloseTo(tip[1] - down[1], 6);
        expect(up[1]).toBeLessThan(tip[1]);
      }
      const row = size.rows.findIndex((y) => Math.abs(y - place[1]) < 0.01);
      const word = label === undefined ? "→" : wordsOf(label);
      const ink = label === undefined ? arrow?.tone : label.parts[0]?.tone;
      return { ...tile, place, row, word, ink };
    })
    .sort((a, b) => a.place[0] - b.place[0]);
  const rows = size.rows.map((_, i) =>
    tiles
      .filter(({ row }) => row === i)
      .map(({ word }) => word)
      .join(" "),
  );
  const blocks = boxesOf("block").map((sides) =>
    tiles.filter(({ place }) => isInside(place, sides)),
  );
  const lines = picture.lines
    .filter(({ points, strength }) => points.length !== 5 && strength > 0.5)
    .filter(({ tone }) => tone === "own" || tone === "outer")
    .map(({ key, points, tone }) => {
      const [from, to] = [points[0], points.at(-1)].map((end) =>
        tiles.find(({ sides }) => end !== undefined && isInside(end, sides)),
      );
      expect(from, key).toBeDefined();
      expect(to, key).toBeDefined();
      return { key, points, tone, from, to };
    });
  const boxes = boxesOf("ground").sort((a, b) => a.top - b.top);
  return { tiles, rows, blocks, lines, boxes };
}
const same = (a: Sides, b: Sides): boolean =>
  Math.hypot(a.left - b.left, a.right - b.right, a.top - b.top, a.bottom - b.bottom) < 0.01;
const seen = (p: CopyParams, i: 0 | 1) => {
  const { picture, size } = formsOf(p)[i] ?? { picture: model(p).drawing, size: WIDE };
  return seenIn(picture, size);
};
const BOTH = [0, 1] as const;
const wordsAt = (picture: Picture, key: string): string =>
  picture.labels
    .filter((label) => label.key.startsWith(key) && label.strength > 0.95)
    .map(wordsOf)
    .join(" ");

describe("the picture", () => {
  it("has the tiles of the words in the rows of the code", () => {
    const LOG = "Y →";
    const X = "X";
    const own = [X, LOG, "int Y →", "text Y →", ""];
    const expected: Readonly<Record<string, readonly string[]>> = {
      code: ["", "", "", "", ""],
      uses: ["", "", "", "", ""],
      "own y": ["", "", "1", '"a"', ""],
      "one x": ["5", "", "1", '"a"', ""],
      types: [X, "Y", "", "", ""],
      function: [X, LOG, "", "", ""],
      box: [X, LOG, "", "", ""],
      "one for all": [X, LOG, "", "", ""],
      int: [X, LOG, "int", "", ""],
      text: [X, LOG, "int", "text", ""],
      "no type": [X, LOG, "int", "text", ""],
      runs: [X, LOG, "int", "text", ""],
      apart: [X, LOG, "int", "text", ""],
      ask: [X, LOG, "int", "text", ""],
      copy: own,
      joined: own,
      "one outer": own,
      answer: own,
      trim: [X, LOG, "int Y → text", "text Y →", ""],
      "x is text": ["X text", LOG, "int Y →", "text Y →", ""],
      call: ["X text", LOG, "int Y →", "text Y →", "int"],
      "x is int": ["int X text", LOG, "int Y →", "text Y →", ""],
      "outer fails": ["int X text", LOG, "int Y →", "text Y →", ""],
      "copy all": [X, LOG, "int Y → X text", "text Y → X", "int"],
      "all fits": ["int X", LOG, "int Y → X text", "text Y → X", ""],
      crash: ["int X", LOG, "int Y → 5 text", "text Y → X", ""],
      ended: ["int X", LOG, "int Y → X text", "text Y → X", ""],
      letters: own,
      "letter Y": own,
      "letter X": own,
      try: ["int X", LOG, "int Y →", "text Y →", ""],
    };
    expect(Object.keys(expected)).toEqual(FILM.names);
    for (const p of SHOTS) {
      const name = FILM.names[p.shot] ?? "";
      for (const i of BOTH) {
        expect(seen(p, i).rows, `${i} ${name}`).toEqual(expected[name]);
      }
    }
  });

  it("has one block around the types that the words make equal", () => {
    const own = ["int Y", "text Y"];
    const expected: Readonly<Record<string, readonly string[]>> = {
      int: ["Y int"],
      text: ["Y int text"],
      "no type": ["Y int text"],
      runs: ["Y int text"],
      joined: own,
      "one outer": own,
      answer: own,
      trim: own,
      "x is text": [...own, "X text"],
      call: [...own, "X text"],
      "x is int": [...own, "int X text"],
      "outer fails": [...own, "int X text"],
      "copy all": own,
      "all fits": [...own, "int X", "X text"],
      crash: [...own, "int X", "5 text"],
      ended: [...own, "int X", "X text"],
      letters: own,
      "letter Y": own,
      "letter X": own,
      try: [...own, "int X"],
    };
    for (const p of SHOTS) {
      const name = FILM.names[p.shot] ?? "";
      for (const i of BOTH) {
        const blocks = seen(p, i).blocks.map((tiles) =>
          [...tiles]
            .sort((a, b) => a.row - b.row)
            .map(({ word }) => word)
            .join(" "),
        );
        expect(inOrder(blocks), `${i} ${name}`).toEqual(inOrder(expected[name] ?? []));
      }
    }
  });

  it("has a box for the definition, and then one for each use", () => {
    const from = (name: string) => shotOf(name);
    for (const p of SHOTS) {
      for (const i of BOTH) {
        const { boxes, tiles } = seen(p, i);
        const name = `${i} ${FILM.names[p.shot]}`;
        expect(boxes.length, name).toBe(p.shot < from("box") ? 0 : p.shot < from("copy") ? 1 : 3);
        const isAll = p.shot >= from("copy all") && p.shot <= from("ended");
        boxes.forEach((box, k) => {
          const words = tiles
            .filter(
              ({ place, tone }) => isInside(place, box) && (tone === "own" || tone === "outer"),
            )
            .map(({ word }) => word);
          // The value 5 covers the X of the first use.
          const outer = p.shot === from("crash") && k === 1 ? "5" : "X";
          expect(words, name).toEqual(isAll && k > 0 ? ["Y", "→", outer] : ["Y", "→"]);
        });
      }
    }
  });

  it("shows the groups of the compiler for each rule and each program", () => {
    for (const p of CHOICES) {
      const [rule, program] = [RULES[p.rule] ?? "own", programOf(p)];
      const { groups, errors, uses } = compile(rule, program);
      const wordOf = (one: string): string => one.replace(/( .*|\d)$/, "");
      const covered = rule === "all" && program.trim;
      const expected = groups.map((group) =>
        inOrder(group.map((one) => (covered && one === "X1" ? "5" : wordOf(one)))).join(" "),
      );
      const isError = errors.flat().filter((one) => /int|text/.test(one));
      for (const i of BOTH) {
        const { blocks, tiles, lines } = seen(p, i);
        const name = `${i} ${JSON.stringify(p)}`;
        const found = blocks.map((block) => inOrder(block.map(({ word }) => word)).join(" "));
        expect(inOrder(found), name).toEqual(inOrder(expected));
        // The two types that do not fit are bright. Or the text of `trim`, if it gets a number.
        const bright = tiles.filter(({ tone }) => tone === "clash").map(({ word }) => word);
        expect(inOrder(bright), name).toEqual(inOrder(covered ? ["text"] : isError.map(wordOf)));
        // Each arrow has a line to its input and to its result. The result is the X of the rule.
        const rows = rule === "share" ? [1] : [1, 2, 3];
        expect(
          lines.map(({ from, to, tone }) => [tone, from?.word, from?.row, to?.word, to?.row]),
          name,
        ).toEqual(
          expect.arrayContaining(
            rows.flatMap((row) => {
              const use = uses[row - 2];
              const result = use !== undefined && "unknown" in use.to ? use.to.unknown : "X";
              return [
                ["own", "Y", row, "→", row],
                [
                  "outer",
                  "→",
                  row,
                  result === "X1" && covered ? "5" : "X",
                  result === "X" ? 0 : Number(result.slice(1)) + 1,
                ],
              ];
            }),
          ),
        );
        expect(lines.length, name).toBe(2 * rows.length);
      }
    }
  });

  it("has a line from each call to the one x", () => {
    for (const i of BOTH) {
      const { lines } = seen({ ...NOTHING, shot: shotOf("one x") }, i);
      expect(lines.map(({ from, to, tone }) => [tone, from?.word, to?.word])).toEqual([
        ["outer", "1", "5"],
        ["outer", '"a"', "5"],
      ]);
      expect(seen({ ...NOTHING, shot: shotOf("own y") }, i).lines).toEqual([]);
    }
  });

  it("has the code of the step", () => {
    const codeOf = (picture: Picture) =>
      picture.labels
        .filter(({ key, strength }) => key.startsWith("code ") && strength > 0.5)
        .sort((a, b) => a.at[1] - b.at[1]);
    for (const p of [...SHOTS, ...CHOICES]) {
      const isLetters = FILM.names[p.shot]?.startsWith("letter") ?? false;
      const isBetween = (from: string, to: string) =>
        p.shot >= shotOf(from) && p.shot <= shotOf(to);
      const { values, trim } = programOf(p);
      const hasTrim = p.shot === TRY.shot ? trim : isBetween("trim", "ended");
      const expected = [
        isLetters ? "f = <X>(x: X) => {" : "f = (x) => {",
        isLetters ? "log = <Y>(y: Y): X => {" : "log = (y) => {",
        "print(y); return x }",
        ...(p.shot === 0
          ? []
          : [
              hasTrim ? `trim(log(${values[0]}))` : `log(${values[0]})`,
              `log(${values[1]})`,
              "}",
              "f(5)",
            ]),
      ];
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        const code = codeOf(picture);
        const marks = picture.lines.filter(({ key }) => key.startsWith("mark "));
        expect(marks.length, name).toBe(p.shot === TRY.shot ? 2 : 0);
        expect(code.map(wordsOf), name).toEqual(expected);
        // How far each row is inside.
        const { left, inside } = size.code;
        expect(
          code.map(({ at }) => Math.round((at[0] - left) / inside) + 0),
          name,
        ).toEqual([0, 1, 2, 1, 1, 0, 0].slice(0, code.length));
        // `x` and `y` have the colors of their tiles.
        for (const { text, tone } of code.flatMap(({ parts }) => parts)) {
          const expectedTone = ["x", "X", "5"].includes(text)
            ? "outer"
            : ["y", "Y", ...VALUES].includes(text)
              ? "own"
              : "text";
          expect(tone, `${name} ${text}`).toBe(expectedTone);
          expect(/\b[xyXY]\b/.test(text) ? text.length : 1, `${name} ${text}`).toBe(1);
        }
      }
    }
  });

  it("is bright only where the words are", () => {
    const quiet = (name: string): string => {
      const between = (from: string, to: string) =>
        shotOf(name) >= shotOf(from) && shotOf(name) <= shotOf(to);
      if (between("one for all", "runs")) return "X";
      if (["joined", "letter Y"].includes(name)) return "X log";
      if (["one outer", "letter X"].includes(name) || between("trim", "ended")) return "log uses";
      return "";
    };
    for (const p of [...SHOTS, ...CHOICES]) {
      const name = FILM.names[p.shot] ?? "";
      for (const i of BOTH) {
        for (const { word, row, tone, light, ink } of seen(p, i).tiles) {
          const part = tone === "outer" ? "X" : row === 1 ? "log" : "uses";
          const isBright =
            tone === "clash" || (tone !== "known" && !quiet(name).split(" ").includes(part));
          expect(light, `${i} ${name} ${word} ${row}`).toBe(isBright ? 1 : 0);
          expect(ink, `${i} ${name} ${word} ${row}`).toBe(isBright ? "dark" : "text");
        }
        const bright = seen(p, i).tiles.filter(({ tone }) => tone === "clash");
        if (p.shot !== TRY.shot) {
          expect(
            bright.map(({ word }) => word),
            name,
          ).toEqual(
            ["no type", "runs", "outer fails"].includes(name)
              ? ["int", "text"]
              : name === "crash"
                ? ["text"]
                : [],
          );
        }
      }
    }
  });

  it("has lines and tiles that do not lie on other parts", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const [i, { form, picture }] of formsOf(p).entries()) {
        const { tiles, lines, blocks } = seen(p, i === 0 ? 0 : 1);
        const name = `${form} ${JSON.stringify(p)}`;
        // The code and the pills are beside all tiles and blocks.
        const surfaces = picture.surfaces.filter(
          ({ tone }) => tone !== "button" && tone !== "text",
        );
        const texts = picture.labels.filter(({ key }) =>
          /^(code|trim \d|rule|note|answer)/.test(key),
        );
        expect(texts.length).toBeGreaterThan(0);
        for (const text of texts) {
          const [[x0, y0], [x1, y1]] = lettersOf(text);
          for (const { key, outline } of surfaces) {
            const { left, right, top, bottom } = boundsOf(outline);
            const isApart = x1 < left || x0 > right || y1 < top || y0 > bottom;
            expect(isApart, `${name} ${text.key} on ${key}`).toBe(true);
          }
          for (const { key, points } of lines) {
            const isOn = points.some(([x, y], k) => {
              const [toX, toY] = points[k + 1] ?? [x, y];
              return Array.from({ length: 21 }, (_, step) => step / 20).some((way) => {
                const [atX, atY] = [x + way * (toX - x), y + way * (toY - y)];
                return atX > x0 && atX < x1 && atY > y0 && atY < y1;
              });
            });
            expect(isOn, `${name} ${text.key} on ${key}`).toBe(false);
          }
        }
        tiles.forEach((a, k) => {
          for (const b of tiles.slice(k + 1)) {
            const [m, n] = [a.sides, b.sides];
            const isApart =
              m.right < n.left || m.left > n.right || m.bottom < n.top || m.top > n.bottom;
            expect(isApart, `${name} ${a.word} on ${b.word}`).toBe(true);
          }
        });
        // A line touches only the tiles at its ends. Two lines do not touch.
        lines.forEach(({ key, points, from, to }, k) => {
          for (const tile of tiles.filter((one) => one !== from && one !== to)) {
            const isOn = points.some((point) => isInside(point, tile.sides));
            expect(isOn, `${name} ${key} on ${tile.word}`).toBe(false);
          }
          for (const other of lines.slice(k + 1)) {
            const near = Math.min(
              ...points.flatMap(([x, y]) =>
                other.points.map(([toX, toY]) => Math.hypot(x - toX, y - toY)),
              ),
            );
            expect(near, `${name} ${key} ${other.key}`).toBeGreaterThan(1);
            expect(crossings(points, other.points), `${name} ${key} ${other.key}`).toBe(0);
          }
        });
        expect(blocks.every((block) => block.length > 1)).toBe(true);
        // A block goes around its tiles, and there is the same space on all sides.
        const outer = picture.surfaces
          .filter(({ tone, strength }) => tone === "block" && strength > 0.5)
          .map(({ outline }) => boundsOf(outline));
        const { pad } = i === 0 ? WIDE : TALL;
        blocks.forEach((block, k) => {
          const sides = block.map((tile) => tile.sides);
          const expected = {
            left: Math.min(...sides.map(({ left }) => left)) - pad,
            right: Math.max(...sides.map(({ right }) => right)) + pad,
            top: Math.min(...sides.map(({ top }) => top)) - pad,
            bottom: Math.max(...sides.map(({ bottom }) => bottom)) + pad,
          };
          expect(outer[k] !== undefined && same(outer[k], expected), name).toBe(true);
        });
      }
    }
  });

  it("has the notes and the answer at their shots", () => {
    const expected: Readonly<Record<string, keyof typeof NOTES>> = {
      code: "print",
      "one x": "captured",
      types: "letters",
      "no type": "union",
      runs: "runs",
      copy: "place",
      "one outer": "name",
      trim: "given",
      crash: "value",
      letters: "found",
      "letter Y": "both",
      "letter X": "cell",
    };
    for (const p of SHOTS) {
      const name = FILM.names[p.shot] ?? "";
      const id = expected[name];
      for (const { picture } of formsOf(p)) {
        expect(wordsAt(picture, "note"), name).toBe(id === undefined ? "" : NOTES[id].join(" "));
        expect(wordsAt(picture, "answer "), name).toBe(
          name === "answer"
            ? "Copy what belongs only to log. Share what belongs to f."
            : name === "ask"
              ? ANSWERS.join(" ")
              : "",
        );
      }
    }
  });

  it("has cream only for the answer", () => {
    expect(Object.entries(tones).filter(([, token]) => token === "sym-3")).toEqual([
      ["answer", "sym-3"],
    ]);
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const { picture } of formsOf(p)) {
        const cream = labelsOf(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.length > 0).toBe(p.shot === shotOf("answer"));
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
  });

  it("asks with three answers, and shows no copy yet", () => {
    for (const { picture } of formsOf({ ...NOTHING, shot: shotOf("ask") })) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["Only Y", { guess: 1 }],
        ["Only X", { guess: 2 }],
        ["X and Y", { guess: 3 }],
      ]);
    }
  });

  it("has a click for each rule, each value and trim", () => {
    for (const p of CHOICES) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        expect(
          picture.areas.map(({ label, set, pressed }) => [label, set, pressed]),
          name,
        ).toEqual([
          [
            `First use: the value ${VALUES[p.first]}. Change it to ${VALUES[1 - p.first]}`,
            { first: 1 - p.first },
            undefined,
          ],
          [
            `Second use: the value ${VALUES[p.second]}. Change it to ${VALUES[1 - p.second]}`,
            { second: 1 - p.second },
            undefined,
          ],
          ["One for all uses", { rule: 0 }, p.rule === 0],
          // It is there already, so a click would do nothing.
          ...(p.rule === 1 ? [] : [["Copy Y", { rule: 1 }, false]]),
          ["Copy X and Y", { rule: 2 }, p.rule === 2],
          ["trim", { trim: 1 - p.trim }, p.trim === 1],
        ]);
        expect(areasOnAreas(picture.areas), name).toEqual([]);
        // The area of a value is around the value in the code, and a line is below the value.
        const calls = picture.labels.filter(
          ({ key, strength }) => /^code (first|second)/.test(key) && strength > 0.5,
        );
        for (const k of [0, 1]) {
          const [area, call] = [picture.areas[k], calls[k]];
          const line = picture.lines.filter(({ key }) => key.startsWith("mark "))[k];
          if (area === undefined || call === undefined || line === undefined) {
            throw new Error(`${name}: there is no area, no call or no line.`);
          }
          const sides = boundsOf(area.corners);
          const before = call.parts[0]?.text ?? "";
          const value = call.parts[1]?.text ?? "";
          const edge = (words: string) =>
            edgesOf(
              // The start of the row, and not of its first letter.
              typeset(
                "part",
                [size.code.left + size.code.inside, call.at[1]],
                words,
                "text",
                "note",
                {
                  anchor: "start",
                  size: size.code.size,
                },
              ),
            )[1];
          expect(sides.left, name).toBeLessThan(edge(before));
          expect(sides.left, name).toBeGreaterThan(edge(before.slice(0, -1)) - 2.5);
          expect(sides.right - sides.left, name).toBeGreaterThan(6);
          expect(sides.right, name).toBeGreaterThan(edge(before + value));
          expect(sides.right, name).toBeLessThan(edge(`${before + value}))`) + 2);
          expect(isInside(call.at, { ...sides, left: -99 }), name).toBe(true);
          const [a, b] = [line.points[0], line.points.at(-1)] as [Place, Place];
          expect(a[0], name).toBeGreaterThan(edge(before) - 0.01);
          expect(b[0], name).toBeLessThan(edge(before + value) + 0.01);
          expect(b[0] - a[0], name).toBeGreaterThan(0.5 * (edge(before + value) - edge(before)));
          expect(a[1], name).toBeGreaterThan(call.at[1]);
          expect(isInside(a, sides), name).toBe(true);
        }
        const isOn = (key: string) =>
          picture.surfaces.find((one) => one.key === key)?.tone === "text";
        expect(
          [0, 1, 2].map((i) => isOn(`rule ${i}`)),
          name,
        ).toEqual([0, 1, 2].map((i) => i === p.rule));
        expect(isOn("trim 0"), name).toBe(p.trim === 1);
      }
    }
  });

  it("has a click only while it asks, and in the last step", () => {
    for (const p of SHOTS) {
      const isOpen = [shotOf("ask"), shotOf("try")].includes(p.shot);
      for (const shot of [p.shot, p.shot - 0.4]) {
        for (const { picture } of formsOf({ ...p, shot })) {
          expect(picture.areas.length > 0).toBe(isOpen && shot === p.shot);
        }
      }
    }
  });

  test.prop([fc.constantFrom(...SHOTS.slice(0, -1)), fc.constantFrom(...CHOICES)])(
    "changes with the choices of the person only in the last step",
    ({ shot }, choice) => {
      const { drawing, tall } = model({ ...choice, shot });
      expect({ drawing, tall }).toEqual({
        drawing: model({ ...NOTHING, shot }).drawing,
        tall: model({ ...NOTHING, shot }).tall,
      });
    },
  );

  it("stays in the frame, and no text lies on another one", () => {
    const way = Array.from({ length: (FILM.names.length - 1) * 8 }, (_, i) => ({
      ...NOTHING,
      shot: i / 8,
    }));
    for (const p of [...way, ...SHOTS, ...CHOICES]) {
      for (const { form, picture, right } of formsOf(p)) {
        const name = `${form} ${JSON.stringify(p)}`;
        expect(outsideOf(picture, right), name).toEqual([]);
        expect(textsOnTexts(picture), name).toEqual([]);
        expect(notesOnPills(picture, ["answer", "rule"]), name).toEqual([]);
        expect(doubleKeys(picture), name).toEqual([]);
      }
    }
  });
});

/** How many times two lines cross. */
function crossings(one: readonly Place[], other: readonly Place[]): number {
  const side = (a: Place, b: Place, c: Place): number =>
    Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const partsOf = (points: readonly Place[]) =>
    points.slice(1).map((to, i) => [points[i] ?? to, to] as const);
  return partsOf(one).reduce(
    (sum, [a, b]) =>
      sum +
      partsOf(other).filter(
        ([c, d]) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0,
      ).length,
    0,
  );
}

describe("the film", () => {
  const last = FILM.names.length - 1;
  const at = (shot: number) => ({ ...NOTHING, shot });
  const pictureAt =
    (form: 0 | 1) =>
    (shot: number): Picture => {
      const { drawing, tall } = model(at(shot));
      return form === 0 ? drawing : tall;
    };

  it("has no part that comes or goes at once", () => {
    for (const form of BOTH) {
      expect(jumpsOf(pictureAt(form), last, "lines too")).toEqual([]);
    }
  });

  it("has copies that start exactly at the original, and that go down", () => {
    for (const form of BOTH) {
      const tileAt = (shot: number, key: string): Place | undefined => {
        const one = pictureAt(form)(shot).surfaces.find((surface) => surface.key === key);
        return one === undefined ? undefined : middleOf(boundsOf(one.outline));
      };
      const pairs = [
        ["copy", "use 1 Y", "log Y"],
        ["copy", "use 2 arrow", "log arrow"],
        ["copy all", "use 1 X", "X"],
        ["copy all", "use 2 X", "X"],
      ] as const;
      for (const [shot, copy, original] of pairs) {
        const all = Array.from({ length: 101 }, (_, i) => shotOf(shot) - 1 + i / 100);
        const places = all.map((now) => tileAt(now, copy)).filter((one) => one !== undefined);
        const [first, end] = [places[0], places.at(-1)];
        const start = tileAt(shotOf(shot), original);
        if (first === undefined || end === undefined || start === undefined) {
          throw new Error(`${copy} does not come.`);
        }
        expect(Math.hypot(first[0] - start[0], first[1] - start[1]), copy).toBeLessThan(1.2);
        expect(end[1] - start[1], copy).toBeGreaterThan(12);
        places.slice(1).forEach(([x, y], i) => {
          const [oldX, oldY] = places[i] ?? [x, y];
          expect(x, copy).toBeCloseTo(oldX, 6);
          expect(y, copy).toBeGreaterThanOrEqual(oldY);
          expect(y - oldY, copy).toBeLessThan(4);
        });
      }
    }
  });

  it("shows no part before its place is free, and no word through a tile on top of it", () => {
    for (const form of BOTH) {
      const { own, outer, tile } = form === 0 ? WIDE : TALL;
      for (let shot = 0; shot <= last; shot += 1 / 50) {
        const picture = pictureAt(form)(shot);
        const [surfaces, labels, { lines }] = [surfacesOf(picture), labelsOf(picture), picture];
        const name = `${form} ${FILM.names[Math.floor(shot)]} ${shot}`;
        const at = (key: string) => {
          const one = surfaces.find((surface) => surface.key === key && surface.strength > 0);
          return one === undefined
            ? undefined
            : { ...boundsOf(one.outline), strength: one.strength };
        };
        // The one block at X becomes wider only when the other type is there.
        const block = at("block one X");
        const x = at("X");
        if (block !== undefined && x !== undefined) {
          const isNear = (key: string) => Math.abs((at(key)?.top ?? 99) - x.top) < tile.height;
          expect(block.left > outer - 0.8 * tile.letter || isNear("x is int"), name).toBe(true);
          expect(block.right < outer + 0.8 * tile.letter || isNear("trim needs text"), name).toBe(
            true,
          );
        }
        // The type of a value makes room before the copy of Y comes to this row.
        for (const use of [1, 2]) {
          const [copy, known] = [at(`use ${use} Y`), at(`known ${use}`)];
          if (copy !== undefined && known !== undefined && copy.bottom > known.top) {
            expect(known.right, name).toBeLessThan(own - tile.letter / 2);
          }
          const copies = [
            [`use ${use} Y`, "log Y"],
            [`use ${use} X`, "X"],
          ] as const;
          for (const [key, original] of copies) {
            const [one, first] = [at(key), at(original)];
            if (one !== undefined && first !== undefined && one.top > first.bottom) {
              expect(one.strength, `${name} ${key}`).toBeGreaterThan(0.95);
            }
          }
        }
        // Words that are at the same place do not show together. An arrow counts as a word.
        const words = [
          ...labels
            .filter(({ key }) => key.endsWith(" word"))
            .map((label) => ({ key: label.key, box: lettersOf(label), strength: label.strength })),
          ...lines
            .filter(({ points }) => points.length === 5)
            .map(({ key, points, strength }) => {
              const { left, right, top, bottom } = boundsOf(points);
              const box = [
                [left, top],
                [right, bottom],
              ] as const;
              return { key, box, strength };
            }),
        ];
        words.forEach((a, i) => {
          for (const b of words.slice(i + 1)) {
            const [[[l, t], [r, d]], [[l2, t2], [r2, d2]]] = [a.box, b.box];
            // A copy that has not started is the same word at the same place.
            const isSame = Math.hypot(l - l2, t - t2) < 1.2;
            if (!isSame && l < r2 && r > l2 && t < d2 && d > t2) {
              expect(
                Math.min(a.strength, b.strength),
                `${name}: ${a.key} and ${b.key}`,
              ).toBeLessThan(0.3);
            }
          }
        });
        // A line to X turns up, and it does not go back or below its start.
        for (const { key, points } of lines.filter((line) => line.points.length > 5)) {
          const ys = points.map(([, y]) => y);
          expect(ys, `${name} ${key}`).toEqual([...ys].sort((a, b) => b - a));
        }
      }
    }
  });

  it("moves the types and the value 5 without a jump, and only while a person sees where they go", () => {
    const keys = ["x is int", "trim needs text", "value 5", "known 1", "known 2"];
    for (const form of BOTH) {
      const moves = new Map<string, Set<string>>();
      let before = new Map<string, Place>();
      for (let shot = 0; shot <= last; shot += 1 / 100) {
        const now = new Map(
          surfacesOf(pictureAt(form)(shot))
            .filter(({ key, strength }) => keys.includes(key) && strength > 0.02)
            .map(({ key, outline }) => [key, middleOf(boundsOf(outline))] as const),
        );
        for (const [key, [x, y]] of now) {
          const [oldX, oldY] = before.get(key) ?? [x, y];
          const far = Math.hypot(x - oldX, y - oldY);
          expect(far, `${key} at ${shot}`).toBeLessThan(4);
          if (far > 0.05) {
            moves.set(key, (moves.get(key) ?? new Set()).add(FILM.names[Math.ceil(shot)] ?? ""));
          }
        }
        before = now;
      }
      expect(Object.fromEntries([...moves].map(([key, shots]) => [key, [...shots]]))).toEqual({
        "known 1": ["copy"],
        "known 2": ["copy"],
        "x is int": ["x is int", "copy all", "all fits"],
        "trim needs text": ["x is text", "copy all"],
        "value 5": ["crash"],
      });
    }
  });
});

describe("the words", () => {
  const lastStep = scene.steps.at(-1);
  const captionAt = (own: Partial<CopyParams>) =>
    scene.frame((lastStep?.end ?? 0) - 1, own as Record<string, number>).caption;

  it("fit into the picture", () => {
    const all = [0, 1, 2, 3].flatMap((guess) =>
      scene.steps.flatMap(({ id }) => captionsOf(scene, id, { guess })),
    );
    const own = CHOICES.map(({ rule, first, second, trim }) =>
      captionAt({ rule, first, second, trim }),
    );
    for (const words of new Set([...all, ...own])) {
      const [, right] = edgesOf(
        typeset("caption", CAPTION, words, "text", "title", { anchor: "start" }),
      );
      expect(right, words).toBeLessThan(88.8);
    }
  });

  it("answer the question", () => {
    const replies = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }].map((guess) =>
      captionsOf(scene, "copy", guess).find((words) => words.includes("share X")),
    );
    expect(replies).toEqual([
      "Only Y. All uses share X.",
      "Right, only Y. All uses share X.",
      "No, only Y. All uses share X.",
      "No, only Y. All uses share X.",
    ]);
  });

  it("tell only what the picture shows at that moment", () => {
    const rests = restsOf(scene);
    const at = (caption: string) => {
      const shot = rests.get(caption);
      expect(shot, caption).toBeDefined();
      const p = { ...NOTHING, shot: shot ?? 0 };
      return { ...seen(p, 0), code: wordsAt(model(p).drawing, "code ") };
    };
    const blocks = (caption: string) =>
      at(caption).blocks.map((block) => inOrder(block.map(({ word }) => word)).join(" "));
    // Two types that do not fit are bright if the words speak of an error, and only then.
    for (const words of rests.keys()) {
      const isError =
        /an error/.test(words) || ["runs well", "is right"].some((one) => words.includes(one));
      const bright = at(words).tiles.filter(({ tone }) => tone === "clash");
      const isLast = words === scene.frame(scene.duration - 1, {}).caption;
      expect(bright.length, words).toBe(isLast ? 0 : isError ? 2 : words.includes("crash") ? 1 : 0);
    }
    // The program in the code runs as the words say.
    const programIn = (caption: string): Program => {
      const { code } = at(caption);
      return { values: ["1", '"a"'], trim: code.includes("trim(") };
    };
    expect(run(programIn("But this program runs well."))).toBe(true);
    expect(run(programIn("But trim gets the 5, and it crashes."))).toBe(false);
    expect(programIn("But f gets a 5: an error.").trim).toBe(true);
    expect(at("Each call has its own y.").rows.slice(2, 4)).toEqual(["1", '"a"']);
    expect(at("But both calls have the same x.").lines.map(({ to }) => to?.word)).toEqual([
      "5",
      "5",
    ]);
    expect(at("log takes a Y, and gives an X.").rows[1]).toBe("Y →");
    expect(at("Y belongs to log, X belongs to f.").boxes.length).toBe(1);
    expect(blocks("1 is an int. So Y is int.")).toEqual(["Y int"]);
    expect(blocks("“a” is a text. So Y is text, too.")).toEqual(["Y int text"]);
    expect(blocks("One Y is int, and the other is text.")).toEqual(["Y int", "Y text"]);
    const { tiles, lines } = at("There is one x, so there is one X.");
    expect(tiles.filter(({ word }) => word === "X").length).toBe(1);
    expect(lines.filter(({ to }) => to?.word === "X").length).toBe(3);
    expect(blocks("trim takes only a text. So X is text.")).toContain("X text");
    expect(at("What if each use copies X, too?").rows.map((row) => row.includes("X"))).toEqual([
      true,
      false,
      true,
      true,
      false,
    ]);
    expect(blocks("Now it all fits: no error.")).toEqual(
      expect.arrayContaining(["X int", "X text"]),
    );
    expect(at("In TypeScript, you write the letters.").code).toContain("<X>(x: X)");
  });

  it("say what the compiler says, and how the program runs", () => {
    expect(captionAt({})).toBe("Change the rule, or the code.");
    for (const p of CHOICES) {
      const { rule, first, second, trim } = p;
      if (rule === 1 && first === 0 && second === 1 && trim === 0) {
        continue;
      }
      const isFine = compile(RULES[rule] ?? "own", programOf(p)).errors.length === 0;
      const isGood = run(programOf(p));
      const words = captionAt({ rule, first, second, trim });
      expect(words.startsWith("No error"), JSON.stringify(p)).toBe(isFine);
      expect(words.startsWith("An error"), JSON.stringify(p)).toBe(!isFine);
      expect(words.includes("runs well"), JSON.stringify(p)).toBe(isGood);
      expect(words.includes("crash"), JSON.stringify(p)).toBe(!isGood);
    }
  });
});
