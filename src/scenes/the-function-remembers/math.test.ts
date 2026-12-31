import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { captionsOf, restsOf } from "../../test/film";
import {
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
import { ANSWERS, type FunctionParams, model, OWN, shotOf, type Tone } from "./math";
import { FILM, NOTES } from "./math/film";
import {
  type Body,
  doesRead,
  givesTo,
  HOLDS,
  INSIDE,
  isLinked,
  MAY_READ,
  mayRead,
  NUMBER,
  namesMemory,
  outcomeOf,
  POINTER,
  type Program,
  READS,
  run,
  statesOf,
  VALUES,
} from "./math/rules";
import { scene } from "./scene";
import { tones } from "./symbols";

/** The other way to run a program: only from the words of its lines. */
interface Box {
  value: number | null;
}
type Value = number | { readonly box: Box } | { readonly input: string; readonly body: string };
type Names = ReadonlyMap<string, Value>;
class Wrong extends Error {}
/** What an expression is. A read of an empty box goes wrong. */
function resultOf(code: string, names: Names): Value {
  const [, name = "", rest = ""] = /^(?:(\w) = )?(.+)$/.exec(code) ?? [];
  const [, input, body] = /^(\w) => (.+)$/.exec(rest) ?? [];
  if (input !== undefined && body !== undefined) {
    return { input, body };
  }
  const [, first = "", second = ""] = /^\{ (.+); (.+) \}$/.exec(rest) ?? [];
  if (first !== "") {
    return resultOf(second, new Map([...names, [first.slice(0, 1), resultOf(first, names)]]));
  }
  const [, asked = "", yes = "", no = ""] = /^(\w) > 0 \? (.+) : (.+)$/.exec(rest) ?? [];
  if (asked !== "") {
    return resultOf(numberOf(asked, names) > 0 ? yes : no, names);
  }
  const [, a = "", b = ""] = /^(.+) \+ (.+)$/.exec(rest) ?? [];
  if (a !== "") {
    return numberOf(a, names) + numberOf(b, names);
  }
  const [, made] = /^new\((\d+)\)$/.exec(rest) ?? [];
  if (made !== undefined) {
    return { box: { value: Number(made) } };
  }
  const [, called = "", argument = ""] = /^(\w)\((\d+)\)$/.exec(rest) ?? [];
  const f = names.get(called);
  if (typeof f === "object" && "body" in f) {
    return resultOf(f.body, new Map([...names, [f.input, Number(argument)]]));
  }
  if (/^\d+$/.test(rest)) {
    return Number(rest);
  }
  const found = names.get(rest.replace("*", ""));
  if (found === undefined) {
    throw new Error(`${name} ${rest} has no value.`);
  }
  if (!rest.startsWith("*")) {
    return found;
  }
  const inside = typeof found === "object" && "box" in found ? found.box.value : null;
  if (inside === null) {
    throw new Wrong();
  }
  return inside;
}
function numberOf(code: string, names: Names): number {
  const value = resultOf(code, names);
  expect(typeof value).toBe("number");
  return typeof value === "number" ? value : 0;
}

/** The type of a value, in words. The code of a function says what it can read. */
const typeOf = (value: Value, effects: boolean): readonly string[] =>
  typeof value === "number"
    ? ["number"]
    : "box" in value
      ? ["pointer to m"]
      : ["number → number", ...(effects && value.body.includes("*") ? ["reads m"] : [])];
/** The value has a pointer to the box: it is one, or its code has the name of one. */
const needsLine = (value: Value): boolean =>
  typeof value !== "number" && ("box" in value || /\bp\b/.test(value.body));

/** The program after some of its lines. `says`: the words behind each line. */
function runLines(codes: readonly string[], effects: boolean) {
  const names = new Map<string, Value>();
  const says: (string | null)[] = [];
  let [block, result]: [string | null, Value | null] = [null, null];
  let [isOpen, isOut, isRefused, hasBox] = [false, false, false, false];
  const freed: Box[] = [];
  for (const code of codes) {
    const [, opened] = /^(\w) = block m \{$/.exec(code) ?? [];
    let words: string | null = null;
    if (opened !== undefined) {
      [block, isOpen] = [opened, true];
    } else if (code === "}") {
      isRefused = result !== null && typeOf(result, effects).some((type) => /\bm\b/.test(type));
      if (isRefused) {
        words = "refused";
      } else {
        [isOpen, isOut] = [false, true];
        for (const box of freed) {
          box.value = null;
        }
        if (result !== null) {
          names.set(block ?? "", result);
        }
      }
    } else if (isOpen && !isRefused) {
      const value = resultOf(code, names);
      const [, name] = /^(\w) = /.exec(code) ?? [];
      if (name !== undefined) {
        names.set(name, value);
      }
      if (typeof value === "object" && "box" in value && code.includes("new")) {
        freed.push(value.box);
        hasBox = true;
      } else {
        result = value;
      }
    } else if (!isRefused) {
      try {
        words = `is ${numberOf(code, names)}`;
      } catch (error) {
        expect(error).toBeInstanceOf(Wrong);
        words = "goes wrong";
      }
    }
    says.push(words);
  }
  return { isOpen, isOut, isRefused, hasBox, result, says };
}

describe("the rules", () => {
  it("say the same as the words of the lines", () => {
    for (const program of [...VALUES, INSIDE]) {
      for (const effects of [false, true]) {
        const codes = program.lines.map(({ code }) => code);
        const states = statesOf(program, effects);
        for (const [count, state] of states.entries()) {
          const told = runLines(codes.slice(0, count), effects);
          expect([state.isOut, state.isRefused]).toEqual([told.isOut, told.isRefused]);
          expect(state.box).toBe(!told.hasBox ? "none" : told.isOut ? "empty" : "full");
          expect(state.result === null).toBe(told.result === null);
          if (state.result !== null && told.result !== null) {
            const type = typeOf(told.result, effects);
            expect(isLinked(state.result)).toBe(needsLine(told.result));
            expect(namesMemory(state.result, effects)).toBe(type.join().includes(" m"));
          }
        }
        const { isRefused, uses } = outcomeOf(program, effects);
        const said = runLines(codes, effects).says;
        expect(isRefused).toBe(said.includes("refused"));
        expect(uses.map((one) => (one === null ? "goes wrong" : `is ${one}`))).toEqual(
          said.filter((words) => words !== null && words !== "refused"),
        );
      }
    }
  });

  it("let a pointer read the box, and it goes wrong if the box is empty", () => {
    expect([7, null].map((box) => givesTo({ is: "pointer" }, 1, box))).toEqual([8, null]);
  });

  const LEAVES: readonly Body[] = [
    { is: "x" },
    { is: "number", value: 1 },
    { is: "read" },
    { is: "hold", rest: { is: "x" } },
  ];
  const larger = (bodies: readonly Body[]): readonly Body[] => [
    ...LEAVES,
    ...bodies.flatMap((a) =>
      bodies.flatMap((b): readonly Body[] => [
        { is: "sum", a, b },
        { is: "choice", yes: a, no: b },
      ]),
    ),
  ];
  const goesWrong = (body: Body, x: number): boolean => run(body, x, null) === null;
  const count = (bodies: readonly Body[]) => {
    const of = (is: (body: Body) => boolean) => bodies.filter(is).length;
    const isWrong = (body: Body) => [goesWrong(body, 0), goesWrong(body, 1)];
    const holds = (body: Body) => isLinked({ is: "function", body });
    return {
      all: bodies.length,
      refused: of(mayRead),
      wrongForOne: of((body) => isWrong(body).filter(Boolean).length === 1),
      refusedAndNeverWrong: of((body) => mayRead(body) && !isWrong(body).includes(true)),
      allowedAndWrong: of((body) => !mayRead(body) && isWrong(body).includes(true)),
      holds: of(holds),
      holdsOnly: of((body) => holds(body) && !mayRead(body)),
    };
  };

  it("give the numbers of the research file", () => {
    const small = larger(LEAVES);
    expect(count(small)).toEqual({
      all: 36,
      refused: 15,
      wrongForOne: 6,
      refusedAndNeverWrong: 0,
      allowedAndWrong: 0,
      holds: 26,
      holdsOnly: 11,
    });
    const { all, refused, refusedAndNeverWrong, allowedAndWrong } = count(larger(small));
    expect([all, refused, refusedAndNeverWrong, allowedAndWrong]).toEqual([2596, 1711, 135, 0]);
  });

  const { body: anyBody } = fc.letrec<{ body: Body }>((tie) => ({
    body: fc.oneof(
      { depthSize: "small" },
      fc.constantFrom(...LEAVES),
      fc.record({ is: fc.constant("sum" as const), a: tie("body"), b: tie("body") }),
      fc.record({ is: fc.constant("choice" as const), yes: tie("body"), no: tie("body") }),
      fc.record({ is: fc.constant("hold" as const), rest: tie("body") }),
    ),
  }));
  test.prop([anyBody, fc.integer({ min: -3, max: 3 }), fc.integer({ min: -9, max: 9 })])(
    "with effects, a function that leaves never reads the empty box",
    (body, x, box) => {
      // A call reads the box exactly if it goes wrong with an empty one.
      expect(doesRead(body, x)).toBe(goesWrong(body, x));
      if (!namesMemory({ is: "function", body }, true)) {
        // Such a function does not even see what is in the box.
        expect(givesTo({ is: "function", body }, x, null)).toBe(run(body, x, box));
      }
      expect(namesMemory({ is: "function", body }, false)).toBe(false);
    },
  );
});

type Picture = Drawing<Tone>;
type Place = readonly [number, number];
type Form = "drawing" | "tall";
const FORMS: readonly Form[] = ["drawing", "tall"];
const TRY: FunctionParams = { shot: shotOf("try"), guess: 0, ...OWN };
const at = (shot: string, form: Form = "drawing"): Picture =>
  model({ ...TRY, shot: shotOf(shot) })[form];
const atTime = (t: number): FunctionParams =>
  scene.frame(t, {}).params as unknown as FunctionParams;
const EVERY = 1 / 24;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { caption, params } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as FunctionParams };
});

const textIn = ({ parts }: { readonly parts: readonly { readonly text: string }[] }): string =>
  parts.map(({ text }) => text).join("");
const sidesOf = (corners: readonly Place[]) => {
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
};
type Sides = ReturnType<typeof sidesOf>;
const middleOf = ({ left, right, top, bottom }: Sides): Place => [
  (left + right) / 2,
  (top + bottom) / 2,
];
/** The picture has one dot, and it is at this place. */
function expectDot({ dots }: Picture, [x, y]: Place = [Number.NaN, Number.NaN]): void {
  expect(dots.length).toBe(1);
  expect(dots[0]?.at[0]).toBeCloseTo(x, 5);
  expect(dots[0]?.at[1]).toBeCloseTo(y, 5);
}
/** The labels that a person can see, each with its place. */
const wordsIn = (picture: Picture) =>
  labelsOf(picture)
    .filter(({ strength }) => strength > 0.5)
    .map((label) => ({ label, text: textIn(label), sides: sidesOf(lettersOf(label)) }));
/** The color of a part, and how far it is on the way to it. */
const lightOf = (tone: Picture["labels"][number]["parts"][number]["tone"]) =>
  typeof tone === "string"
    ? { tone, k: 1 }
    : { tone: tone.k === 0 ? tone.from : tone.to, k: tone.k };

/**
 * The block of a picture, only from what a person sees: the frame with its name, the box, the result and the
 * words below it, and the line from the result to the box.
 */
function blockIn(picture: Picture) {
  const words = wordsIn(picture);
  const frame = picture.lines.find(({ key, strength }) => strength > 0.5 && / frame$/.test(key));
  const around = frame === undefined ? null : sidesOf(frame.points);
  const surfaces = picture.surfaces
    .filter(({ tone, strength }) => /^(memory|empty|value)$/.test(tone) && strength > 0.5)
    .map(({ tone, outline }) => {
      const sides = sidesOf(outline);
      const inside = words.filter((one) => isIn(middleOf(one.sides), sides));
      expect(inside.length).toBe(1);
      return { tone, sides, text: inside[0]?.text ?? "" };
    });
  const [box, second] = surfaces.filter(({ tone }) => tone !== "value");
  const [card, third] = surfaces.filter(({ tone }) => tone === "value");
  expect([second, third]).toEqual([undefined, undefined]);
  const type =
    card === undefined
      ? []
      : words
          .filter(({ label, sides }) => {
            const [x] = middleOf(card.sides);
            return (
              Math.abs(middleOf(sides)[0] - x) < 0.5 &&
              label.at[1] > card.sides.bottom &&
              label.at[1] < card.sides.bottom + card.sides.bottom - card.sides.top
            );
          })
          .toSorted((one, other) => one.label.at[1] - other.label.at[1]);
  const link = picture.lines.find(({ points, strength }) => strength > 0.5 && points.length === 2);
  const [from, to] = link?.points ?? [];
  if (from !== undefined && to !== undefined && card !== undefined && box !== undefined) {
    // The line goes from the result to the edge of the box, and there it has a round end.
    expect(from[0]).toBeCloseTo(card.sides.left, 5);
    expect(to[0]).toBeCloseTo(box.sides.right, 5);
    expectDot(picture, to);
  } else {
    expect([link, picture.dots.length]).toEqual([undefined, 0]);
  }
  return {
    around,
    name: words.find(({ text, label }) => text === "m" && label.size > 6),
    box,
    card,
    type,
    hasLine: link !== undefined,
  };
}

/** The lines of code. `ran`: the line is bright. `says`: the words behind it. */
function codeIn(picture: Picture) {
  const words = wordsIn(picture);
  const left = Math.min(...words.map(({ sides }) => sides.left));
  return words
    .filter(({ label, sides }) => / line \d$/.test(label.key) && sides.left < left + 8)
    .toSorted((one, other) => one.sides.top - other.sides.top)
    .map(({ label, text, sides }) => ({
      text,
      isInside: label.at[0] > left + 1,
      ran: label.parts.every(({ tone }) => lightOf(tone).k === 1),
      quiet: label.parts.every(({ tone }) => lightOf(tone).tone === "muted"),
      parts: label.parts.map((part) => ({ text: part.text, tone: lightOf(part.tone).tone })),
      says:
        words.find(
          (one) =>
            one.sides.left > sides.right &&
            one.sides.left < sides.right + 8 &&
            Math.abs(one.label.at[1] - label.at[1]) < 0.1,
        )?.text ?? null,
    }));
}

/** Compares a picture with the program that its bright lines make. */
function expectProgram(picture: Picture, count: number, effects: boolean, named = true): void {
  const code = codeIn(picture);
  expect(code.filter(({ ran }) => ran).length).toBe(count);
  expect(code.slice(count).every(({ quiet, says }) => quiet && says === null)).toBe(true);
  const now = runLines(
    code.slice(0, count).map(({ text }) => text),
    effects,
  );
  expect(code.slice(0, count).map(({ says }) => says)).toEqual(now.says);
  // The lines between the two ends of the block are to the right.
  const end = code.findIndex(({ text }) => text === "}");
  expect(code.map(({ isInside }) => isInside)).toEqual(code.map((_, i) => i > 0 && i < end));

  const { around, name, box, card, type, hasLine } = blockIn(picture);
  if (count === 0) {
    expect([around, name, box, card]).toEqual([null, undefined, undefined, undefined]);
    return;
  }
  if (around === null || name === undefined) {
    throw new Error("The block has no frame, or no name.");
  }
  // The name and the frame lose the color of the memory at the end of the block.
  const k = now.isOut ? 1 : 0;
  const color = name.label.parts.map(({ tone }) => tone);
  expect(color).toEqual([{ from: "memory", to: "muted", k }]);
  const frame = picture.lines.find(({ key }) => key.endsWith(" frame"));
  expect(frame?.tone).toEqual({ from: "memory", to: "empty", k });
  expect(isIn(middleOf(name.sides), around)).toBe(true);
  expect([box?.tone, box?.text]).toEqual(
    !now.hasBox ? [undefined, undefined] : now.isOut ? ["empty", "empty"] : ["memory", "7"],
  );
  if (now.result === null) {
    expect(card).toBe(undefined);
    return;
  }
  if (card === undefined || box === undefined) {
    throw new Error("The block has a result, but the picture has no card.");
  }
  const result = now.result;
  const opened = code[0]?.text.slice(0, 1);
  expect(card.text).toBe(typeof result === "number" ? `${result}` : "box" in result ? opened : "f");
  expect(type.map(({ text }) => text)).toEqual(typeOf(result, effects && named));
  expect(hasLine).toBe(needsLine(result));
  // The result is in the frame, or out of it, and its type goes with it.
  for (const { left, right } of [card.sides, ...type.map(({ sides }) => sides)]) {
    if (now.isOut) {
      expect(left).toBeGreaterThan(around.right);
    } else {
      expect(right).toBeLessThan(around.right);
    }
  }
  expect(isIn(middleOf(box.sides), around)).toBe(true);
}

/** The shots with one program that has run for some lines. */
const RUNS: readonly (readonly [
  shot: string,
  program: Program,
  lines: number,
  effects: boolean,
])[] = [
  ["start", NUMBER, 0, true],
  ["made", NUMBER, 2, true],
  ["given", NUMBER, 3, true],
  ["typed", NUMBER, 3, true],
  ["left", NUMBER, 4, true],
  ["used", NUMBER, 5, true],
  ["pointer", POINTER, 2, true],
  ["leads", POINTER, 3, true],
  ["stays", POINTER, 4, true],
  ["plain", READS, 2, false],
  ["remembers", READS, 3, false],
  ["silent", READS, 3, false],
  ["ask", READS, 3, false],
  ["leaves", READS, 4, false],
  ["wrong", READS, 5, false],
  ["collector", READS, 5, false],
  ["effect", READS, 3, true],
  ["named", READS, 3, true],
  ["kept", READS, 4, true],
  ["inside", INSIDE, 3, true],
  ["called", INSIDE, 4, true],
  ["repaired", INSIDE, 6, true],
  ["may", MAY_READ, 3, true],
  ["may stays", MAY_READ, 4, true],
  ["holds", HOLDS, 3, true],
  ["held", HOLDS, 5, true],
  ["rust", HOLDS, 5, true],
];

describe("the programs in the film", () => {
  it("have the block, the result and the type that their bright lines make", () => {
    expect(RUNS.map(([shot]) => shot)).toEqual(FILM.names.slice(0, -1));
    for (const [shot, program, lines, effects] of RUNS) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        expect([shot, codeIn(picture).map(({ text }) => text)]).toEqual([
          shot,
          program.lines.map(({ code }) => code),
        ]);
        // The effect comes one shot after the type.
        expectProgram(picture, lines, effects, shot !== "effect");
      }
    }
  });

  it("say in a bright color that a block is refused or that a call goes wrong", () => {
    const toneOf = (shot: string, key: string) =>
      at(shot)
        .labels.find((label) => label.key === key)
        ?.parts.map(({ tone }) => tone);
    expect(toneOf("stays", "pointer says 3")).toEqual(["ink"]);
    expect(toneOf("wrong", "plain says 4")).toEqual(["ink"]);
    expect(toneOf("used", "number says 4")).toEqual(["muted"]);
    expect(toneOf("held", "holds says 4")).toEqual(["muted"]);
  });

  it("give the memory and its value one color, in the code and in the types", () => {
    for (const shot of FILM.names) {
      const picture = at(shot);
      const types = blockIn(picture).type.map(({ label }) => label);
      const code = codeIn(picture).filter(({ ran }) => ran);
      for (const { text, tone } of [...code, ...types].flatMap(({ parts }) => parts)) {
        const expected = /^[m7]$/.test(text) ? "memory" : text === "reads " ? "answer" : "ink";
        expect([shot, text, tone]).toEqual([shot, text, expected]);
      }
    }
  });
});

const SETTINGS = VALUES.flatMap((_, value) => [0, 1].map((effects) => ({ value, effects })));

describe("the block of the person", () => {
  it("has the result, its type and the uses", () => {
    const words = ["8", "q", "f reads", "f may read", "f holds"];
    for (const set of SETTINGS) {
      const program = VALUES[set.value] ?? NUMBER;
      const codes = program.lines.map(({ code }) => code);
      const { isRefused } = runLines(codes, set.effects === 1);
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...set })[form];
        expect(codeIn(picture).map(({ text }) => text)).toEqual(codes);
        expectProgram(
          picture,
          isRefused ? codes.indexOf("}") + 1 : codes.length,
          set.effects === 1,
        );
        // The choices that are filled are the choices of the person.
        const chosen = picture.surfaces
          .filter(({ tone }) => tone === "button")
          .map(
            ({ outline }) =>
              wordsIn(picture).find(({ sides }) => isIn(middleOf(sides), sidesOf(outline)))?.text,
          );
        expect(chosen).toEqual([words[set.value], set.effects === 1 ? "on" : "off"]);
        // Each of the other choices has an edge around it.
        const others = picture.lines
          .filter(({ key }) => key.endsWith(" edge"))
          .map(
            ({ points }) =>
              wordsIn(picture).find(({ sides }) => isIn(middleOf(sides), sidesOf(points)))?.text,
          );
        expect(others.length).toBe(5);
        expect(new Set([...chosen, ...others])).toEqual(new Set([...words, "off", "on"]));
        expect(wordsIn(picture).filter(({ text }) => text === "effects").length).toBe(1);
      }
    }
  });

  it("has a caption that says what happens", () => {
    const said = SETTINGS.map((set) => {
      const { caption } = scene.frame(scene.duration - 0.1, set);
      return `${set.value} ${set.effects}: ${caption}`;
    });
    expect(said).toEqual([
      "0 0: Allowed, and nothing goes wrong.",
      "0 1: Allowed, and nothing goes wrong.",
      "1 0: Refused: the type names m.",
      "1 1: Refused: the type names m.",
      "2 0: Allowed, but a call goes wrong.",
      "2 1: Refused: the type names m.",
      "3 0: Allowed, but a call goes wrong.",
      "3 1: Refused: the type names m.",
      "4 0: Allowed, and nothing goes wrong.",
      "4 1: Allowed, and nothing goes wrong.",
    ]);
  });

  it("shows two calls of the function that may read, and only one goes wrong", () => {
    const code = codeIn(model({ ...TRY, value: 3 }).drawing);
    expect(code.slice(-2).map(({ text, says }) => [text, says])).toEqual([
      ["f(1)", "is 1"],
      ["f(0)", "goes wrong"],
    ]);
  });

  it("changes with a click", () => {
    for (const set of SETTINGS) {
      for (const form of FORMS) {
        const { areas } = model({ ...TRY, ...set })[form];
        const isSet = (key: keyof typeof OWN, value: number) =>
          set[key] === value && value !== OWN[key];
        expect(areas.map(({ label, set: values, pressed }) => [label, values, pressed])).toEqual([
          ["Let 8 leave", { value: 0 }, isSet("value", 0)],
          ["Let q leave", { value: 1 }, isSet("value", 1)],
          ["Let f reads leave", { value: 2 }, isSet("value", 2)],
          ["Let f may read leave", { value: 3 }, isSet("value", 3)],
          ["Let f holds leave", { value: 4 }, isSet("value", 4)],
          ["Effects off", { effects: 0 }, isSet("effects", 0)],
          ["Effects on", { effects: 1 }, isSet("effects", 1)],
        ]);
        expect(areas.every(({ tabStop }) => tabStop)).toBe(true);
      }
    }
  });

  it("has each click area around its words", () => {
    for (const form of FORMS) {
      for (const [shot, expected] of [
        ["ask", ["8", "1", "it goes wrong"]],
        ["try", ["8", "q", "f reads", "f may read", "f holds", "off", "on"]],
      ] as const) {
        const picture = at(shot, form);
        const words = picture.areas.map(({ corners }) =>
          wordsIn(picture)
            .filter(({ sides }) => isIn(middleOf(sides), sidesOf(corners)))
            .map(({ text }) => text)
            .join(" "),
        );
        expect(words).toEqual(expected);
      }
    }
  });

  it("has its areas only in the last step, and the answers only at the question", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const { areas } = at(shot, form);
        const expected = shot === "ask" ? ANSWERS.length : shot === "try" ? 7 : 0;
        expect([shot, areas.length]).toEqual([shot, expected]);
        if (shot === "ask") {
          expect(areas.map(({ label, set }) => [label, set])).toEqual([
            ["8", { guess: 1 }],
            ["1", { guess: 2 }],
            ["it goes wrong", { guess: 3 }],
          ]);
        }
      }
    }
  });
});

describe("the way from one shot to the next one", () => {
  /** The pictures between a shot and the next one. */
  const between = (from: string, form: Form): readonly Picture[] =>
    Array.from(
      { length: 99 },
      (_, i) => model({ ...TRY, shot: shotOf(from) + (i + 1) / 100 })[form],
    );
  const surfaceOf = ({ surfaces }: Picture, key: string) => surfaces.find((one) => one.key === key);
  const sidesIn = (picture: Picture, key: string): Sides =>
    sidesOf(surfaceOf(picture, key)?.outline ?? [[Number.NaN, Number.NaN]]);
  const strengthIn = (picture: Picture, key: string): number =>
    [...picture.surfaces, ...picture.lines, ...picture.dots, ...picture.labels].find(
      (one) => one.key === key,
    )?.strength ?? 0;
  const first = (pictures: readonly Picture[], is: (picture: Picture) => boolean): number => {
    const found = pictures.findIndex(is);
    return found === -1 ? Number.POSITIVE_INFINITY : found;
  };

  it("lets a value go from the box to the reader, only if a line reads the box", () => {
    for (const form of FORMS) {
      for (const [from, program, word] of [
        ["made", "number", "7"],
        ["leaves", "plain", "empty"],
        ["inside", "inside", "7"],
      ] as const) {
        const pictures = between(from, form);
        const way = pictures.flatMap((picture) => {
          const [card, other] = picture.moving?.surfaces ?? [];
          expect(other).toBe(undefined);
          return card === undefined ? [] : [{ picture, card }];
        });
        expect(way.length).toBeGreaterThan(30);
        const lefts = way.map(({ card }) => sidesOf(card.outline).left);
        expect(lefts).toEqual(lefts.toSorted((a, b) => a - b));
        const [start, end] = [way[0], way.at(-1)];
        const box = sidesIn(at(from, form), `${program} ${word === "7" ? "" : "empty "}box`);
        const card = sidesIn(pictures.at(-1) ?? at(from, form), `${program} result`);
        const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1);
        near(sidesOf(start?.card.outline ?? []).left, box.right);
        // It goes into the reader.
        near(middleOf(sidesOf(end?.card.outline ?? []))[0], middleOf(card)[0]);
        for (const { picture, card: one } of way) {
          expect(one.tone).toBe(word === "7" ? "memory" : "empty");
          const [label, more] = picture.moving?.labels ?? [];
          expect([label && textIn(label), more]).toEqual([word, undefined]);
          // The word fits on its card.
          const corners = label === undefined ? [] : lettersOf(label);
          expect(corners.length).toBe(2);
          expect(corners.every((corner) => isIn(corner, sidesOf(one.outline)))).toBe(true);
        }
      }
      for (const from of FILM.names.slice(0, -1)) {
        if (!["made", "leaves", "inside"].includes(from)) {
          const cards = between(from, form).flatMap(({ moving }) => moving?.surfaces ?? []);
          expect([from, cards]).toEqual([from, []]);
        }
      }
    }
  });

  it("gives a result only after the value has come, and then its type", () => {
    for (const form of FORMS) {
      for (const [from, program, before] of [
        ["made", "number", null],
        ["pointer", "pointer", null],
        ["plain", "plain", null],
        ["inside", "inside", "function"],
      ] as const) {
        const pictures = between(from, form);
        const kind =
          program === "plain" ? "function" : program === "pointer" ? "pointer" : "number";
        const result = first(pictures, (p) => strengthIn(p, `${program} result ${kind}`) > 0.5);
        const type = first(pictures, (p) => strengthIn(p, `${program} type ${kind}`) > 0.5);
        const reads = first(pictures, (p) => (p.moving?.surfaces.length ?? 0) > 0);
        expect(type).toBeGreaterThan(result);
        expect(type).toBeLessThan(99);
        if (reads < 99) {
          const lefts = pictures.map(({ moving }) => moving?.surfaces[0]?.outline[0]?.[0]);
          const came = lefts.findLastIndex((x, i) => x !== undefined && x !== lefts[i - 1]);
          expect(result).toBeGreaterThan(came);
        }
        for (const { moving, labels } of pictures) {
          // The line of the code is bright before its result is there.
          if (labels.some(({ key }) => key === `${program} result ${kind}`)) {
            const line = before === null ? 2 : 3;
            const { parts = [] } =
              labels.find(({ key }) => key === `${program} line ${line}`) ?? {};
            expect(parts.map(({ tone }) => lightOf(tone).k)).toEqual(parts.map(() => 1));
            expect(parts.length).toBeGreaterThan(0);
          }
          const has = labels.some(
            ({ key, strength }) => key === `${program} result ${kind}` && strength > 0.5,
          );
          expect(has && (moving?.surfaces.length ?? 0) > 0).toBe(false);
        }
        if (before !== null) {
          // The words of the old result go before the new ones come.
          for (const picture of pictures) {
            const [old, now] = [before, kind].map((one) =>
              strengthIn(picture, `${program} result ${one}`),
            );
            expect(Math.min(old ?? 0, now ?? 0)).toBeLessThan(0.05);
          }
        }
      }
    }
  });

  it("lets the line to the box grow out of the result", () => {
    for (const form of FORMS) {
      for (const [from, program] of [
        ["pointer", "pointer"],
        ["plain", "plain"],
      ] as const) {
        const pictures = between(from, form);
        const box = sidesIn(at(from, form), `${program} box`);
        const { left } = sidesIn(pictures.at(-1) ?? at(from, form), `${program} result`);
        const ways = pictures.flatMap(({ lines, dots }) => {
          const link = lines.find(({ key }) => key === `${program} link`);
          const way = (left - (link?.points.at(-1)?.[0] ?? left)) / (left - box.right);
          // Its round end comes only when it is almost there.
          expect(dots.length === 0 || way > 0.8).toBe(true);
          return link === undefined ? [] : [way];
        });
        expect(ways).toEqual(ways.toSorted((a, b) => a - b));
        expect(ways[0]).toBeLessThan(0.1);
        expect(ways.at(-1)).toBeCloseTo(1, 5);
      }
    }
  });

  it("makes a line of the code bright when it starts, and says its result at the end", () => {
    for (const { program, from, line } of [
      { program: "number", from: "made", line: 2 },
      { program: "number", from: "left", line: 4 },
      { program: "pointer", from: "leads", line: 3 },
      { program: "plain", from: "leaves", line: 4 },
    ]) {
      for (const [i, picture] of between(from, "drawing").entries()) {
        const code = picture.labels.find(({ key }) => key === `${program} line ${line}`);
        const light = code?.parts.map(({ tone }) => lightOf(tone).k) ?? [];
        expect([from, i, i < 30 || Math.min(...light) === 1]).toEqual([from, i, true]);
        // No value is on its way when the result of the line stands there.
        const says = strengthIn(picture, `${program} says ${line}`);
        expect(says > 0 && (picture.moving?.surfaces.length ?? 0) > 0).toBe(false);
      }
    }
  });

  it("frees the box only when the result is out of the block", () => {
    for (const form of FORMS) {
      for (const [from, program] of [
        ["typed", "number"],
        ["ask", "plain"],
        ["called", "inside"],
        ["holds", "holds"],
      ] as const) {
        const pictures = between(from, form);
        const around = sidesOf(
          at(from, form).lines.find(({ key }) => key === `${program} frame`)?.points ?? [],
        );
        const freed = first(pictures, (p) => strengthIn(p, `${program} empty box`) > 0.02);
        expect([from, freed < 99]).toEqual([from, true]);
        for (const picture of pictures.slice(freed)) {
          expect(sidesIn(picture, `${program} result`).left).toBeGreaterThan(around.right);
        }
        // Until then, the frame, the name and the box are as bright as before.
        for (const picture of pictures.slice(0, freed)) {
          expect(strengthIn(picture, `${program} box`)).toBeCloseTo(1, 1);
        }
      }
    }
  });

  it("keeps the end of a line at the box, also while the result leaves", () => {
    for (const form of FORMS) {
      for (const [from, program] of [
        ["ask", "plain"],
        ["leaves", "plain"],
        ["holds", "holds"],
        ["leads", "pointer"],
        ["named", "effect"],
        ["may", "may"],
      ] as const) {
        const box = sidesIn(at(from, form), `${program} box`);
        const edge = Number.isNaN(box.right)
          ? sidesIn(at(from, form), `${program} empty box`).right
          : box.right;
        for (const picture of between(from, form)) {
          const [start, end] =
            picture.lines.find(({ key }) => key === `${program} link`)?.points ?? [];
          expect(end?.[0]).toBeCloseTo(edge, 5);
          expect(start?.[0]).toBeCloseTo(sidesIn(picture, `${program} result`).left, 5);
          expectDot(picture, end);
        }
      }
    }
  });

  it("lets a refused result start, but it never leaves the block", () => {
    for (const form of FORMS) {
      for (const [from, program] of [
        ["leads", "pointer"],
        ["named", "effect"],
        ["may", "may"],
      ] as const) {
        const pictures = between(from, form);
        const still = at(from, form);
        const around = sidesOf(
          still.lines.find(({ key }) => key === `${program} frame`)?.points ?? [],
        );
        const start = sidesIn(still, `${program} result`).left;
        const lefts = pictures.map((picture) => sidesIn(picture, `${program} result`).left);
        const far = Math.max(...lefts) - start;
        expect(far).toBeGreaterThan(1);
        expect(Math.min(...lefts)).toBeGreaterThanOrEqual(start);
        expect(lefts.at(-1)).toBeCloseTo(start, 1);
        for (const picture of pictures) {
          expect(strengthIn(picture, `${program} box`)).toBeCloseTo(1, 5);
          const inside = [
            sidesIn(picture, `${program} result`),
            ...picture.labels
              .filter(({ key }) => key.startsWith(program) && / (type|effect)/.test(key))
              .map((label) => sidesOf(lettersOf(label))),
          ];
          expect(inside.length).toBeGreaterThan(1);
          expect(inside.every(({ right }) => right < around.right - 0.5)).toBe(true);
        }
        // The word "refused" comes when the result goes back.
        const says = first(pictures, (p) => strengthIn(p, `${program} says 3`) > 0.5);
        expect(says).toBeGreaterThan(lefts.indexOf(Math.max(...lefts)));
      }
    }
  });

  it("says the effect at a type that is there already", () => {
    for (const form of FORMS) {
      const seen = between("effect", form).map((picture) => [
        strengthIn(picture, "effect type function"),
        strengthIn(picture, "effect effect"),
      ]);
      expect(seen.every(([type]) => type === 1)).toBe(true);
      const effects = seen.map(([, effect]) => effect ?? 0);
      expect(effects).toEqual(effects.toSorted((a, b) => a - b));
      expect([effects[0], effects.at(-1)].map((one) => Math.round(one ?? -1))).toEqual([0, 1]);
      // The words above it stay where they are.
      expect(textOf(at("named", form), "effect effect")).toBe("reads m");
      expect(textOf(at("effect", form), "effect effect")).toBe(undefined);
    }
  });

  it("has no click areas", () => {
    for (const shot of FILM.names.slice(0, -1)) {
      const areas = between(shot, "drawing").flatMap((picture) => picture.areas);
      expect([shot, areas.length]).toEqual([shot, 0]);
    }
  });
});

describe("the picture", () => {
  it("has room beside each word on a card, and light words only on a dark box", () => {
    for (const shot of FILM.names.slice(1)) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const { box, card } = blockIn(picture);
        for (const one of [box, card]) {
          if (one === undefined) {
            continue;
          }
          const [word] = wordsIn(picture).filter(({ sides }) => isIn(middleOf(sides), one.sides));
          const { left = 0, right = 0 } = word?.sides ?? {};
          const room = Math.min(left - one.sides.left, one.sides.right - right);
          expect([shot, one.text, room > 0.05 * (one.sides.right - one.sides.left)]).toEqual([
            shot,
            one.text,
            true,
          ]);
          expect([one.text, word?.label.parts.map(({ tone }) => tone)]).toEqual([
            one.text,
            [one.tone === "empty" ? "ink" : "dark"],
          ]);
        }
      }
    }
  });

  it("has cream only for the effect", () => {
    expect([tones.memory, tones.value, tones.answer]).toEqual(["sym-1", "sym-2", "sym-3"]);
    const NAMED = ["named", "kept", "inside", "may", "may stays"];
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const { surfaces, lines, dots, labels } = at(shot, form);
        const cream = labels
          .flatMap(({ parts }) => parts)
          .filter(({ tone }) => lightOf(tone).tone === "answer")
          .map(({ text }) => text);
        expect([shot, cream]).toEqual([shot, NAMED.includes(shot) ? ["reads "] : []]);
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
      // Here a box gets dark by its strength, and not by its light.
      const pictures = PLAYED.map(({ params: p }) => {
        const picture = model(p)[form];
        const surfaces = picture.surfaces.map((one) => ({ ...one, light: one.strength }));
        return { ...picture, surfaces };
      });
      expect(flashesIn(pictures, 5)).toEqual([]);
    }
  });

  const expectInOrder = (p: FunctionParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["answer", "value", "effects"])).toEqual([]);
    }
  };

  it("stays inside of its edges, and no text lies on another one", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0) {
        expectInOrder(p);
      }
    }
    for (const set of SETTINGS) {
      expectInOrder({ ...TRY, ...set });
    }
  });

  it("has each text in a box or in the frame, or outside of it, but not on its edge", () => {
    const pictures = [
      ...FILM.names.map((shot) => ({ ...TRY, shot: shotOf(shot) })),
      ...SETTINGS.map((set) => ({ ...TRY, ...set })),
    ];
    for (const p of pictures) {
      for (const form of FORMS) {
        const picture = model(p)[form];
        const edges = [
          ...picture.surfaces.map(({ key, outline }) => ({ key, sides: sidesOf(outline) })),
          ...picture.lines.map(({ key, points }) => ({ key, sides: sidesOf(points) })),
        ];
        for (const text of labelsOf(picture)) {
          const [[left, top], [right, bottom]] = lettersOf(text);
          for (const { key, sides: box } of edges) {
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
    const allIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ strength }) => strength > 0.99)
        .map(textIn)
        .join(" ");
    for (const shot of FILM.names) {
      expect(allIn(at(shot, "tall"))).toBe(allIn(at(shot)));
    }
  });
});

describe("the words", () => {
  const story: Readonly<Record<string, readonly (readonly [caption: string, shot: string])[]>> = {
    block: [
      ["Block m makes a box with a 7.", "made"],
      ["Its result is 8.", "typed"],
      ["8 leaves, and m frees its box.", "used"],
    ],
    pointer: [
      ["A pointer still needs the box.", "leads"],
      ["Its type names m, so it must stay.", "stays"],
    ],
    function: [
      ["f adds the 7 in the box to x.", "remembers"],
      ["But the type of f does not name m.", "silent"],
      ["After the block, what is f(1)?", "ask"],
      ["It goes wrong: the box is empty.", "wrong"],
      ["Nobody saw it before the call.", "collector"],
    ],
    effect: [
      ["This effect says what f may read.", "named"],
      ["The type names m, so f must stay.", "kept"],
      ["So call f in the block.", "called"],
      ["Then 8 may leave.", "repaired"],
    ],
    edge: [
      ["f(1) would not read the box.", "may"],
      ["But f may read it, so f must stay.", "may stays"],
      ["f holds p but never reads the box.", "holds"],
      ["So f may leave.", "rust"],
    ],
    try: [["Allowed, but a call goes wrong.", "try"]],
  };

  it("tell the story, and each caption has its picture", () => {
    for (const { id } of scene.steps) {
      expect([id, captionsOf(scene, id)]).toEqual([id, story[id]?.map(([caption]) => caption)]);
    }
    const pairs = Object.values(story).flat();
    expect([...restsOf(scene)]).toEqual(pairs.map(([caption, shot]) => [caption, shotOf(shot)]));
  });

  it("answer the person", () => {
    // The answer stands there as soon as the picture goes on.
    const t = PLAYED.find(({ params: p }) => p.shot > shotOf("ask"))?.t ?? 0;
    expect(scene.frame(t - 2 * EVERY, {}).caption).toBe("After the block, what is f(1)?");
    const after = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }];
    expect(ANSWERS).toEqual(["8", "1", "it goes wrong"]);
    expect(after.map((set) => scene.frame(t, set).caption)).toEqual([
      "It goes wrong: the box is empty.",
      "No, the box is empty.",
      "No, the box is empty.",
      "Right: the box is empty.",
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
      "block: Block m makes a box with a 7.",
      "star: Its result is 8.",
      "type: Its result is 8.",
      "copy: 8 leaves, and m frees its box.",
      "pointer: A pointer still needs the box.",
      "check: Its type names m, so it must stay.",
      "arrow: f adds the 7 in the box to x.",
      "silent: But the type of f does not name m.",
      "wrong: It goes wrong: the box is empty.",
      "collector: Nobody saw it before the call.",
      "effect: This effect says what f may read.",
      "check: The type names m, so f must stay.",
      "inside: So call f in the block.",
      "inside: Then 8 may leave.",
      "choice: f(1) would not read the box.",
      "may: But f may read it, so f must stay.",
      "copies: f holds p but never reads the box.",
      "holds: So f may leave.",
      "rust: So f may leave.",
    ]);
    expect(new Set(told.map((one) => one.split(":")[0]))).toEqual(new Set(Object.keys(NOTES)));
  });
});
