import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, wordsOf as textIn } from "../../math/drawing";
import { captionsOf, restsOf } from "../../test/film";
import {
  type boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { ANSWERS, type FreeParams, model, type Tone } from "./math";
import { FILM, NOTES, shotOf } from "./math/film";
import {
  CALLS,
  ENDS,
  FILE,
  isLinear,
  type Line,
  ownProgram,
  type Program,
  runOf,
  type Slots,
  staysIn,
  UNUSED,
  usesOf,
} from "./math/program";
import { scene } from "./scene";
import { tones } from "./symbols";

/**
 * The other way to run a program: only from the words of its lines, with the set of the names that have a
 * box. The name before "=" gets a box. All other names in a line lose theirs.
 */
function readCode(lines: readonly string[]) {
  const names = [...new Set(lines.flatMap((line) => /^(\w+) = /.exec(line)?.[1] ?? []))];
  const boxes = new Set<string>();
  const uses = new Map(names.map((name) => [name, [] as number[]]));
  const made = new Map<string, number>();
  const values = new Map<string, string>();
  const empty: number[] = [];
  lines.forEach((line, i) => {
    const [, makes] = /^(\w+) = /.exec(line) ?? [];
    const rest = makes === undefined ? line : line.replace(/^\w+ = /, "");
    for (const [name] of rest.replaceAll(/"[^"]*"/g, "").matchAll(/\b\w+\b/g)) {
      const list = uses.get(name);
      if (list !== undefined) {
        list.push(i);
        if (!boxes.delete(name)) {
          empty.push(i);
        }
      }
    }
    if (makes !== undefined) {
      boxes.add(makes);
      made.set(makes, i);
      // A new box has its value in the code. A line that uses a name hands its value on.
      const [, value] = /^(?:box|open)\("?(\w+)"?\)$/.exec(rest) ?? [];
      const from = [...values.keys()].find((name) => new RegExp(`\\b${name}\\b`).test(rest));
      values.set(makes, value ?? values.get(from ?? "") ?? "");
    }
  });
  return { names, uses, made, values, empty, stay: [...boxes] };
}
const codeOf = ({ lines }: Program): readonly string[] =>
  lines.flatMap((line) => (line === null ? [] : [line.code]));

const BOTH = [true, false] as const;
const ALL_SLOTS: readonly Slots[] = BOTH.flatMap((one) =>
  BOTH.flatMap((two) =>
    BOTH.flatMap((three) => BOTH.map((four): Slots => [one, two, three, four])),
  ),
);
const PROGRAMS = [...Object.values(ENDS), UNUSED, CALLS, FILE, ...ALL_SLOTS.map(ownProgram)];

describe("the rules", () => {
  it("say the same as the words of the lines", () => {
    for (const program of PROGRAMS) {
      const read = readCode(codeOf(program));
      expect(staysIn(program)).toBe(read.stay.length);
      expect(Object.values(program.names)).toEqual(read.names);
      expect(Object.values(usesOf(program))).toEqual(
        read.names.map((name) => read.uses.get(name)?.length),
      );
      const { missed } = runOf(program);
      expect(missed.filter((one) => one === 1).length).toBe(read.empty.length);
      expect(isLinear(program)).toBe([...read.uses.values()].every(({ length }) => length === 1));
    }
  });

  it("find no box before the line that makes it", () => {
    const [first, second, use] = ENDS.once.lines;
    const { missed } = runOf({
      ...ENDS.once,
      lines: [use, first, second].map((line) => line ?? null),
    });
    expect(missed).toEqual([1, 0, 0]);
  });

  it("give the numbers of the research file", () => {
    const table = new Map<string, readonly [programs: number, stay: number, empty: number]>();
    for (const slots of ALL_SLOTS) {
      const program = ownProgram(slots);
      const key = Object.values(usesOf(program)).join(" and ");
      const { missed } = runOf(program);
      table.set(key, [
        (table.get(key)?.[0] ?? 0) + 1,
        staysIn(program),
        missed.filter((one) => one === 1).length,
      ]);
    }
    expect(Object.fromEntries(table)).toEqual({
      "1 and 1": [4, 0, 0],
      "0 and 0": [1, 2, 0],
      "0 and 1": [2, 1, 0],
      "1 and 0": [2, 1, 0],
      "0 and 2": [1, 1, 1],
      "2 and 0": [1, 1, 1],
      "1 and 2": [2, 0, 1],
      "2 and 1": [2, 0, 1],
      "2 and 2": [1, 0, 2],
    });
  });

  const uses = fc.array(fc.constantFrom("first" as const, "second" as const), { maxLength: 8 });
  test.prop([uses])(
    "free each box at its use without an error only for linear programs",
    (sides) => {
      const lines: readonly Line[] = [
        ...ENDS.once.lines.flatMap((line) => (line?.makes === undefined ? [] : [line])),
        ...sides.map((side): Line => ({ code: "", uses: side })),
      ];
      const program: Program = { ...ENDS.once, lines };
      const isGood = staysIn(program) === 0 && runOf(program).missed.every((one) => one === 0);
      expect(isGood).toBe(isLinear(program));
    },
  );

  it("have no good choice at line 3: each choice is wrong for one of the two ends", () => {
    const isGood = (program: Program, keeps: readonly number[]) => {
      const { missed, lives } = runOf(program, keeps);
      const never = program.lines.length;
      return (
        missed.every((one) => one === 0) && lives.first.to <= never && lives.second.to <= never
      );
    };
    const ends = [ENDS.once, ENDS.again];
    expect(ends.map((program) => isGood(program, []))).toEqual([true, false]);
    expect(ends.map((program) => isGood(program, [3]))).toEqual([false, true]);
    expect(codeOf(ENDS.once).slice(0, 3)).toEqual(codeOf(ENDS.again).slice(0, 3));
  });
});

type Picture = Drawing<Tone>;
const FORMS = ["drawing", "tall"] as const;
const TRY: FreeParams = { shot: shotOf("try"), guess: 0, line3: 1, line4: 1, line5: 0, line6: 0 };
const at = (shot: string, form: (typeof FORMS)[number] = "drawing"): Picture =>
  model({ ...TRY, shot: shotOf(shot) })[form];
const atTime = (t: number): FreeParams => scene.frame(t, {}).params as unknown as FreeParams;
const EVERY = 1 / 24;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { caption, params } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as FreeParams };
});

type Sides = ReturnType<typeof boxOf>;
type Place = readonly [number, number];
const sidesOf = (corners: readonly Place[]): Sides => {
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};
const middleOf = ({ left, right, top, bottom }: Sides): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];
const isFlat = (points: readonly Place[]): boolean => new Set(points.map(([, y]) => y)).size === 1;

/** The programs in a picture. Each one has a long line at its end, with the word "end" below it. */
function programsIn(picture: Picture) {
  const shown = labelsOf(picture).filter(({ strength }) => strength > 0.5);
  const flat = picture.lines.filter(({ points, strength }) => strength > 0.5 && isFlat(points));
  return (
    flat
      .filter(({ tone }) => tone === "muted")
      .map(({ points }) => sidesOf(points))
      // A shorter line strikes out a line of the code.
      .filter(({ left, right }) => right - left > 30)
      .filter(({ left, right, top: y }) =>
        shown.some((text) => {
          const [x, down] = middleOf(sidesOf(lettersOf(text)));
          return textIn(text) === "end" && x > left && x < right && down > y && down < y + 9;
        }),
      )
      .toSorted((one, other) => one.left - other.left)
      .map((end) => {
        const isInside = ([x, y]: Place) => x >= end.left - 0.1 && x <= end.right + 0.1 && y < 50;
        const words = shown
          .map((text) => ({
            text: textIn(text),
            parts: text.parts,
            sides: sidesOf(lettersOf(text)),
            at: middleOf(sidesOf(lettersOf(text))),
          }))
          .filter((one) => isInside(one.at));
        const lines = words
          .filter(({ text, at: [, y] }) => /[=(]/.test(text) && y < end.top)
          .filter(({ sides }) =>
            // A line that is off is struck out.
            flat.every(({ points }) => {
              const { left, right, top } = sidesOf(points);
              return !(
                left < sides.left &&
                right > sides.right &&
                top > sides.top &&
                top < sides.bottom
              );
            }),
          )
          .toSorted((one, other) => one.at[1] - other.at[1]);
        const bars = picture.surfaces
          .filter(({ tone, strength }) => (tone === "first" || tone === "second") && strength > 0.5)
          .map((surface) => ({ ...surface, sides: sidesOf(surface.outline) }))
          .filter(({ sides }) => isInside(middleOf(sides)));
        const links = flat
          .filter(({ tone }) => tone === "first" || tone === "second")
          .map(({ points, tone }) => ({ tone, sides: sidesOf(points) }))
          .filter(({ sides }) => isInside(middleOf(sides)));
        const dots = picture.dots
          .filter(({ at: place, strength }) => strength > 0.5 && isInside(place))
          .map(({ at: place, tone }) => ({ at: place, tone }));
        return { end: end.top, words, lines, bars, links, dots };
      })
  );
}
type Seen = ReturnType<typeof programsIn>[number];

/**
 * Compares the memory of a program that has run with its code. `keeps`: the place of a line that only
 * reads a box. The bar of a name must start at the line that makes the box and end at the line that takes
 * it. Without such a line, it must go on after the end.
 */
function expectRun(
  { end, words, lines, bars, links, dots }: Seen,
  keeps: number | null = null,
): void {
  const read = readCode(lines.map(({ text }) => text));
  const yOf = (i: number): number => lines[i]?.at[1] ?? Number.NaN;
  expect(bars.length).toBe(read.names.length);
  const gone = words.filter(({ text }) => text === "gone");
  const expected: string[] = [];
  for (const name of read.names) {
    const heads = words.filter(({ text }) => text === name);
    expect(heads.length).toBe(1);
    const bar = bars.find(({ sides }) => {
      const x = heads[0]?.at[0] ?? Number.NaN;
      return x > sides.left && x < sides.right;
    });
    if (bar === undefined) {
      throw new Error(`The name ${name} has no box.`);
    }
    const made = read.made.get(name) ?? Number.NaN;
    const uses = (read.uses.get(name) ?? []).toSorted((one, other) => one - other);
    const last = uses.find((i) => i !== keeps);
    const covers = lines.flatMap((_, i) =>
      yOf(i) > bar.sides.top && yOf(i) < bar.sides.bottom ? [i] : [],
    );
    // The name stands above its bar, and it has the color of the bar in each line of the code.
    expect((heads[0]?.sides.bottom ?? 0) <= bar.sides.top).toBe(true);
    const colors = [...lines, ...heads].flatMap(({ parts }) =>
      parts.filter(({ text }) => text === name).map(({ tone }) => tone),
    );
    expect(new Set(colors)).toEqual(new Set([bar.tone]));
    if (last === undefined) {
      expect([name, covers.at(-1), bar.sides.bottom > end, bar.light]).toEqual([
        name,
        lines.length - 1,
        true,
        1,
      ]);
    } else {
      expect([name, covers.at(-1), bar.sides.bottom < end, bar.light]).toEqual([
        name,
        last,
        true,
        0,
      ]);
    }
    expect(covers[0]).toBe(made);
    const inside = words.filter((one) => isIn(one.at, bar.sides)).map(({ text }) => text);
    expect(inside).toEqual([read.values.get(name)]);
    // Each line with this name has one link to the column of the name.
    for (const i of [made, ...uses]) {
      const found = links.filter(
        ({ tone, sides }) => tone === bar.tone && Math.abs(sides.top - yOf(i)) < 2.5,
      );
      expect([name, i, found.length]).toEqual([name, i, 1]);
      const { left, right } = found[0]?.sides ?? bar.sides;
      expect(
        Math.min(Math.abs(left - bar.sides.right), Math.abs(right - bar.sides.left)),
      ).toBeLessThan(0.1);
    }
    // A line that makes or finds a box ends in a dot at the bar. A line that finds no box has no dot.
    const isEmpty = (i: number) => last !== undefined && i > last;
    const ends = dots.filter(
      ({ at: [x], tone }) =>
        tone === bar.tone && x > bar.sides.left - 1.5 && x < bar.sides.right + 1.5,
    );
    expect(
      ends.map(({ at: [, y] }) => lines.findIndex((_, i) => Math.abs(y - yOf(i)) < 2.5)),
    ).toEqual([made, ...uses].filter((i) => !isEmpty(i)));
    for (const i of uses.filter(isEmpty)) {
      expected.push(`${name} ${i}`);
      const here = gone.filter(
        ({ at: [x, y] }) => x > bar.sides.left && x < bar.sides.right && Math.abs(y - yOf(i)) < 2.5,
      );
      expect([name, i, here.length]).toEqual([name, i, 1]);
    }
  }
  expect(gone.length).toBe(expected.length);
}
const isAllowed = ({ lines }: Seen): boolean =>
  [...readCode(lines.map(({ text }) => text)).uses.values()].every(({ length }) => length === 1);

describe("the programs in the film", () => {
  it("have the boxes in memory that their code says", () => {
    const DONE: Readonly<Record<string, number>> = {
      free: 2,
      rule: 2,
      "one use": 1,
      frees: 1,
      unused: 1,
      "second call": 1,
      "one call": 1,
      close: 1,
      lent: 1,
    };
    for (const [shot, programs] of Object.entries(DONE)) {
      for (const form of FORMS) {
        const seen = programsIn(at(shot, form));
        expect([shot, seen.length]).toEqual([shot, programs]);
        for (const program of seen) {
          expectRun(program);
        }
      }
    }
  });

  it("fail for one end if the box goes, and for the other end if it stays", () => {
    for (const form of FORMS) {
      const [free, keep] = [programsIn(at("free", form)), programsIn(at("keep", form))];
      const isGone = (one: Seen) => one.words.some(({ text }) => text === "gone");
      const isLost = (one: Seen) => one.bars.some(({ sides }) => sides.bottom > one.end);
      expect(free.map((one) => [isGone(one), isLost(one)])).toEqual([
        [false, false],
        [true, false],
      ]);
      expect(keep.map((one) => [isGone(one), isLost(one)])).toEqual([
        [false, true],
        [false, false],
      ]);
      for (const one of keep) {
        expectRun(one, 2);
      }
    }
  });

  it("show the same first three lines and hide the others until the question ends", () => {
    for (const form of FORMS) {
      const codeIn = (shot: string) =>
        programsIn(at(shot, form)).map(({ lines }) => lines.map(({ text }) => text));
      const start = codeOf(ENDS.once).slice(0, 3);
      const coversIn = (shot: string) =>
        at(shot, form).surfaces.filter(({ tone }) => tone === "cover").length;
      for (const shot of ["start", "line 1", "line 2", "line 3", "ask"]) {
        expect([shot, codeIn(shot)]).toEqual([shot, [start]]);
        expect(textOf(at(shot, form), "cover words")).toBe("later lines");
        expect(coversIn(shot)).toBe(1);
      }
      expect(codeIn("ends")).toEqual([codeOf(ENDS.once), codeOf(ENDS.again)]);
      expect(textOf(at("ends", form), "cover words")).toBeUndefined();
      expect(coversIn("ends")).toBe(0);
    }
    // Nobody misses a box before the line runs.
    for (const shot of ["ends", "choice", "function", "holds", "call"]) {
      const words = labelsOf(at(shot)).map(textIn);
      expect([shot, words.includes("gone")]).toEqual([shot, false]);
    }
    // Also on the way, a later line never lies on the cover.
    for (const { params: p } of PLAYED) {
      const keys = labelsOf(model(p).drawing).map(({ key }) => key);
      expect(keys.includes("cover words") && keys.includes("once code 3")).toBe(false);
    }
  });

  it("make and take one box after the other", () => {
    const brightAt = (shot: string) =>
      programsIn(at(shot)).flatMap(({ bars }) => bars.map(({ tone, light }) => `${tone} ${light}`));
    expect(["start", "line 1", "line 2", "line 3"].map(brightAt)).toEqual([
      [],
      ["first 1"],
      ["first 1", "second 1"],
      ["first 1", "second 1"],
    ]);
    // The function takes the box from `a`, and the write takes the file from `f1`: one box, one bright bar.
    expect(["function", "holds", "call"].map(brightAt)).toEqual([
      ["first 1"],
      ["first 0", "second 1"],
      ["first 0", "second 1"],
    ]);
    expect(["open", "write", "close"].map(brightAt)).toEqual([
      ["first 1"],
      ["first 0", "second 1"],
      ["first 0", "second 0"],
    ]);
  });

  it("let a call use the box of its function", () => {
    for (const form of FORMS) {
      const [one] = programsIn(at("call", form));
      const bar = one?.bars.find(({ tone }) => tone === "second");
      const calls = one?.lines.filter(({ text }) => text === "f()").map((line) => line.at[1]) ?? [];
      const isUsed = calls.map((y) => y < (bar?.sides.bottom ?? 0));
      expect(isUsed).toEqual([true, false]);
    }
  });

  it("get the words of the type system that fit the code", () => {
    for (const [shot, words] of [
      ["rule", ["allowed", "refused"]],
      ["unused", ["refused"]],
      ["one call", ["refused"]],
    ] as const) {
      for (const form of FORMS) {
        const seen = programsIn(at(shot, form));
        const said = seen.map((one) =>
          one.words.filter(({ text }) => /^(allowed|refused)$/.test(text)).map(({ text }) => text),
        );
        expect(said).toEqual(words.map((word) => [word]));
        expect(seen.map((one) => (isAllowed(one) ? "allowed" : "refused"))).toEqual([...words]);
      }
    }
    // The file has two uses, and its program is good.
    expect(programsIn(at("lent")).map(isAllowed)).toEqual([true]);
  });

  it("count the bars that go on after the end", () => {
    for (const [shot, boxes] of [
      ["frees", 0],
      ["unused", 1],
    ] as const) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const [one] = programsIn(picture);
        expect(one?.bars.filter(({ sides }) => sides.bottom > (one?.end ?? 0)).length).toBe(boxes);
        expect(textOf(picture, `count ${boxes}`)).toBe(`${boxes}`);
        expect(textOf(picture, `count ${boxes} words`)).toBe(
          boxes === 1 ? "box stays" : "boxes stay",
        );
      }
    }
  });
});

const setOf = (slots: Slots) => ({
  line3: Number(slots[0]),
  line4: Number(slots[1]),
  line5: Number(slots[2]),
  line6: Number(slots[3]),
});

describe("the program of the person", () => {
  it("runs as its lines say", () => {
    for (const slots of ALL_SLOTS) {
      const set = setOf(slots);
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...set })[form];
        const [one, ...others] = programsIn(picture);
        if (one === undefined) {
          throw new Error("There is no program.");
        }
        expect(others).toEqual([]);
        expect(one.lines.map(({ text }) => text)).toEqual([
          "a = box(5)",
          "b = box(2)",
          ...["print(a)", "print(b)", "print(a)", "print(b)"].filter((_, i) => slots[i]),
        ]);
        expectRun(one);
        const lost = one.bars.filter(({ sides }) => sides.bottom > one.end).length;
        expect(textOf(picture, "own count")).toBe(`${lost}`);
        expect(textOf(picture, "own verdict")).toBe(
          `Linear types ${isAllowed(one) ? "allow" : "refuse"} this program.`,
        );
      }
    }
  });

  it("has a caption that says what is wrong", () => {
    const captions = new Set(
      ALL_SLOTS.map((slots) => {
        const { caption } = scene.frame(scene.duration - 0.1, setOf(slots));
        const { uses } = readCode(codeOf(ownProgram(slots)));
        const wrong = [...uses].filter(([, list]) => list.length !== 1);
        if (wrong.length === 1) {
          const [name, list] = wrong[0] ?? ["", []];
          expect(caption).toBe(`${name} has ${list.length === 0 ? "no use" : "2 uses"}.`);
        }
        return `${wrong.length}: ${wrong.length === 1 ? "" : caption}`;
      }),
    );
    expect(captions).toEqual(
      new Set(["0: Each name has exactly one use.", "1: ", "2: Both names break the rule."]),
    );
  });

  it("changes with a click on a line", () => {
    for (const slots of ALL_SLOTS) {
      for (const form of FORMS) {
        const { areas, surfaces } = model({ ...TRY, ...setOf(slots) })[form];
        expect(areas.length).toBe(4);
        areas.forEach(({ label, corners, set, pressed, tabStop }, i) => {
          const code = ["print(a)", "print(b)", "print(a)", "print(b)"][i];
          expect(label).toBe(`${slots[i] ? "Remove" : "Add"} line ${i + 3}: ${code}`);
          expect(set).toEqual({ [`line${i + 3}`]: slots[i] ? 0 : 1 });
          expect([pressed, tabStop]).toEqual([undefined, true]);
          const middle = middleOf(sidesOf(corners));
          const isFilled = surfaces.some(
            ({ tone, outline }) => tone === "button" && isIn(middle, sidesOf(outline)),
          );
          expect(isFilled).toBe(slots[i]);
        });
      }
    }
  });

  it("begins with a question, and each answer has its number", () => {
    for (const form of FORMS) {
      const { areas } = at("ask", form);
      expect(areas.map(({ label, set }) => [label, set])).toEqual([
        ["yes", { guess: 1 }],
        ["no", { guess: 2 }],
        ["not known", { guess: 3 }],
      ]);
    }
  });

  it("is there only in the last step, and the answers only at the question", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const expected = shot === "ask" ? ANSWERS.length : shot === "try" ? 4 : 0;
        expect([shot, at(shot, form).areas.length]).toEqual([shot, expected]);
      }
    }
  });
});

describe("the picture", () => {
  it("has cream only for the number of the boxes that stay", () => {
    expect([tones.first, tones.second, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const { surfaces, lines, dots, labels } = at(shot, form);
        const cream = labels.filter(({ parts }) => parts.some(({ tone }) => tone === "answer"));
        expect(cream.every((text) => /^\d$/.test(textIn(text)))).toBe(true);
        expect([shot, cream.length]).toEqual([
          shot,
          ["frees", "unused", "try"].includes(shot) ? 1 : 0,
        ]);
        expect([...surfaces, ...lines, ...dots].some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
  });

  it("stands on a finished picture when a person goes to a step", () => {
    const shots = scene.steps.map(({ still }) => atTime(still).shot);
    expect(shots.every(Number.isInteger)).toBe(true);
  });

  it("has nothing that comes or goes at once, as it plays", () => {
    const LONG = 4;
    for (const form of FORMS) {
      const pictureAt = (place: number) => model(atTime(place * LONG))[form];
      expect(jumpsOf(pictureAt, (scene.duration - 0.01) / LONG, "lines too")).toEqual([]);
    }
  });

  it("never lets a box flash", () => {
    for (const form of FORMS) {
      expect(
        flashesIn(
          PLAYED.map(({ params: p }) => model(p)[form]),
          5,
        ),
      ).toEqual([]);
    }
  });

  const expectInOrder = (p: FreeParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["answer"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(p);
      }
    }
    for (const slots of ALL_SLOTS) {
      expectInOrder({ ...TRY, ...setOf(slots) });
    }
  });

  it("has each text in a box or outside of it, but not on its edge", () => {
    const pictures = [
      ...FILM.names.map((shot) => ({ ...TRY, shot: shotOf(shot) })),
      ...ALL_SLOTS.map((slots) => ({ ...TRY, ...setOf(slots) })),
    ];
    for (const p of pictures) {
      for (const form of FORMS) {
        const picture = model(p)[form];
        for (const text of labelsOf(picture)) {
          const [[left, top], [right, bottom]] = lettersOf(text);
          for (const { key, outline } of picture.surfaces) {
            const box = sidesOf(outline);
            const apart =
              left > box.right || right < box.left || top > box.bottom || bottom < box.top;
            const inside = isIn([left, top], box) && isIn([right, bottom], box);
            expect([p.shot, form, text.key, key, apart || inside]).toEqual([
              p.shot,
              form,
              text.key,
              key,
              true,
            ]);
          }
        }
      }
    }
  });

  it("says the same words in both forms", () => {
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ strength }) => strength > 0.99)
        .map(textIn)
        .join(" ");
    for (const shot of FILM.names) {
      expect(wordsIn(at(shot, "tall"))).toBe(wordsIn(at(shot)));
    }
  });
});

describe("the words", () => {
  const story: Readonly<Record<string, readonly (readonly [caption: string, shot: string])[]>> = {
    boxes: [
      ["This program makes two boxes.", "line 2"],
      ["print(a) reads the box of a.", "line 3"],
    ],
    ends: [
      ["May we free the box of a now?", "ask"],
      ["The later lines decide.", "choice"],
      ["Free it, and the right end fails.", "free"],
      ["Keep it: at the left, a box stays.", "keep"],
    ],
    rule: [
      ["Rule: use each name exactly once.", "rule"],
      ["Now the only use is the last use.", "one use"],
      ["So each use can free its box.", "frees"],
      ["Without a use, the box stays.", "unused"],
    ],
    function: [
      ["Here, a function takes the box.", "holds"],
      ["A call of f uses the box.", "call"],
      ["The second call finds no box.", "second call"],
      ["So f must be called exactly once.", "one call"],
    ],
    file: [
      ["A file has more than one use.", "open"],
      ["So a write gives it a new name.", "write"],
      ["After the close, no name is left.", "lent"],
    ],
    try: [["Each name has exactly one use.", "try"]],
  };

  it("tell the story, and each caption has its picture", () => {
    for (const { id } of scene.steps) {
      expect([id, captionsOf(scene, id)]).toEqual([id, story[id]?.map(([caption]) => caption)]);
    }
    const pairs = Object.values(story).flat();
    expect([...restsOf(scene)]).toEqual(pairs.map(([caption, shot]) => [caption, shotOf(shot)]));
  });

  it("answer the person", () => {
    const asks = PLAYED.filter(({ caption }) => caption === "May we free the box of a now?");
    const t = (asks.at(-1)?.t ?? 0) + 1;
    const after = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }];
    expect(ANSWERS).toEqual(["yes", "no", "not known"]);
    expect(after.map((set) => scene.frame(t, set).caption)).toEqual([
      "The later lines decide.",
      "Not quite: the later lines decide.",
      "Not quite: the later lines decide.",
      "Right: the later lines decide.",
    ]);
  });

  it("have each note at its caption", () => {
    const told = PLAYED.flatMap(({ caption, params: p }, i) => {
      const isAtRest = PLAYED[i + 1]?.params.shot === p.shot;
      const shown = Object.entries(FILM.at(p.shot).notes).flatMap(([id, k]) =>
        k === 1 ? [id] : [],
      );
      return isAtRest ? shown.map((id) => `${id}: ${caption}`) : [];
    });
    expect([...new Set(told)]).toEqual([
      "time: This program makes two boxes.",
      "time: print(a) reads the box of a.",
      "memory: May we free the box of a now?",
      "choice: The later lines decide.",
      "dark: Free it, and the right end fails.",
      "same: Keep it: at the left, a box stays.",
      "refused: Rule: use each name exactly once.",
      "counted: So each use can free its box.",
      "unused: Without a use, the box stays.",
      "moved: Here, a function takes the box.",
      "text: The second call finds no box.",
      "names: So a write gives it a new name.",
      "closed: After the close, no name is left.",
      "lent: After the close, no name is left.",
    ]);
  });

  it("have the numbers of the programs", () => {
    const { made, stay } = readCode(codeOf(ENDS.once));
    expect(NOTES.counted[0]).toContain(
      `${made.size} boxes come and ${made.size - stay.length} boxes go`,
    );
    expect(codeOf(CALLS).filter((line) => line.includes("print(a)")).length).toBe(1);
    expect(codeOf(CALLS).filter((line) => line === "f()").length).toBe(2);
    expect(Object.values(usesOf(FILE))).toEqual([1, 1]);
  });
});
