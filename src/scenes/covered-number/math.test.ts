import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, type Paint } from "../../math/drawing";
import { areasOnAreas, boundsOf } from "../../test/area";
import { restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  notesOnPills,
  outsideOf,
  strengthOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { MOST, model, OWN, type SumParams, shotOf } from "./math";
import { FILM } from "./math/film";
import {
  fits,
  movesOf,
  promisedOf,
  resultOf,
  SIDES,
  type Sum,
  seesAt,
  waitingIn,
  wordsOf,
} from "./math/sum";
import { scene } from "./scene";
import { tones } from "./symbols";

const REST: SumParams = {
  shot: 0,
  guess: 0,
  first: 0,
  second: 2,
  cover: OWN.cover,
  looks: OWN.looks,
};
const LAST = shotOf("try");
const paramsAt = (t: number): SumParams => ({ ...REST, ...scene.frame(t, {}).params });
/** The film, each tenth of a second. */
const FILM_AT: readonly SumParams[] = Array.from(
  { length: Math.round(scene.duration * 10) + 1 },
  (_, n) => paramsAt(Math.min(n / 10, scene.duration)),
);
const SHOTS: readonly SumParams[] = FILM.names.map((_, shot) => ({ ...REST, shot }));
const upTo = (most: number): readonly number[] => Array.from({ length: most + 1 }, (_, i) => i);
/** All choices of the person. */
const CHOICES: readonly SumParams[] = upTo(MOST).flatMap((first) =>
  upTo(MOST).flatMap((second) =>
    upTo(2).flatMap((cover) =>
      upTo(1).map((looks) => ({ ...REST, shot: LAST, first, second, cover, looks })),
    ),
  ),
);
const picturesOf = (p: SumParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};
/** The name of a color. Between two colors, it is the one that shows more. */
const toneOf = (tone: Paint<string>): string =>
  typeof tone === "string" ? tone : tone.k > 0.5 ? tone.to : tone.from;
const nameOf = ({ shot, first, second, cover, looks }: SumParams): string =>
  shot === LAST ? `try ${first} ${second} ${cover} ${looks}` : `${FILM.names[shot] ?? shot}`;

/**
 * A second way to add, with letters. An "x" is one tile, and an "n" is the number n. The addition takes one "x" after the
 * other from the row that it looks at. It gives the letters that are out, and the sum that waits in brackets.
 */
function addLetters(first: string, second: string, looks: "first" | "second"): string {
  const [worked, other] = looks === "first" ? [first, second] : [second, first];
  if (worked === "") {
    return other;
  }
  if (worked.startsWith("x")) {
    const rest = worked.slice(1);
    return `x${looks === "first" ? addLetters(rest, second, looks) : addLetters(first, rest, looks)}`;
  }
  return `(${first}+${second})`;
}
/** The number that the letters stand for if n has a value. */
const numberOf = (letters: string, n: number): number =>
  [...letters].reduce((sum, letter) => sum + (letter === "x" ? 1 : letter === "n" ? n : 0), 0);
const lettersIn = ({ tiles, cover }: { readonly tiles: number; readonly cover: boolean }) =>
  `${"x".repeat(tiles)}${cover ? "n" : ""}`;

const anySum = fc
  .record({
    first: fc.nat(9),
    second: fc.nat(9),
    cover: fc.constantFrom(null, ...SIDES),
    looks: fc.constantFrom(...SIDES),
  })
  .map(
    ({ first, second, cover, looks }): Sum => ({
      first: { tiles: first, cover: cover === "first" },
      second: { tiles: second, cover: cover === "second" },
      looks,
    }),
  );
/** The result in letters. */
const outOf = (sum: Sum): string => {
  const { tiles, behind } = resultOf(sum);
  const other = sum.looks === "first" ? sum.second : sum.first;
  const waits = sum.looks === "first" ? `(n+${lettersIn(other)})` : `(${lettersIn(other)}+n)`;
  return `${"x".repeat(tiles)}${{ nothing: "", n: "n", sum: waits }[behind]}`;
};
/** The number of a sum in words, for a value of n: "1 + n" or "n + 0". */
const worthOf = (words: string, n: number): number =>
  words.split(" + ").reduce((sum, part) => sum + (part === "n" ? n : Number(part)), 0);

describe("the addition", () => {
  test.prop([anySum])("does the same as an addition with letters", (sum) => {
    expect(outOf(sum)).toBe(addLetters(lettersIn(sum.first), lettersIn(sum.second), sum.looks));
  });

  test.prop([anySum, fc.nat(20)])("gives the right number for each value of n", (sum, n) => {
    const right = numberOf(lettersIn(sum.first), n) + numberOf(lettersIn(sum.second), n);
    expect(numberOf(outOf(sum), n)).toBe(right);
    expect(numberOf(lettersIn(promisedOf(sum)), n)).toBe(right);
    // The words say the same numbers.
    for (const count of [sum.first, sum.second, promisedOf(sum)]) {
      expect(worthOf(wordsOf(count, sum.looks), n)).toBe(numberOf(lettersIn(count), n));
    }
    if (resultOf(sum).behind === "sum") {
      expect(resultOf(sum).tiles + worthOf(waitingIn(sum), n)).toBe(right);
    }
  });

  test.prop([anySum])(
    "waits only if it looks at the number n, and never if n has a value",
    (sum) => {
      expect(resultOf(sum).behind === "sum").toBe(sum[sum.looks].cover);
      expect(fits(sum)).toBe(!sum[sum.looks].cover);
      const known: Sum = {
        ...sum,
        first: { ...sum.first, cover: false },
        second: { ...sum.second, cover: false },
      };
      expect(fits(known)).toBe(true);
      expect(movesOf(known)).toBe(known[known.looks].tiles + 1);
    },
  );

  test.prop([anySum])("sees one thing before each move", (sum) => {
    const { tiles, cover } = sum[sum.looks];
    const seen = upTo(tiles).map((moves) => seesAt(sum, moves));
    expect(seen).toEqual([...Array(tiles).fill("a tile"), cover ? "not known" : "empty"]);
  });

  it("changes the roles of 0 + n and n + 0 if it looks at the other number", () => {
    const [zero, n] = [
      { tiles: 0, cover: false },
      { tiles: 0, cover: true },
    ];
    const done = SIDES.map((looks) => [
      fits({ first: zero, second: n, looks }),
      fits({ first: n, second: zero, looks }),
    ]);
    expect(done).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  it("writes the known part on the side where it looks", () => {
    const some = { tiles: 2, cover: true };
    expect([wordsOf(some, "first"), wordsOf(some, "second")]).toEqual(["2 + n", "n + 2"]);
    expect(wordsOf({ tiles: 0, cover: true }, "first")).toBe("n");
    expect(wordsOf({ tiles: 0, cover: false }, "second")).toBe("0");
  });
});

/**
 * What a person can read in a picture at rest. Each row is a word: "X" is a bright tile, "x" is a quiet one, "-" is the
 * print of a tile, "n" is the cover, "_" is its print, and "(n + 0)" is a sum that waits.
 */
function readIn(picture: Drawing<string>) {
  const shows = ({ strength }: { readonly strength: number }) => strength > 0.3;
  const surfaces = picture.surfaces.filter(shows);
  const words = labelsOf(picture)
    .filter(shows)
    .map((label) => ({
      key: label.key,
      text: textOf(picture, label.key) ?? "",
      letters: lettersOf(label),
      tone: label.parts.map(({ tone }) => toneOf(tone)).join(),
    }));
  const textIn = (key: string): string =>
    words
      .filter(({ letters }) => letters.every((at) => isIn(at, boxOf(picture, key))))
      .map(({ text }) => text)
      .join(" ");
  const things = surfaces
    .filter(({ key }) => !/^(place|machine|cover|looks)|answer$/.test(key))
    .map((surface) => {
      const { key, tone, light, fades } = surface;
      const isPrint = surface.strength < 0.9;
      const sign =
        fades !== undefined
          ? isPrint
            ? "_"
            : "n"
          : tone === "machine"
            ? `(${textIn(key)})`
            : isPrint
              ? "-"
              : light > 0.5
                ? "X"
                : "x";
      return {
        key,
        tone,
        sign,
        fades,
        isAnswer: strengthOf(picture, `${key} answer`) > 0.9,
        box: boxOf(picture, key),
      };
    });
  const rowOf = (id: string) => {
    if (!surfaces.some(({ key }) => key === `place ${id}`)) {
      return [];
    }
    const place = boxOf(picture, `place ${id}`);
    return things
      .filter(({ box }) => isIn([box.left, box.top], place) && isIn([box.right, box.bottom], place))
      .sort((a, b) => a.box.left - b.box.left);
  };
  const rows = {
    first: rowOf("first"),
    second: rowOf("second"),
    result: rowOf("result"),
    promised: rowOf("promised"),
  };
  const signs = (row: keyof typeof rows) => rows[row].map(({ sign }) => sign).join("");
  const wordOf = (start: string) =>
    words
      .filter(({ key }) => key.startsWith(start))
      .map(({ text }) => text)
      .join(" ");
  const hasMachine = surfaces.some(({ key }) => key === "machine");
  return {
    things,
    rows,
    words,
    first: signs("first"),
    second: signs("second"),
    result: signs("result"),
    promised: signs("promised"),
    /** The sum above the rows. */
    head: `${wordOf("number first")} ${wordOf("plus")} ${wordOf("number second")}`,
    /** The numbers beside the results. */
    numbers: `${wordOf("number result")} ${wordOf("number promised")}`.trim(),
    machine: hasMachine ? boxOf(picture, "machine") : undefined,
    sees: hasMachine ? textIn("machine word") : "",
    isAnswer: things.some(({ isAnswer }) => isAnswer),
    answers: words.filter(({ tone }) => tone === "answer").map(({ text }) => text),
    lines: picture.lines.filter(({ key, strength }) => strength > 0.3 && !key.endsWith(" edge")),
    note: wordOf("note"),
  };
}
type Seen = ReturnType<typeof readIn>;

/** The film by hand: the two lengths, what is out, what is promised, and what the machine sees. */
const BY_HAND: readonly (readonly [
  shot: string,
  head: string,
  rows: string,
  sees: string,
  isAnswer?: "same",
])[] = [
  ["two lists", "2  1", "XX X  ", ""],
  ["plus", "2 + 1", "XX X  ", ""],
  ["promise", "2 + 1", "xx x  XXX", ""],
  ["look", "2 + 1", "XX x  XXX", "a tile"],
  ["one out", "2 + 1", "-X x X XXX", "a tile"],
  ["two out", "2 + 1", "-- x XX XXX", "empty"],
  ["empty", "2 + 1", "-- X XX XXX", "empty"],
  ["whole", "2 + 1", "-- - XXX XXX", "empty"],
  ["three", "2 + 1", "-- - XXX XXX", "", "same"],

  ["name", "0 + n", " n  n", ""],
  ["0 + n", "0 + n", " n  n", "empty"],
  ["n out", "0 + n", " _ n n", "empty"],
  ["n is n", "0 + n", " _ n n", "", "same"],

  ["n first", "n + 0", "n   n", ""],
  ["ask", "n + 0", "n   n", ""],
  ["not known", "n + 0", "n   n", "not known"],
  ["waits", "n + 0", "n  (n + 0) n", "not known"],
  ["not n", "n + 0", "n  (n + 0) n", "not known"],

  ["value", "2 + 0", "XX   XX", "a tile"],
  ["run 1", "2 + 0", "-X  X XX", "a tile"],
  ["run 2", "2 + 0", "--  XX XX", "empty"],
  ["run end", "2 + 0", "--  XX XX", "", "same"],
  ["value 0", "0 + 0", "   ", "", "same"],
  ["value 1", "1 + 0", "-  X X", "", "same"],
  ["value 3", "3 + 0", "---  XXX XXX", "", "same"],
  ["each n", "3 + 0", "---  XXX XXX", "", "same"],

  ["two parts", "n + 0", "n   n", ""],
  ["start", "0 + 0", "   ", "empty"],
  ["start end", "0 + 0", "   ", "", "same"],
  ["step from", "n + 0", "n   n", ""],
  ["step", "1 + n + 0", "Xn   Xn", ""],
  ["step look", "1 + n + 0", "Xn   Xn", "a tile"],
  ["step out", "1 + n + 0", "-n  X(n + 0) Xn", "not known"],
  ["say", "1 + n + 0", "-n  Xn Xn", ""],
  ["if", "1 + n + 0", "-n  Xn Xn", "", "same"],
  ["true", "1 + n + 0", "-n  Xn Xn", "", "same"],
  ["proof", "1 + n + 0", "-n  Xn Xn", "", "same"],
  ["passes", "1 + n + 0", "-n  Xn Xn", "", "same"],

  ["Lean", "n + 0", "n   n", "empty"],
  ["Lean end", "n + 0", "_  n n", "empty", "same"],
  ["Lean waits", "0 + n", " n (0 + n) n", "not known"],

  ["back", "n + 2", "n xx  XXn", ""],
];

describe("the shots", () => {
  it("are as written by hand, in both forms", () => {
    expect(BY_HAND.map(([shot]) => shot)).toEqual(FILM.names.slice(0, -1));
    for (const [shot, head, rows, sees, isAnswer] of BY_HAND) {
      for (const picture of picturesOf({ ...REST, shot: shotOf(shot) })) {
        const seen = readIn(picture);
        expect(seen.head, shot).toBe(head);
        expect([seen.first, seen.second, seen.result, seen.promised].join(" "), shot).toBe(rows);
        // Each thing is in one of the four rows. The two rows below come with the promise.
        expect(Object.values(seen.rows).flat(), shot).toHaveLength(seen.things.length);
        const places = picture.surfaces.filter(({ key }) => key.startsWith("place "));
        expect(places, shot).toHaveLength(/^(two lists|plus)$/.test(shot) ? 2 : 4);
        const names = seen.words
          .filter(({ key }) => key.startsWith("name "))
          .map(({ text }) => text);
        expect(names.map((name) => name.split(" ")[0]).join(" "), shot).toBe(
          places.length === 2 ? "first second" : "first second comes promised",
        );
        expect(seen.sees, shot).toBe(sees);
        const results = [...seen.rows.result, ...seen.rows.promised];
        expect(
          results.every((one) => one.isAnswer === (isAnswer === "same")),
          shot,
        ).toBe(true);
        expect([...seen.rows.first, ...seen.rows.second].some((one) => one.isAnswer)).toBe(false);
      }
    }
  });

  it("have a number beside each result without n, in cream if both are the same", () => {
    const at = (shot: string) =>
      picturesOf({ ...REST, shot: shotOf(shot) }).map((picture) => {
        const { numbers, answers } = readIn(picture);
        return `${numbers} / ${answers.join(" ")}`;
      });
    const both = (text: string) => [text, text];
    expect(at("promise")).toEqual(both("3 / "));
    expect(at("two out")).toEqual(both("3 / "));
    expect(at("whole")).toEqual(both("3 3 / "));
    expect(at("three")).toEqual(both("3 3 / 3 3"));
    expect(at("n is n")).toEqual(both(" / "));
    expect(at("start")).toEqual(both("0 / "));
    expect(at("start end")).toEqual(both("0 0 / 0 0"));
    expect(at("not n")).toEqual(both(" / "));
    // On a phone, the numbers stand before the names, in one column.
    const { tall } = model({ ...REST, shot: shotOf("three") });
    const endsOf = (key: string) => {
      const found = labelsOf(tall).find((one) => one.key === key);
      return found === undefined ? [Number.NaN, Number.NaN] : edgesOf(found);
    };
    const [upper, lower] = [endsOf("number result 3"), endsOf("number promised 3")];
    expect(upper).toEqual(lower);
    for (const name of ["name result", "name promised"]) {
      expect((endsOf(name)[0] ?? 0) - (upper[1] ?? 0)).toBeGreaterThan(1.5);
    }
  });
});

/** The shots with a note below the picture, and how the note starts. */
const NOTES_BY_HAND = {
  "two lists": "Each tile",
  plus: "Each tile",
  promise: "The compiler checks",
  name: "n is an input",
  "n first": "For example",
  waits: "In TypeScript",
  "not n": "n was promised",
  "each n": "There is no last",
  "two parts": "We want to prove",
  say: "The step can use",
  if: "The step can use",
  true: "From 0 to 1",
  proof: "Agda is a language",
  passes: "The code must use",
  Lean: "Lean has proofs, too",
  back: "Click a length",
} as const satisfies Record<string, string>;

describe("the notes", () => {
  it("stand only at the shots that need them", () => {
    const starts = Object.values(NOTES_BY_HAND);
    const found = FILM.names.slice(0, -1).flatMap((name) => {
      const [wide, tall] = picturesOf({ ...REST, shot: shotOf(name) }).map((p) => readIn(p).note);
      expect(tall, name).toBe(wide);
      const start = starts.find((text) => wide?.startsWith(text)) ?? wide;
      return wide === "" ? [] : [[name, start]];
    });
    expect(Object.fromEntries(found)).toEqual(NOTES_BY_HAND);
  });
});

describe("the picture", () => {
  it("has the result of the addition for each choice of the person", () => {
    for (const p of CHOICES) {
      const [a, b] = [
        `${"x".repeat(p.first)}${p.cover === 1 ? "n" : ""}`,
        `${"x".repeat(p.second)}${p.cover === 2 ? "n" : ""}`,
      ];
      const looks = p.looks === 0 ? "first" : "second";
      const own = { first: p.first, second: p.second, cover: p.cover, looks: p.looks };
      const out = addLetters(a, b, looks);
      const waits = out.includes("(");
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        const where = nameOf(p);
        expect(Object.values(seen.rows).flat(), where).toHaveLength(seen.things.length);
        const rest = looks === "first" ? `(n + ${p.second})` : `(${p.first} + n)`;
        expect(seen.result, where).toBe(
          out.replaceAll("x", "X").replace(/\(.*\)/, waits ? rest : ""),
        );
        // Lean writes n + 1 for a tile and then n. A note says so if a person can read such a number.
        const last = scene.frame(scene.duration, own).caption;
        const texts = [last, ...seen.words.map(({ text }) => text)].join(" / ");
        const isLean = looks === "second" && /n \+ [1-9]/.test(texts.replace(seen.note, ""));
        expect(seen.note.startsWith(isLean ? "Lean writes n + 1" : "Click a length"), where).toBe(
          true,
        );
        const tiles = "X".repeat(p.first + p.second);
        expect(seen.promised, where).toBe(`${tiles}${p.cover > 0 ? "n" : ""}`);
        expect(seen.sees, where).toBe(waits ? "not known" : "empty");
        expect(seen.isAnswer, where).toBe(!waits && seen.promised !== "");
        // A row that is out leaves its print. A row that waits keeps its things.
        const prints = (row: string) => row.replaceAll("x", "-").replace("n", "_");
        const kept = (row: string) => row.replaceAll("x", "X");
        const [worked, other] = looks === "first" ? [a, b] : [b, a];
        const above = [
          waits ? worked.replaceAll("x", "-") : prints(worked),
          waits ? kept(other) : prints(other),
        ];
        expect([seen.first, seen.second], where).toEqual(
          looks === "first" ? above : [...above].reverse(),
        );
      }
      const { fits: seesIt, total } = model(p);
      expect(seesIt).toBe(!waits);
      expect(worthOf(total, 7)).toBe(numberOf(a, 7) + numberOf(b, 7));
      const last = scene.frame(scene.duration, {
        first: p.first,
        second: p.second,
        cover: p.cover,
        looks: p.looks,
      }).caption;
      expect(last).toBe(
        waits ? "Equal, but this needs a proof." : `The compiler sees it: ${total}.`,
      );
    }
    expect(CHOICES).toHaveLength(54);
    expect(CHOICES.filter((p) => model(p).fits)).toHaveLength(36);
  });

  it("has a click area on each row and on each choice", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        const [first, second, ...pills] = picture.areas;
        const next = (tiles: number) => (tiles + 1) % (MOST + 1);
        expect(first?.set).toEqual({ first: next(p.first) });
        expect(second?.set).toEqual({ second: next(p.second) });
        expect(first?.label).toBe(
          `The first length has the tiles ${p.first}. Change them to ${next(p.first)}`,
        );
        expect(second?.label).toBe(
          `The second length has the tiles ${p.second}. Change them to ${next(p.second)}`,
        );
        [first, second].forEach((area, i) => {
          const [found, place] = [
            boundsOf(area?.corners ?? []),
            boxOf(picture, i === 0 ? "place first" : "place second"),
          ];
          for (const side of ["left", "right", "top", "bottom"] as const) {
            expect(found[side]).toBeCloseTo(place[side], 6);
          }
        });
        // A row with a click area has the same thin edge as a choice.
        const edges = picture.lines.filter(({ key }) => key.endsWith(" edge"));
        expect(edges.map(({ key }) => key)).toEqual(
          expect.arrayContaining(["place first edge", "place second edge"]),
        );
        expect(new Set(edges.map(({ width, tone }) => `${width} ${tone}`)).size).toBe(1);
        expect(pills.map(({ set }) => set)).toEqual([
          { cover: 0 },
          { cover: 1 },
          { cover: 2 },
          { looks: 0 },
          { looks: 1 },
        ]);
        expect(pills.map(({ label }) => label)).toEqual([
          "no n",
          "n is first",
          "n is second",
          "look at first",
          "look at second",
        ]);
        // The choice of the person is filled. It is a switch if the scene does not make it alone.
        const filled = picture.surfaces.filter(({ key }) => /^(cover|looks) \d$/.test(key));
        expect(filled.map(({ key }) => key)).toEqual([`cover ${p.cover}`, `looks ${p.looks}`]);
        expect(pills.filter(({ pressed }) => pressed).map(({ key }) => key)).toEqual([
          ...(p.cover === 1 ? [] : [`cover ${p.cover}`]),
          ...(p.looks === 0 ? [] : [`looks ${p.looks}`]),
        ]);
        expect(areasOnAreas(picture.areas)).toEqual([]);
      }
    }
    for (const p of FILM_AT.filter(({ shot }) => shot < LAST)) {
      expect(picturesOf(p).flatMap(({ areas }) => areas)).toEqual([]);
      if (p.shot < LAST - 1) {
        const lines = picturesOf(p).flatMap((picture) => picture.lines);
        expect(lines.filter(({ key }) => key.endsWith(" edge"))).toEqual([]);
      }
    }
  });

  it("stands in columns: a result is above the same part of the promise, and a line joins them", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const { rows, lines } = readIn(picture);
        const where = nameOf(p);
        const compares = p.shot === LAST || FILM.at(p.shot).after.compares;
        const pairs = rows.promised.filter(
          (one, i) => one.sign === rows.result[i]?.sign && compares,
        );
        // Two empty rows are the same, too. The line joins their numbers, 0 and 0.
        const isEmpty = rows.promised.length === 0 && rows.result.length === 0 && compares;
        expect(lines, where).toHaveLength(isEmpty ? 1 : pairs.length);
        if (isEmpty) {
          const zeros = ["number result 0", "number promised 0"].map((key) => {
            const label = labelsOf(picture).find((one) => one.key === key);
            const [left, right] = label === undefined ? [Number.NaN, Number.NaN] : edgesOf(label);
            const [middle, half] = [label?.at[1] ?? Number.NaN, 0.3 * (label?.size ?? 0)];
            return { left, right, top: middle - half, bottom: middle + half };
          });
          const [[x, from] = [], [last, to] = []] = lines[0]?.points ?? [];
          expect(x, where).toBe(last);
          for (const { left, right } of zeros) {
            expect((left + right) / 2, where).toBeCloseTo(x ?? Number.NaN, 1);
          }
          expect(from, where).toBeGreaterThan(zeros[0]?.bottom ?? Number.NaN);
          expect(to, where).toBeLessThan(zeros[1]?.top ?? Number.NaN);
        }
        rows.result.forEach(({ box }, i) => {
          expect(box.left, where).toBeCloseTo(rows.promised[i]?.box.left ?? Number.NaN, 6);
        });
        pairs.forEach(({ box }, i) => {
          const [upper, lower] = lines[i]?.points ?? [];
          const above = rows.result[i]?.box;
          // A cover is longer than a tile, and the line stands at its letter.
          expect(upper?.[0], where).toBe(lower?.[0]);
          expect(upper?.[0], where).toBeGreaterThan(box.left);
          expect(upper?.[0], where).toBeLessThan(box.left + (box.bottom - box.top));
          expect(upper?.[1], where).toBeGreaterThan(above?.bottom ?? Number.NaN);
          expect(lower?.[1], where).toBeLessThan(box.top);
          const letter = labelsOf(picture).find(
            ({ key }) => key === `${rows.promised[i]?.key} words`,
          );
          if (letter !== undefined) {
            const [from, to] = edgesOf(letter);
            expect((from + to) / 2, where).toBeCloseTo(upper?.[0] ?? Number.NaN, 1);
          }
        });
      }
    }
  });

  it("has no line without the two things that it joins", () => {
    for (const p of FILM_AT) {
      for (const picture of picturesOf(p)) {
        const numbers = labelsOf(picture)
          .filter(({ key }) => /^number (result|promised) 0$/.test(key))
          .map((label) => ({ strength: label.strength, at: edgesOf(label), y: label.at[1] }));
        const things = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])]
          .filter(({ key }) => !/^(place|machine)|answer$/.test(key))
          .map(({ key, strength }) => ({ strength, box: boxOf(picture, key) }))
          .map(({ strength, box }) => ({
            strength,
            at: [box.left, box.right],
            y: (box.top + box.bottom) / 2,
          }));
        for (const { key, points, strength } of picture.lines) {
          if (!key.startsWith("equal")) {
            continue;
          }
          for (const [x, y] of points) {
            // A thing that leaves its row is a little away while the line goes.
            const near = (key === "equal zeros" ? numbers : things).filter(
              ({ at: [from = 0, to = 0], y: middle }) =>
                from < x && x < to && Math.abs(middle - y) < 16,
            );
            const most = Math.max(0, ...near.map((one) => one.strength));
            expect(strength, `${key} at ${p.shot}`).toBeLessThanOrEqual(most + 1e-6);
          }
        }
      }
    }
  });

  it("has the machine on the place where it looks", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        if (seen.machine === undefined) {
          continue;
        }
        const { looks } = p.shot === LAST ? { looks: SIDES[p.looks] } : FILM.at(p.shot).after.sum;
        const row = seen.rows[looks ?? "first"];
        const next = row.find(({ sign }) => /[Xxn]/.test(sign));
        const done = row.filter(({ sign }) => /[-_]/.test(sign));
        const box = next?.box;
        const { left, right, top } = seen.machine;
        const place = boxOf(picture, `place ${looks}`);
        if (box !== undefined) {
          expect(left < box.left && top < box.top, nameOf(p)).toBe(true);
          expect(right - left < 14 && right > box.left + 5, nameOf(p)).toBe(true);
        } else {
          // Nothing is left: it looks at the place after the last print.
          expect(left, nameOf(p)).toBeGreaterThan((done.at(-1)?.box.right ?? place.left) - 1.5);
          expect(left, nameOf(p)).toBeLessThan((done.at(-1)?.box.right ?? place.left) + 1);
        }
      }
    }
  });

  it("lets a thing go out first, and then the machine goes on", () => {
    for (const [name, key] of [
      ["one out", "first 0"],
      ["two out", "first 1"],
      ["run 2", "first 1"],
      ["step out", "first 0"],
    ] as const) {
      for (const form of [0, 1] as const) {
        const at = (k: number) =>
          picturesOf({ ...REST, shot: shotOf(name) - 1 + k })[form] as Drawing<string>;
        const [start, end] = [boxOf(at(0), key), boxOf(at(1), key)];
        // A tile falls straight down.
        expect(end.left).toBeCloseTo(start.left, 6);
        expect(end.top).toBeGreaterThan(start.bottom);
        for (const k of [0.2, 0.4, 0.55]) {
          expect(boxOf(at(k), key).left).toBeCloseTo(start.left, 6);
          expect(boxOf(at(k), "machine").left).toBeCloseTo(boxOf(at(0), "machine").left, 6);
          expect(readIn(at(k)).sees).toBe("a tile");
        }
        expect(boxOf(at(0.75), key).top).toBeCloseTo(end.top, 6);
        expect(boxOf(at(1), "machine").left).toBeGreaterThan(boxOf(at(0), "machine").left + 5);
      }
    }
  });

  it("has a machine that stands still while it comes or goes", () => {
    let count = 0;
    for (const [shot, name] of FILM.names.entries()) {
      const [before, after] = [FILM.at(Math.max(shot - 1, 0)).after, FILM.at(shot).after];
      if (before.machine === after.machine) {
        continue;
      }
      count += 1;
      for (const form of [0, 1] as const) {
        const at = (k: number) =>
          boxOf(picturesOf({ ...REST, shot: shot - 1 + k })[form] as Drawing<string>, "machine");
        expect([at(0.5).left, at(0.8).left], name).toEqual([at(0.2).left, at(0.2).left]);
      }
    }
    expect(count).toBeGreaterThan(10);
  });

  it("keeps a sum that waits at its place, also while it goes", () => {
    for (const form of [0, 1] as const) {
      const places = new Map<string, Set<string>>();
      for (const p of FILM_AT) {
        const picture = picturesOf(p)[form] as Drawing<string>;
        for (const { key } of picture.surfaces.filter((one) => /^sum .* [n\d]$/.test(one.key))) {
          const { left, top } = boxOf(picture, key);
          places.set(key, (places.get(key) ?? new Set()).add(`${left} ${top}`));
        }
      }
      // n + 0 is there alone, and later behind one tile.
      expect(Object.fromEntries([...places].map(([key, { size }]) => [key, size]))).toEqual({
        "sum n + 0": 2,
        "sum 0 + n": 1,
        "sum n + 2": 1,
      });
    }
  });

  it("gives a number and its tiles the cream color at the same time", () => {
    for (const name of ["three", "run end", "start end"]) {
      for (const k of [0.1, 0.5, 0.9]) {
        for (const picture of picturesOf({ ...REST, shot: shotOf(name) - 1 + k })) {
          const label = labelsOf(picture).find(({ key }) => key.startsWith("number promised"));
          const tone = label?.parts[0]?.tone;
          const share = typeof tone === "object" ? tone.k : Number.NaN;
          expect(share).toBeGreaterThan(0);
          expect(share).toBeLessThan(1);
          if (name !== "start end") {
            expect(share).toBeCloseTo(strengthOf(picture, "promised 0 answer"), 6);
          }
        }
      }
    }
  });

  it("moves n as one thing, and it never opens before the run", () => {
    for (const name of ["n out", "n first", "step", "Lean", "Lean end", "Lean waits"]) {
      for (const k of [0.2, 0.5, 0.8]) {
        for (const picture of picturesOf({ ...REST, shot: shotOf(name) - 1 + k })) {
          const covers = (picture.moving?.surfaces ?? []).filter(({ key }) => key === "n");
          expect(
            covers.map(({ strength }) => strength),
            name,
          ).toEqual([1]);
        }
      }
    }
    // In the run, the tiles are there before the cover goes.
    for (const picture of picturesOf({ ...REST, shot: shotOf("value") - 0.65 })) {
      const seen = ["first 0", "first 1", "n", "promised 0", "promised n"];
      expect(seen.map((key) => strengthOf(picture, key))).toEqual([1, 1, 1, 1, 1]);
      // The cover lies on them.
      const order = picture.surfaces.map(({ key }) => key);
      expect(order.indexOf("first 0")).toBeLessThan(order.indexOf("n"));
      expect(order.indexOf("first 1")).toBeLessThan(order.indexOf("n"));
      expect(order.indexOf("promised 0")).toBeLessThan(order.indexOf("promised n"));
    }
  });

  it("has a cover without an end, and a tile with an end", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        for (const { key, fades, box } of readIn(picture).things) {
          const [from, to] = fades ?? [];
          expect(fades !== undefined, `${key} in ${nameOf(p)}`).toBe(
            /^(print of |promised )?n( of the proof)?$/.test(key),
          );
          if (fades !== undefined) {
            expect(from).toBeGreaterThan(box.left + 5);
            expect(to).toBeCloseTo(box.right, 6);
          }
        }
        // The cream form has the same end.
        for (const { key, fades } of picture.surfaces.filter((one) => /answer$/.test(one.key))) {
          const own = picture.surfaces.find((one) => `${one.key} answer` === key);
          expect(fades).toEqual(own?.fades);
        }
      }
    }
  });

  it("has coral for the first length, celadon for the second one, and no partner color for n", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        for (const { key, tone, sign } of readIn(picture).things) {
          const own = key.replace("print of ", "");
          const right = sign.startsWith("(")
            ? "machine"
            : /^(first|second) \d/.test(own)
              ? own.split(" ")[0]
              : "number";
          expect(tone, `${key} in ${nameOf(p)}`).toBe(right);
        }
      }
    }
    expect(tones).toMatchObject({
      first: "sym-1",
      second: "sym-2",
      answer: "sym-3",
      number: "axis",
    });
  });

  it("has ink that a person can read on each thing", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const { rows, words } = readIn(picture);
        for (const { key, sign, isAnswer } of Object.values(rows).flat()) {
          const word = words.find((one) => one.key === `${key} words`);
          // A tile and a print have no word.
          expect(word !== undefined, `${key} in ${nameOf(p)}`).toBe(/^[n(]/.test(sign));
          expect(word === undefined || word.tone === (isAnswer ? "dark" : "text")).toBe(true);
        }
      }
    }
  });

  it("is in its frame at each moment, with each key once and no text on a text", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      const { drawing, tall } = model(p);
      expect(outsideOf(drawing, 84), nameOf(p)).toEqual([]);
      expect(outsideOf(tall, 40), nameOf(p)).toEqual([]);
      expect([drawing, tall].flatMap(doubleKeys), nameOf(p)).toEqual([]);
      expect([drawing, tall].flatMap(textsOnTexts), nameOf(p)).toEqual([]);
      expect(
        [drawing, tall].flatMap((one) => notesOnPills(one, ["cover", "looks"])),
        nameOf(p),
      ).toEqual([]);
    }
  });

  it("has no jump and no flash: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (t: number) => model(paramsAt(t))[form];
      expect(jumpsOf(pictureAt, scene.duration, "lines too")).toEqual([]);
      expect(
        flashesIn(
          FILM_AT.map((p) => model(p)[form]),
          3,
        ),
      ).toEqual([]);
    }
  });

  it("is the same at the end of the film and at the start of the person", () => {
    expect(paramsAt(0)).toEqual(REST);
    expect(paramsAt(scene.duration)).toEqual({ ...REST, shot: LAST });
  });
});

/** The film: each sentence, and what must be true when it ends. */
const STORY: readonly (readonly [caption: string, isTrue: (end: Seen) => readonly boolean[]])[] = [
  ["join puts two lists together.", (end) => [end.first === "XX", end.second === "X"]],
  ["Its type has the length: 2 + 1.", (end) => [end.head === "2 + 1"]],
  ["The code promises a list of 3.", (end) => [end.promised === "XXX", end.result === ""]],
  ["To add, look at the first one.", (end) => [end.sees === "a tile", end.first === "XX"]],
  ["A tile? It comes out. Look again.", (end) => [end.result === "XX", end.sees === "empty"]],
  ["Empty? Take the second length.", (end) => [end.second === "-", end.result === "XXX"]],
  ["3 came out, and 3 was promised.", (end) => [end.answers.join() === "3,3", end.isAnswer]],

  ["Now a length is only a name: n.", (end) => [end.second === "n", end.promised === "n"]],
  ["0 + n: the first one is empty.", (end) => [end.head === "0 + n", end.sees === "empty"]],
  ["So n comes out whole, unopened.", (end) => [end.second === "_", end.result === "n"]],
  ["0 + n is n. The compiler agrees.", (end) => [end.isAnswer, end.lines.length === 1]],

  ["Now n is the first one: n + 0.", (end) => [end.head === "n + 0", end.first === "n"]],
  ["What comes out for n + 0?", (end) => [end.result === "", end.sees === ""]],
  ["The sum has to wait.", (end) => [end.sees === "not known", end.result === ""]],
  ["A tile or empty? Nobody knows.", (end) => [end.sees === "not known", end.result === ""]],
  ["So n + 0 stays as it is.", (end) => [end.result === "(n + 0)"]],
  [
    "The compiler cannot see it is n.",
    (end) => [
      end.note.includes("refuses"),
      end.result === "(n + 0)",
      end.promised === "n",
      !end.isAnswer,
      end.lines.length === 0,
    ],
  ],

  ["Suppose it runs with n = 2.", (end) => [end.head === "2 + 0", end.first === "XX"]],
  ["Then nothing waits: 2 comes out.", (end) => [end.answers.join() === "2,2", end.isAnswer]],
  ["The same for 0, 1 and 3.", (end) => [end.answers.join() === "3,3", end.isAnswer]],
  ["But nobody can try each n.", (end) => [end.note === "There is no last number."]],

  ["Here, a proof needs two parts.", (end) => [end.head === "n + 0", !end.isAnswer]],
  ["The start: 0 + 0 is 0.", (end) => [end.head === "0 + 0", end.answers.join() === "0,0"]],
  ["The step: put one tile before n.", (end) => [end.first === "Xn", end.promised === "Xn"]],
  ["A tile comes out. n + 0 is left.", (end) => [end.result === "X(n + 0)", !end.isAnswer]],
  ["Say that n + 0 is n for this n.", (end) => [end.result === "Xn", !end.isAnswer]],
  ["Then it is true for 1 + n, too.", (end) => [end.result === "Xn", end.isAnswer]],
  ["So it is true for each n.", (end) => [end.note === "From 0 to 1, from 1 to 2, and so on."]],
  ["A person or a tool must prove it.", (end) => [end.note.includes("checks each proof")]],
  ["With the proof, the code passes.", (end) => [end.isAnswer, end.promised === "Xn"]],

  ["Lean looks at the second one.", (end) => [end.head === "n + 0", end.sees === "empty"]],
  ["In Lean, n + 0 is n at once.", (end) => [end.result === "n", end.isAnswer]],
  [
    "But in Lean, 0 + n has to wait.",
    (end) => [end.head === "0 + n", end.result === "(0 + n)", !end.isAnswer],
  ],
  ["Equal, but this needs a proof.", (end) => [end.result === "(n + 2)", !end.isAnswer]],
];

describe("the sentences", () => {
  it("say what the picture shows when they end", () => {
    const rests = restsOf(scene);
    expect([...rests.keys()]).toEqual(STORY.map(([caption]) => caption));
    for (const [caption, isTrue] of STORY) {
      for (const picture of picturesOf({ ...REST, shot: rests.get(caption) ?? Number.NaN })) {
        expect(isTrue(readIn(picture)).every(Boolean), caption).toBe(true);
      }
    }
  });

  it("try the values 0, 1 and 3", () => {
    const { start = 0, end = 0 } = scene.steps.find(({ id }) => id === "run") ?? {};
    const seen = new Set<string>();
    for (let t = start; t < end; t += 0.05) {
      const p = paramsAt(t);
      if (scene.frame(t, {}).caption.startsWith("The same for") && Number.isInteger(p.shot)) {
        const { answers, head } = readIn(model(p).drawing);
        seen.add(`${head} is ${answers.join(", ")}`);
      }
    }
    expect([...seen]).toEqual(["0 + 0 is 0, 0", "1 + 0 is 1, 1", "3 + 0 is 3, 3"]);
  });

  it("answer the person", () => {
    const { t = 0 } =
      FILM_AT.map((p, n) => ({ p, t: n / 10 })).find(({ p }) => p.shot === shotOf("not known")) ??
      {};
    const replyTo = (guess: number) => scene.frame(t, guess === 0 ? {} : { guess }).caption;
    expect([0, 1, 2, 3].map(replyTo)).toEqual([
      "The sum has to wait.",
      "No: the sum has to wait.",
      "No: the sum has to wait.",
      "Right: the sum has to wait.",
    ]);
  });
});
