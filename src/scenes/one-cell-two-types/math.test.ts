import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { CAPTION, type Drawing, edgesOf, typeset, wordsOf } from "../../math/drawing";
import { areasOnAreas, boundsOf } from "../../test/area";
import { captionsOf, restsOf } from "../../test/film";
import {
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  textsOnTexts,
} from "../../test/picture";
import { type CellParams, model, type Tone } from "./math";
import { ANSWERS } from "./math/draw";
import { type Column, FILM, NOTE_IDS, shotOf, tried } from "./math/film";
import { type Form, TALL, WIDE } from "./math/form";
import {
  FIRST_PROGRAM,
  judge,
  listsOf,
  needsOf,
  type Program,
  RULES,
  type Rule,
  VALUES,
} from "./math/program";
import { scene } from "./scene";
import { tones } from "./symbols";

/** A second way: the code itself runs in JavaScript, and we look at the lists that its lines work with. */
interface Run {
  /** The list of line 1, or `null` if line 1 makes no list. */
  readonly first: readonly unknown[] | null;
  /** What is in the list of line 2 and of line 3, when this line has run. */
  readonly second: readonly unknown[];
  readonly third: readonly unknown[];
  readonly isSameList: boolean;
  readonly crashes: boolean;
}
function runOf([one, two, three]: readonly string[]): Run {
  const [secondList, push] = two?.split(".") ?? [];
  const [thirdList, map] = three?.split(".") ?? [];
  return new Function(`
    const trim = (t) => t.trim();
    const half = (n) => n / 2;
    const ${one};
    const first = typeof list === "function" ? null : [...list];
    const a = ${secondList};
    a.${push};
    const second = [...a];
    const b = ${thirdList};
    let crashes = false;
    try { b.${map}; } catch (error) { crashes = error instanceof TypeError; }
    return { first, second, third: [...b], isSameList: a === b, crashes };
  `)() as Run;
}
function codeOf({ isFunction, value, puts }: Program): readonly string[] {
  const second = puts ? `push(${value})` : "map(half)";
  return isFunction
    ? ["list = () => []", `list().${second}`, "list().map(trim)"]
    : ["list = []", `list.${second}`, "list.map(trim)"];
}

/** A second way for the rule: look for a type for each letter, so that each use has the type that it needs. */
const TYPES = ["int", "text"] as const;
function canFit(rule: Rule, needs: readonly string[]): boolean {
  const choices =
    rule === "one"
      ? TYPES.map((x) => needs.map(() => x))
      : TYPES.flatMap((a) => TYPES.map((b) => [a, b]));
  return choices.some((types) => types.every((type, i) => type === needs[i]));
}

interface Choice {
  readonly p: CellParams;
  readonly rule: Rule;
  readonly program: Program;
}
const NOTHING: CellParams = { shot: 0, guess: 0, function: 0, value: 0, rule: 1 };
const BITS = [0, 1] as const;
const CHOICES: readonly Choice[] = BITS.flatMap((rule) =>
  BITS.flatMap((isFunction) =>
    BITS.map(
      (value): Choice => ({
        p: { ...NOTHING, shot: shotOf("try"), function: isFunction, value, rule },
        rule: rule === 0 ? "each" : "one",
        program: { isFunction: isFunction === 1, value: value === 0 ? "5" : '"a"', puts: true },
      }),
    ),
  ),
);
/** Line 2 only reads the list. */
const READING: readonly Program[] = [false, true].map((isFunction) => ({
  ...FIRST_PROGRAM,
  isFunction,
  puts: false,
}));

describe("the program", () => {
  it("does what the code does in JavaScript", () => {
    for (const program of [...CHOICES.map((choice) => choice.program), ...READING]) {
      const [first, second, third] = listsOf(program);
      const name = JSON.stringify(program);
      const run = runOf(codeOf(program));
      const written = (values: readonly unknown[] | null) =>
        values?.map((value) => JSON.stringify(value)) ?? null;
      expect([first, second, third], name).toEqual([
        written(run.first),
        written(run.second),
        written(run.third),
      ]);
      expect(run.isSameList, name).toBe(!program.isFunction);
      expect(judge("one", program).crashes, name).toBe(run.crashes);
      expect(judge("each", program).crashes, name).toBe(run.crashes);
    }
  });

  it("fits exactly if there is a type for each letter", () => {
    for (const { rule, program } of CHOICES) {
      const needs = needsOf(program);
      expect(needs, program.value).toEqual([program.value === "5" ? "int" : "text", "text"]);
      expect(judge(rule, program).fits).toBe(canFit(rule, needs));
    }
  });

  it("is safe if no line puts in a value, but one type for all does not fit", () => {
    for (const program of READING) {
      expect(needsOf(program)).toEqual(["int", "text"]);
      expect(runOf(codeOf(program)).crashes).toBe(false);
      expect(judge("one", program)).toEqual({ fits: false, crashes: false });
      expect(judge("each", program)).toEqual({ fits: true, crashes: false });
    }
  });

  it("has the counts of the research file", () => {
    const counts = [false, true].flatMap((isFunction) =>
      RULES.map((rule) => {
        const all = CHOICES.filter(
          (one) => one.rule === rule && one.program.isFunction === isFunction,
        ).map(({ program }) => judge(rule, program));
        const fits = all.filter((one) => one.fits);
        const errors = all.filter((one) => !one.fits);
        return [
          fits.length,
          fits.filter(({ crashes }) => crashes).length,
          errors.length,
          errors.filter(({ crashes }) => !crashes).length,
        ];
      }),
    );
    // One list: with a copy for each use, and with one type. Then a new list for each use.
    expect(counts).toEqual([
      [2, 1, 0, 0],
      [1, 0, 1, 0],
      [2, 0, 0, 0],
      [1, 0, 1, 1],
    ]);
  });
});

type Picture = Drawing<Tone>;
const SHOTS: readonly CellParams[] = FILM.names.map((_, shot) => ({ ...NOTHING, shot }));
const FORMS = [
  { form: "wide", size: WIDE, right: 88.9 },
  { form: "phone", size: TALL, right: 40 },
] as const;
const picturesOf = (p: CellParams) => {
  const { drawing, tall } = model(p);
  return FORMS.map((form) => ({ ...form, picture: form.form === "wide" ? drawing : tall }));
};
/** The pictures at rest. Many tests look at them, so each one is drawn one time. */
const known = new Map(
  [...SHOTS, ...CHOICES.map(({ p }) => p)].map((p) => [p, picturesOf(p)] as const),
);
const formsOf = (p: CellParams) => known.get(p) ?? picturesOf(p);
const ALL = [...known.keys()];
const nameOf = ({ shot }: CellParams): string => FILM.names[shot] ?? "";
const isBetween = ({ shot }: CellParams, from: string, to: string): boolean =>
  shot >= shotOf(from) && shot <= shotOf(to);

const SEEN = 0.95;
const TONES = { types: "set", lists: "kept" } as const;

/**
 * The tiles of a column, from the top. Each one is the rows that it covers: "123" is one tile for all three
 * lines, and "1 2 3" are three tiles. A smaller tile in another one is not one of them.
 */
function tilesOf({ surfaces }: Picture, form: Form, name: Column): string {
  const [middle, width] = form.column[name];
  return surfaces
    .filter(({ tone, strength }) => tone === TONES[name] && strength > SEEN)
    .map(({ outline }) => boundsOf(outline))
    .filter(
      ({ left, right }) =>
        Math.abs(left - middle + width / 2) < 1e-6 && Math.abs(right - middle - width / 2) < 1e-6,
    )
    .map(({ top, bottom }) => {
      const covered = form.rows.flatMap((y, i) => (top < y && y < bottom ? [i] : []));
      // It is exactly as high as its rows.
      const [first, last] = [form.rows[covered[0] ?? 0], form.rows[covered.at(-1) ?? 0]];
      expect(top).toBeCloseTo((first ?? 0) - form.height / 2, 6);
      expect(bottom).toBeCloseTo((last ?? 0) + form.height / 2, 6);
      return covered.map((i) => i + 1).join("");
    })
    .sort()
    .join(" ");
}

/**
 * The words of a column, one for each line of the code. "*" is at a word on a white tile, and "~" at a word on
 * a quiet one.
 */
function wordsIn(picture: Picture, form: Form, name: Column): string {
  const [middle] = form.column[name];
  return form.rows
    .map((y) => {
      const inside = picture.labels.filter((label) => {
        const [[x0, y0], [x1, y1]] = lettersOf(label);
        return (
          label.strength > SEEN &&
          Math.abs((x0 + x1) / 2 - middle) < 1 &&
          Math.abs((y0 + y1) / 2 - y) < form.height / 4
        );
      });
      return inside
        .map((label) => {
          const ground = picture.surfaces.findLast(({ outline, strength }) => {
            const { left, right, top, bottom } = boundsOf(outline);
            return strength > SEEN && left < middle && middle < right && top < y && y < bottom;
          });
          const isWhite = ground?.tone === "clash";
          // The empty places are tiles, too.
          expect(ground, `${name}: ${wordsOf(label)}`).toBeDefined();
          const isQuiet = !isWhite && (ground?.light ?? 0) < 0.5;
          expect(label.parts.map(({ tone }) => tone)).toEqual([isQuiet ? "text" : "dark"]);
          return `${wordsOf(label)}${isWhite ? "*" : isQuiet ? "~" : ""}`;
        })
        .join(" ");
    })
    .join(" / ");
}
const wordsAt = (picture: Picture, key: string): string =>
  labelsOf(picture)
    .filter((label) => label.key.startsWith(key) && label.strength > SEEN)
    .map(wordsOf)
    .join(" ");

interface Seen {
  readonly types: string;
  readonly typeWords: string;
  readonly lists: string;
  readonly listWords: string;
}
const seenIn = (picture: Picture, form: Form): Seen => ({
  types: tilesOf(picture, form, "types"),
  typeWords: wordsIn(picture, form, "types"),
  lists: tilesOf(picture, form, "lists"),
  listWords: wordsIn(picture, form, "lists"),
});

const TWO_TYPES = { types: "1 2 3", typeWords: "X / int / text" };
const QUIET_TYPES = { types: "1 2 3", typeWords: "X~ / int~ / text~" };
const ONE_LIST = { lists: "123", listWords: "[ ] / [5] / [5]" };
const BEFORE_THE_RUN = { lists: "1", listWords: "[ ]~ /  / " };
const ERROR = {
  types: "123",
  typeWords: "X / int* / text*",
  lists: "123",
  listWords: "[ ]~ / [5]~ / [5]~",
};
const CRASH = { types: "1 2 3", typeWords: "X / int / text*", ...ONE_LIST };
/** What a person sees in each shot. */
const FILMED: Readonly<Record<string, Seen>> = {
  list: { types: "", typeWords: " /  / ", lists: "1", listWords: "[ ] /  / " },
  x: { types: "1", typeWords: "X /  / ", lists: "1", listWords: "[ ] /  / " },
  "line 2": { types: "1", typeWords: "X / int~ / ", lists: "1", listWords: "[ ] /  / " },
  "line 3": { types: "1", typeWords: "X / int~ / text~", lists: "1", listWords: "[ ] /  / " },
  copy: { types: "1 2 3", typeWords: "X / X / X", ...BEFORE_THE_RUN },
  joined: { ...TWO_TYPES, ...BEFORE_THE_RUN },
  fits: { ...TWO_TYPES, ...BEFORE_THE_RUN },
  reach: { ...TWO_TYPES, lists: "12", listWords: "[ ] / [ ] / " },
  enter: { ...TWO_TYPES, lists: "12", listWords: "[ ] / [5] / " },
  ask: { ...TWO_TYPES, lists: "12", listWords: "[ ] / [5] / ?~" },
  find: { ...TWO_TYPES, ...ONE_LIST },
  leave: { ...TWO_TYPES, ...ONE_LIST },
  crash: CRASH,
  "two types": CRASH,
  answer: CRASH,
  ended: { ...TWO_TYPES, ...ONE_LIST },
  function: { ...QUIET_TYPES, lists: "", listWords: "no list~ /  / " },
  "own lists": { ...QUIET_TYPES, lists: "2 3", listWords: "no list~ / [ ] / [ ]" },
  "own enter": { ...QUIET_TYPES, lists: "2 3", listWords: "no list~ / [5] / [ ]" },
  "own find": { ...QUIET_TYPES, lists: "2 3", listWords: "no list~ / [5] / [ ]" },
  safe: { ...TWO_TYPES, lists: "2 3", listWords: "no list~ / [5] / [ ]" },
  "one list": { ...TWO_TYPES, ...ONE_LIST },
  back: { types: "1", typeWords: "X / int~ / text~", ...ONE_LIST },
  "one type": { types: "123", typeWords: "X / int~ / text~", ...ONE_LIST },
  error: ERROR,
  before: ERROR,
  choose: { ...ERROR, typeWords: "X / int~ / text~" },
  rule: { ...ERROR, typeWords: "X~ / int~ / text~" },
  reads: { ...ERROR, typeWords: "X~ / int~ / text~", listWords: "[ ] / [ ] / [ ]" },
  refused: { ...ERROR, listWords: "[ ]~ / [ ]~ / [ ]~" },
  again: ERROR,
  try: ERROR,
};

/** What the second way gives for a choice of the person. */
function calculated(rule: Rule, program: Program): Seen {
  const run = runOf(codeOf(program));
  const needs = [program.value === "5" ? "int" : "text", "text"];
  const fits = canFit(rule, needs);
  const inList = (values: readonly unknown[]) =>
    `${values.length === 0 ? "[ ]" : JSON.stringify(values)}${fits ? "" : "~"}`;
  return {
    types: rule === "one" ? "123" : "1 2 3",
    typeWords:
      rule === "each"
        ? `X / ${needs[0]} / text${run.crashes ? "*" : ""}`
        : fits
          ? " / text / "
          : `X / ${needs[0]}* / text*`,
    lists: run.isSameList ? "123" : "2 3",
    listWords: [
      run.first === null ? "no list~" : inList(run.first),
      inList(run.second),
      inList(run.third),
    ].join(" / "),
  };
}

describe("the picture", () => {
  it("has the types and the lists of each shot", () => {
    expect(Object.keys(FILMED)).toEqual(FILM.names);
    for (const p of SHOTS) {
      for (const { form, picture, size } of formsOf(p)) {
        expect(seenIn(picture, size), `${form} ${nameOf(p)}`).toEqual(FILMED[nameOf(p)]);
      }
    }
  });

  it("has the type that a line needs inside the one X, and all tiles have the same corners", () => {
    /** From the left side of a tile to the start of its straight top. */
    const cornerOf = (outline: Picture["surfaces"][number]["outline"]): number => {
      const { left, top } = boundsOf(outline);
      return Math.min(...outline.filter(([, y]) => y < top + 1e-6).map(([x]) => x)) - left;
    };
    let count = 0;
    for (const p of ALL) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)}`;
        const tiles = picture.surfaces.filter(
          ({ tone, strength }) => (tone === "set" || tone === "kept") && strength > SEEN,
        );
        const corner = cornerOf(tiles[0]?.outline ?? []);
        for (const { outline } of tiles) expect(cornerOf(outline), name).toBeCloseTo(corner, 6);
        const one = tiles.find(({ key }) => key.startsWith("X"));
        for (const { outline } of picture.surfaces.filter(({ key }) => key.startsWith("need"))) {
          if (one === undefined || tilesOf(picture, size, "types") !== "123") continue;
          const [inner, outer] = [boundsOf(outline), boundsOf(one.outline)];
          expect(inner.left - outer.left, name).toBeGreaterThan(1);
          expect(outer.right - inner.right, name).toBeGreaterThan(1);
          expect(outer.bottom - inner.bottom, name).toBeGreaterThan(1);
          count += 1;
        }
      }
    }
    expect(count).toBeGreaterThan(0);
  });

  it("has what the code does for each choice of the person", () => {
    for (const { p, rule, program } of CHOICES) {
      const { crashes } = runOf(codeOf(program));
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${rule} ${JSON.stringify(program)}`;
        const seen = calculated(rule, program);
        expect(seenIn(picture, size), name).toEqual(seen);
        const fits = canFit(rule, needsOf(program));
        expect(wordsAt(picture, "says types"), name).toBe(fits ? "it fits" : "type error");
        expect(wordsAt(picture, "says lists"), name).toBe(
          fits ? (crashes ? "it crashes" : "it runs well") : crashes ? "would crash" : "would run",
        );
        // The rule of the scene: with a high list and more than one type beside it, a program can crash.
        const isRisk = seen.lists === "123" && seen.types !== "123";
        expect(fits && crashes ? isRisk : true, name).toBe(true);
      }
    }
  });

  it("begins the last step with the picture of the step before", () => {
    const { free: _, bright, ...now } = tried("one", FIRST_PROGRAM);
    expect(FILM.at(shotOf("again"))).toMatchObject({ bright, ...now, ran: 0 });
    expect(tried("one", FIRST_PROGRAM)).toEqual(FILM.at(shotOf("try")));
  });

  it("has the code, and it is the code that runs", () => {
    for (const p of ALL) {
      const isFunction = isBetween(p, "function", "safe") || p.function === 1;
      const puts = !isBetween(p, "reads", "refused");
      const code = codeOf({ isFunction, value: p.value === 1 ? '"a"' : "5", puts });
      const lines = nameOf(p) === "list" || nameOf(p) === "x" ? 1 : nameOf(p) === "line 2" ? 2 : 3;
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)}`;
        const labels = picture.labels.filter(({ key }) => key.startsWith("code"));
        expect(labels.map(wordsOf), name).toEqual(code.slice(0, lines));
        labels.forEach((label, i) => {
          const [[x0, y0], [, y1]] = lettersOf(label);
          expect(x0, name).toBeCloseTo(-size.half, 6);
          expect(Math.abs((y0 + y1) / 2 - (size.rows[i] ?? 0)), name).toBeLessThan(
            size.size.code / 3,
          );
        });
        // What is in the list has the color of the list, and no other part has a color.
        // If only line 1 decides, the other lines are quiet.
        const decides = nameOf(p) === "rule";
        const colored = labels.flatMap(({ parts }, i) =>
          parts
            .filter(({ tone }) => tone !== (decides && i > 0 ? "muted" : "text"))
            .map(({ text, tone }) => [text, tone]),
        );
        expect(colored, name).toEqual(
          [
            ["[]", "kept"],
            [p.value === 1 ? '"a"' : "5", "kept"],
          ].slice(0, puts && !decides ? lines : 1),
        );
      }
    }
  });

  it("has a way from the type of a use to its list, as soon as both are there", () => {
    for (const p of ALL) {
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)}`;
        const { types, lists } = seenIn(picture, size);
        const expected = [1, 2].filter(
          (i) => types.includes(`${i + 1}`) && lists.includes(`${i + 1}`),
        );
        const ways = picture.lines.filter(({ key }) => key.startsWith("way"));
        expect(
          ways.map(({ points, tone, strength, width }) => {
            expect([tone, strength, width], name).toEqual(["kept", 1, size.line]);
            const [from, to] = points;
            expect(from?.[0], name).toBeCloseTo(size.column.types[0] + size.column.types[1] / 2, 6);
            expect(to?.[0], name).toBeCloseTo(size.column.lists[0] - size.column.lists[1] / 2, 6);
            expect(from?.[1], name).toBe(to?.[1]);
            return size.rows.indexOf(from?.[1] ?? Number.NaN);
          }),
          name,
        ).toEqual(expected);
      }
    }
  });

  it("has the value beside the type of trim only if it comes out", () => {
    for (const p of ALL) {
      const isOut =
        isBetween(p, "leave", "answer") ||
        (nameOf(p) === "try" && p.rule === 0 && p.function === 0 && p.value === 0);
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)}`;
        const { surfaces, labels } = picture.moving ?? { surfaces: [], labels: [] };
        expect(labels.map(wordsOf), name).toEqual(isOut ? ["5"] : []);
        expect(surfaces.length, name).toBe(isOut ? 1 : 0);
        // It is as large as the types and the words in the lists.
        expect(labels.map((label) => label.size)).toEqual(isOut ? [size.size.type] : []);
        for (const { outline, tone } of surfaces) {
          const { left, right, top, bottom } = boundsOf(outline);
          expect(tone).toBe("kept");
          const edge = size.column.types[0] + size.column.types[1] / 2;
          expect(left - edge, name).toBeGreaterThan(0);
          expect(left - edge, name).toBeLessThan(2);
          expect(right, name).toBeLessThan(size.column.lists[0] - size.column.lists[1] / 2);
          expect((top + bottom) / 2, name).toBeCloseTo(size.rows[2], 6);
        }
      }
    }
  });

  it("has the names of the columns, and what the compiler and the program say", () => {
    for (const p of SHOTS) {
      const isFit = isBetween(p, "fits", "answer") || nameOf(p) === "safe";
      const isError = isBetween(p, "error", "before") || p.shot >= shotOf("refused");
      const isRun = isBetween(p, "own find", "safe");
      const isCrash = isBetween(p, "crash", "answer");
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${nameOf(p)}`;
        expect(wordsAt(picture, "head types"), name).toBe(nameOf(p) === "list" ? "" : "elements");
        expect(wordsAt(picture, "head lists"), name).toBe("list");
        expect(wordsAt(picture, "says types"), name).toBe(
          isFit ? "it fits" : isError ? "type error" : "",
        );
        expect(wordsAt(picture, "says lists"), name).toBe(
          isRun
            ? "it runs well"
            : isCrash
              ? "it crashes"
              : ["before", "try"].includes(nameOf(p))
                ? "would crash"
                : nameOf(p) === "refused"
                  ? "would run"
                  : "",
        );
        for (const column of ["types", "lists"] as const) {
          for (const label of picture.labels.filter(({ key }) => key.endsWith(` ${column}`))) {
            const [from, to] = edgesOf(label);
            expect((from + to) / 2, name).toBeCloseTo(size.column[column][0], 6);
            expect(label.parts.map(({ tone }) => tone)).toEqual([
              label.key.startsWith("head") ? "muted" : "text",
            ]);
          }
        }
      }
    }
  });

  it("has the notes and the answer at their shots", () => {
    const expected: Readonly<Record<string, string>> = {
      x: "X stands for the type of the elements.",
      "line 3": "trim takes a text, and removes the spaces at its ends.",
      joined: "For a function, this works well. Now we try it with a list.",
      leave: "map gives each element of the list to trim.",
      safe: "No 5 can go from line 2 to line 3.",
      before: "TypeScript finds this error, too: in line 3, the list has the type number[].",
      rule: "A function: each use copies the type. A list that can change: one type for all.",
      reads: "half takes an int, and gives half of it.",
      refused: "Languages like OCaml and Standard ML work this way.",
    };
    expect(Object.keys(expected).length).toBe(NOTE_IDS.length);
    for (const p of ALL) {
      for (const { picture } of formsOf(p)) {
        expect(wordsAt(picture, "note"), nameOf(p)).toBe(expected[nameOf(p)] ?? "");
        expect(wordsAt(picture, "answer "), nameOf(p)).toBe(
          nameOf(p) === "answer"
            ? "It is wrong if all uses share one thing that can change."
            : nameOf(p) === "ask"
              ? ANSWERS.join(" ")
              : "",
        );
        for (const label of labelsOf(picture).filter(({ key }) => key.startsWith("note"))) {
          expect(label.parts.map(({ tone }) => tone)).toEqual(["text"]);
        }
      }
    }
  });

  it("has coral for types, celadon for lists, and cream only for the answer", () => {
    expect(tones).toEqual({
      set: "sym-1",
      kept: "sym-2",
      answer: "sym-3",
      clash: "fg",
      empty: "ghost",
      button: "region",
      text: "fg",
      muted: "muted",
      dark: "dark",
    });
    for (const p of ALL) {
      for (const { picture } of formsOf(p)) {
        const cream = labelsOf(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.length > 0).toBe(nameOf(p) === "answer");
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
  });

  it("asks with three answers, and the right one is what line 3 finds", () => {
    for (const { picture } of formsOf({ ...NOTHING, shot: shotOf("ask") })) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["Nothing", { guess: 1 }],
        ["The 5", { guess: 2 }],
        ["A text", { guess: 3 }],
      ]);
    }
    expect(runOf(codeOf(FIRST_PROGRAM)).third).toEqual([5]);
  });

  it("has a click for line 1, for the value and for the rule", () => {
    for (const { p, rule, program } of CHOICES) {
      const { isFunction, value } = program;
      for (const { form, picture, size } of formsOf(p)) {
        const name = `${form} ${rule} ${JSON.stringify(program)}`;
        // The label does not change. `pressed` says that this part is not as in the steps.
        expect(
          picture.areas.map(({ label, set, pressed, tabStop }) => [label, set, pressed, tabStop]),
          name,
        ).toEqual([
          [
            "Line 1: a function that makes a new list",
            { function: isFunction ? 0 : 1 },
            isFunction,
            true,
          ],
          [
            "Line 2: a text in place of the 5",
            { value: value === "5" ? 1 : 0 },
            value !== "5",
            true,
          ],
          ["A type for each use", { rule: 0 }, rule === "each", true],
          // The rule of the steps can be chosen only while it is not there.
          ...(rule === "each" ? [["One type for all", { rule: 1 }, false, true]] : []),
        ]);
        expect(areasOnAreas(picture.areas), name).toEqual([]);
        // Each of the first two areas is around the part of the code that it changes.
        const code = picture.labels.filter(({ key }) => key.startsWith("code"));
        for (const [i, before] of [
          "list = ",
          isFunction ? "list().push(" : "list.push(",
        ].entries()) {
          const label = code[i];
          const area = picture.areas[i];
          if (label === undefined || area === undefined) throw new Error("no code");
          const [, start] = edgesOf({ ...label, parts: [{ text: before, tone: "text" }] });
          const whole = i === 0 ? wordsOf(label) : `${before}${value}`;
          const [, end] = edgesOf({ ...label, parts: [{ text: whole, tone: "text" }] });
          const { left, right, top, bottom } = boundsOf(area.corners);
          expect((left + right) / 2, name).toBeCloseTo((start + end) / 2, 1);
          expect(left, name).toBeLessThan(start);
          expect(right, name).toBeGreaterThan(end);
          // It is large enough for a finger, and it ends near the part.
          const { code: letter } = size.size;
          expect(right - left, name).toBeGreaterThan(1.75 * letter);
          expect(right - left, name).toBeLessThan(Math.max(end - start, letter) + letter);
          expect((top + bottom) / 2, name).toBeCloseTo(size.rows[i] ?? 0, 6);
          // A line below the letters says that a click changes them.
          const mark = picture.lines.find(({ key }) => key === `mark code end ${i + 1}`);
          const xs = mark?.points.map(([x]) => x) ?? [];
          expect([mark?.strength, mark?.tone], name).toEqual([1, "text"]);
          expect(Math.min(...xs) - start, name).toBeGreaterThan(-0.01);
          expect(Math.min(...xs) - start, name).toBeLessThan(size.size.code / 4);
          expect(Math.max(...xs), name).toBeCloseTo(end, 1);
        }
        // The pill of the rule that is there is filled.
        const pills = picture.surfaces.filter(({ key }) => key.startsWith("rule"));
        expect(
          pills.map(({ tone }) => tone),
          name,
        ).toEqual(rule === "each" ? ["text", "button"] : ["button", "text"]);
      }
    }
  });

  it("has a click only while it asks, and in the last step", () => {
    for (const p of SHOTS) {
      const isOpen = ["ask", "try"].includes(nameOf(p));
      for (const shot of [p.shot, p.shot - 0.4]) {
        for (const { picture } of formsOf({ ...p, shot })) {
          expect(picture.areas.length > 0).toBe(isOpen && shot === p.shot);
        }
      }
    }
  });

  test.prop([fc.constantFrom(...SHOTS.slice(0, -1)), fc.constantFrom(...CHOICES)])(
    "changes with the choices of the person only in the last step",
    ({ shot }, { p }) => {
      const { drawing, tall } = model({ ...p, shot });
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
    for (const p of [...way, ...ALL]) {
      for (const { form, picture, right } of formsOf(p)) {
        const name = `${form} ${FILM.names[Math.floor(p.shot)]} ${JSON.stringify(p)}`;
        expect(outsideOf(picture, right), name).toEqual([]);
        expect(textsOnTexts(picture), name).toEqual([]);
        expect(notesOnPills(picture, ["answer", "rule"]), name).toEqual([]);
        expect(doubleKeys(picture), name).toEqual([]);
      }
    }
  });

  it("has words beside the tiles that do not touch them", () => {
    for (const p of ALL) {
      for (const { form, picture } of formsOf(p)) {
        const texts = picture.labels.filter(({ key }) =>
          /^(code|says|head|note|answer \d)/.test(key),
        );
        expect(texts.length).toBeGreaterThan(0);
        for (const text of texts) {
          const [[x0, y0], [x1, y1]] = lettersOf(text);
          for (const { key, outline } of picture.surfaces.filter(
            (one) => !one.key.startsWith("answer"),
          )) {
            const { left, right, top, bottom } = boundsOf(outline);
            const isApart = x1 < left - 0.5 || x0 > right || y1 < top || y0 > bottom;
            expect(isApart, `${form} ${nameOf(p)}: ${text.key} on ${key}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("the film", () => {
  const last = FILM.names.length - 1;
  const pictureAt =
    (form: 0 | 1) =>
    (shot: number): Picture => {
      const { drawing, tall } = model({ ...NOTHING, shot });
      return form === 0 ? drawing : tall;
    };
  /** The places of a tile on its way to a shot: only the moments at which a person can see it. */
  const wayOf = (form: 0 | 1, key: string, name: string) =>
    Array.from({ length: 101 }, (_, i) => {
      const { surfaces, moving } = pictureAt(form)(shotOf(name) - 1 + i / 100);
      return [...surfaces, ...(moving?.surfaces ?? [])].find((one) => one.key === key);
    })
      .filter((one) => one !== undefined)
      .map(({ outline, strength }) => {
        const { left, right, top, bottom } = boundsOf(outline);
        return { x: (left + right) / 2, y: (top + bottom) / 2, strength };
      });

  it("has no part that comes or goes at once", () => {
    for (const form of BITS) {
      expect(jumpsOf(pictureAt(form), last, "lines too")).toEqual([]);
    }
  });

  it("takes each copy of X from line 1 down to its use, and back", () => {
    for (const form of BITS) {
      const { rows, column } = form === 0 ? WIDE : TALL;
      for (const use of [1, 2] as const) {
        const down = wayOf(form, `copy ${use + 1}`, "copy");
        expect(Math.abs((down[0]?.y ?? 0) - rows[0])).toBeLessThan(0.3);
        expect(down.at(-1)?.y).toBeCloseTo(rows[use], 6);
        const up = wayOf(form, `copy ${use + 1}`, "back");
        expect(up[0]?.y).toBeCloseTo(rows[use], 6);
        expect(Math.abs((up.at(-1)?.y ?? 0) - rows[0])).toBeLessThan(0.3);
        for (const [way, sign] of [
          [down, 1],
          [up, -1],
        ] as const) {
          way.forEach(({ x, y, strength }, i) => {
            expect(x).toBeCloseTo(column.types[0], 6);
            expect(sign * (y - (way[i - 1]?.y ?? y))).toBeGreaterThanOrEqual(0);
            if (Math.abs(y - rows[0]) > 2) expect(strength).toBeGreaterThan(SEEN);
          });
        }
      }
    }
  });

  it("takes the 5 from the type of line 2 into its list, and out of the list to trim", () => {
    for (const form of BITS) {
      const { rows, column, value } = form === 0 ? WIDE : TALL;
      const beside = column.types[0] + column.types[1] / 2 + value / 2;
      const inList = column.lists[0];
      for (const [name, key, row, from, to] of [
        ["enter", "value in", 1, beside, inList],
        ["own enter", "value in", 1, beside, inList],
        ["leave", "value out", 2, inList, beside],
      ] as const) {
        const way = wayOf(form, key, name);
        expect(Math.abs((way[0]?.x ?? 0) - from), name).toBeLessThan(1.5);
        expect(Math.abs((way.at(-1)?.x ?? 0) - to), name).toBeLessThan(1.5);
        way.forEach(({ x, y, strength }, i) => {
          expect(y, name).toBeCloseTo(rows[row], 6);
          expect(Math.sign(to - from) * (x - (way[i - 1]?.x ?? x)), name).toBeGreaterThanOrEqual(0);
          // On its way, it is fully there.
          if (Math.abs(x - from) > 1.5 && Math.abs(x - to) > 1.5) {
            expect(strength, name).toBeGreaterThan(SEEN);
          }
        });
      }
    }
  });

  it("has the 5 in the words of a list only when the value is there", () => {
    for (const form of BITS) {
      const [at] = (form === 0 ? WIDE : TALL).column.lists;
      for (const [name, key] of [
        ["enter", "one full 2"],
        ["own enter", "own full 2"],
      ] as const) {
        for (let i = 0; i <= 100; i++) {
          const { labels, moving } = pictureAt(form)(shotOf(name) - 1 + i / 100);
          const words = labels.find((label) => label.key.startsWith(key));
          const value = moving?.surfaces.map(({ outline }) => boundsOf(outline))[0];
          // The value lies on the words, or it has gone into the list.
          const isThere = value === undefined ? i > 90 : value.left < at && at < value.right;
          if (words !== undefined) expect(isThere, `${name} ${i}`).toBe(true);
          if (i === 100) expect(words?.strength).toBe(1);
        }
      }
    }
  });

  it("keeps the names of the columns while the program changes", () => {
    for (const form of BITS) {
      for (let shot = shotOf("x"); shot <= last; shot += 1 / 20) {
        const heads = pictureAt(form)(shot).labels.filter(({ key }) => key.startsWith("head"));
        expect(
          heads.map(({ strength }) => strength),
          `${shot}`,
        ).toEqual([1, 1]);
      }
    }
  });

  it("moves a value only when a line runs", () => {
    for (const form of BITS) {
      const names = new Set<string>();
      for (let shot = 0; shot <= last; shot += 1 / 50) {
        const { moving } = pictureAt(form)(shot);
        if ((moving?.surfaces ?? []).some(({ strength }) => strength > 0.05)) {
          names.add(FILM.names[Math.ceil(shot - 1e-9)] ?? "");
        }
      }
      expect([...names]).toEqual([
        "enter",
        "leave",
        "crash",
        "two types",
        "answer",
        "ended",
        "own enter",
      ]);
    }
  });

  it("shows no word through another tile while the picture moves", () => {
    for (const form of BITS) {
      for (let shot = 0; shot <= last; shot += 1 / 50) {
        const { surfaces: below, labels, moving } = pictureAt(form)(shot);
        // The value on its way lies above all words of the picture.
        const surfaces = [...below, ...(moving?.surfaces ?? [])];
        const name = `${form} ${FILM.names[Math.floor(shot)]} ${shot}`;
        for (const label of labels.filter(({ strength }) => strength > 0.3)) {
          const [[x0, y0], [x1, y1]] = lettersOf(label);
          const on = surfaces.filter(({ outline, strength }) => {
            const { left, right, top, bottom } = boundsOf(outline);
            const isApart = x1 < left || x0 > right || y1 < top || y0 > bottom;
            return !isApart && strength > 0.1;
          });
          const isOn = ({ outline }: (typeof on)[number]) =>
            [x0, x1].every((x) => [y0, y1].every((y) => isIn([x, y], boundsOf(outline))));
          const ground = on.findLastIndex((one) => one.strength > SEEN && isOn(one));
          for (const one of on.filter((above, i) => i > ground && above.strength > 0.5)) {
            expect(isOn(one), `${name}: ${label.key} on ${one.key}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("the words", () => {
  const lastStep = scene.steps.at(-1);
  const captionAt = (own: Partial<CellParams>) =>
    scene.frame((lastStep?.end ?? 0) - 1, own as Record<string, number>).caption;

  it("fit into the picture", () => {
    const all = [0, 1, 2, 3].flatMap((guess) =>
      scene.steps.flatMap(({ id }) => captionsOf(scene, id, { guess })),
    );
    const own = CHOICES.map(({ p: { shot: _, guess: __, ...values } }) => captionAt(values));
    for (const words of new Set([...all, ...own])) {
      const [, right] = edgesOf(
        typeset("caption", CAPTION, words, "text", "title", { anchor: "start" }),
      );
      expect(right, words).toBeLessThan(88.8);
    }
  });

  it("answer the question", () => {
    const replies = [{}, { guess: 1 }, { guess: 2 }, { guess: 3 }].map((guess) =>
      captionsOf(scene, "copy", guess).find((words) => words.endsWith("There is only one list.")),
    );
    expect(replies).toEqual([
      "The 5. There is only one list.",
      "No: the 5. There is only one list.",
      "Right: the 5. There is only one list.",
      "No: the 5. There is only one list.",
    ]);
  });

  it("come with the picture that they tell about", () => {
    const captions = new Map<string, string>();
    const onTheWay = new Map<string, Set<string>>();
    for (let t = 0; t <= scene.duration; t += 0.05) {
      const { params, caption } = scene.frame(t, {});
      const { shot = 0 } = params;
      const name = FILM.names[Math.ceil(shot)] ?? "";
      if (shot !== Math.ceil(shot)) {
        onTheWay.set(name, (onTheWay.get(name) ?? new Set()).add(caption));
      } else if (!captions.has(name)) {
        // The picture of the shot is complete, and it stays for some time.
        captions.set(name, caption);
      }
    }
    // The words come when the picture begins to change, and not later.
    for (const [name, words] of onTheWay) {
      expect([...words], name).toEqual([captions.get(name) ?? expect.any(String)]);
    }
    expect([...captions]).toEqual([
      ["list", "Line 1 makes an empty list."],
      ["x", "It is empty, so any type X fits."],
      ["line 2", "Line 2 puts in a 5: an int."],
      ["line 3", "Line 3 needs texts for trim."],
      ["joined", "First try: each use copies X."],
      ["fits", "It all fits. Now the program runs."],
      ["enter", "Line 2 puts the 5 into the list."],
      ["ask", "What does line 3 find?"],
      ["find", "The 5. There is only one list."],
      ["leave", "Line 3 takes the 5 as a text."],
      ["crash", "trim cannot take a 5: a crash."],
      ["two types", "Two types, but only one list."],
      ["answer", "Two types, but only one list."],
      ["function", "Now line 1 is a function."],
      ["own lists", "Each call makes a new list."],
      ["own enter", "The 5 goes into the list of line 2."],
      ["own find", "Line 3 finds an empty list."],
      ["safe", "So here, the copies are safe."],
      ["one list", "Line 1 is one list again."],
      ["one type", "Second try: one X for the one list."],
      ["error", "X cannot be int and text: an error."],
      ["before", "The error comes before the run."],
      ["choose", "When does a compiler copy X?"],
      ["rule", "Only line 1 decides that."],
      ["reads", "Here, no line puts in a value."],
      ["refused", "It is safe, but the rule refuses it."],
      ["try", "Change line 1, the 5, or the rule."],
    ]);
  });

  it("tell only what the picture shows at that moment", () => {
    const rests = restsOf(scene);
    const at = (caption: string) => {
      const shot = rests.get(caption);
      expect(shot, caption).toBeDefined();
      const { drawing } = model({ ...NOTHING, shot: shot ?? 0 });
      return { ...seenIn(drawing, WIDE), drawing };
    };
    expect(at("Line 1 makes an empty list.").listWords).toBe("[ ] /  / ");
    expect(at("It is empty, so any type X fits.").typeWords).toBe("X /  / ");
    expect(at("Line 2 puts in a 5: an int.").typeWords).toBe("X / int~ / ");
    expect(at("Line 3 needs texts for trim.").typeWords).toBe("X / int~ / text~");
    expect(at("First try: each use copies X.").types).toBe("1 2 3");
    expect(at("One copy is int, and one is text.").typeWords).toBe("X / int / text");
    expect(wordsAt(at("It all fits. Now the program runs.").drawing, "says")).toBe("it fits");
    expect(at("Line 2 puts the 5 into the list.").listWords).toBe("[ ] / [5] / ");
    expect(at("What does line 3 find?").listWords).toBe("[ ] / [5] / ?~");
    const found = at("The 5. There is only one list.");
    expect([found.lists, found.listWords]).toEqual(["123", "[ ] / [5] / [5]"]);
    const out = at("Line 3 takes the 5 as a text.");
    expect([out.typeWords, out.drawing.moving?.labels.map(wordsOf)]).toEqual([
      "X / int / text",
      ["5"],
    ]);
    const crash = at("trim cannot take a 5: a crash.");
    expect([crash.typeWords, wordsAt(crash.drawing, "says lists")]).toEqual([
      "X / int / text*",
      "it crashes",
    ]);
    const two = at("Two types, but only one list.");
    expect([two.types, two.lists]).toEqual(["1 2 3", "123"]);
    expect(wordsAt(at("Now line 1 is a function.").drawing, "code 1")).toBe("list = () => []");
    expect(at("Each call makes a new list.").listWords).toBe("no list~ / [ ] / [ ]");
    expect(at("The 5 goes into the list of line 2.").listWords).toBe("no list~ / [5] / [ ]");
    expect(at("Line 3 finds an empty list.").listWords).toBe("no list~ / [5] / [ ]");
    const safe = at("So here, the copies are safe.");
    expect([safe.types, safe.lists]).toEqual(["1 2 3", "2 3"]);
    expect(at("Line 1 is one list again.").lists).toBe("123");
    const one = at("Second try: one X for the one list.");
    expect([one.types, one.lists]).toEqual(["123", "123"]);
    expect(at("X cannot be int and text: an error.").typeWords).toBe("X / int* / text*");
    // The program does not run, so its list is quiet.
    expect(at("The error comes before the run.").listWords).toBe("[ ]~ / [5]~ / [5]~");
    expect(at("When does a compiler copy X?").typeWords).toBe("X / int~ / text~");
    expect(at("Here, no line puts in a value.").listWords).toBe("[ ] / [ ] / [ ]");
    const refused = at("It is safe, but the rule refuses it.");
    expect(wordsAt(refused.drawing, "says")).toBe("type error would run");
  });

  it("say what the compiler says, and how the program runs", () => {
    expect(captionAt({})).toBe("Change line 1, the 5, or the rule.");
    for (const { p, rule, program } of CHOICES) {
      const { shot: _, guess: __, ...own } = p;
      if (rule === "one" && !program.isFunction && program.value === VALUES[0]) {
        continue;
      }
      const { crashes } = runOf(codeOf(program));
      expect(captionAt(own), JSON.stringify([rule, program])).toBe(
        canFit(rule, needsOf(program))
          ? crashes
            ? "It fits, but the program crashes."
            : "It fits, and the program runs well."
          : crashes
            ? "A type error: it would crash."
            : "Too strict: a function may copy.",
      );
    }
  });
});
