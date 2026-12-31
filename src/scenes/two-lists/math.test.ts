import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import type { Drawing } from "../../math/drawing";
import { captionsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  flashesIn,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { GUESSES, type ListsParams, model } from "./math";
import { FILM, shotOf } from "./math/film";
import { ALL_ROWS, LANGUAGES, LESSONS, maskOf, PAIRS, PILOT, PLANES, rowsIn } from "./math/pairs";
import { scene } from "./scene";
import { tones } from "./symbols";

/** A row as a person reads it: the language and the plane. */
type Read = readonly [language: string, plane: string];
const readOf = (number: number): Read => {
  const { language, plane } = PAIRS[number] ?? { language: -1, plane: -1 };
  return [LANGUAGES[language] ?? "", PLANES[plane] ?? ""];
};
const sorted = (texts: readonly string[]): readonly string[] =>
  [...texts].sort((a, b) => a.localeCompare(b));
const asText = (rows: readonly Read[]): readonly string[] =>
  sorted(rows.map(([language, plane]) => `${language} ${plane}`));
/** The rows that a join of the two lists gives, one after the other, as SQL does it. */
const joined = (rows: readonly Read[]): readonly Read[] =>
  LANGUAGES.filter((language) => rows.some(([other]) => other === language)).flatMap((language) =>
    PLANES.filter((plane) => rows.some(([, other]) => other === plane)).map(
      (plane) => [language, plane] as const,
    ),
  );
/** The rows of the join that nobody wrote. */
const wrongOf = (rows: readonly Read[]): readonly Read[] => {
  const texts = asText(rows);
  return joined(rows).filter((row) => !texts.includes(row.join(" ")));
};

const NUMBERS = PAIRS.map((_, i) => i);
const anyRows = fc.subarray(NUMBERS);

const REST: ListsParams = { shot: 0, guess: 0, rows: maskOf(LESSONS) };
const LAST = shotOf("own");
const paramsAt = (t: number): ListsParams => ({ ...REST, ...scene.frame(t, {}).params });
const ownOf = (rows: readonly number[]): ListsParams => ({
  ...REST,
  shot: LAST,
  rows: maskOf(rows),
});
/** The film, each tenth of a second. */
const FILM_AT: readonly ListsParams[] = Array.from(
  { length: Math.round(scene.duration * 10) + 1 },
  (_, n) => paramsAt(Math.min(n / 10, scene.duration)),
);
const SHOTS: readonly ListsParams[] = FILM.names.map((_, shot) => ({ ...REST, shot }));
const CHOICES: readonly ListsParams[] = [
  [],
  [0],
  [0, 1],
  [0, 4],
  LESSONS,
  [0, 1, 2, 3],
  NUMBERS.slice(1),
  NUMBERS,
].map(ownOf);
const picturesOf = (p: ListsParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};

describe("the rows", () => {
  test.prop([anyRows])("have one number together, and it names each of them", (rows) => {
    expect(rowsIn(maskOf(rows))).toEqual(rows);
    expect(maskOf(rows)).toBeLessThanOrEqual(ALL_ROWS);
  });

  it("have no false row in the join exactly when they are some languages, each with the same planes", () => {
    let whole = 0;
    for (let mask = 0; mask <= ALL_ROWS; mask++) {
      const { own } = model({ ...REST, shot: LAST, rows: mask });
      const rows = rowsIn(mask).map(readOf);
      expect(own.false).toBe(wrongOf(rows).length);
      whole += own.false === 0 ? 1 : 0;
    }
    // A set of languages and a set of planes, each with one or more, or no row at all.
    expect(whole).toBe((2 ** LANGUAGES.length - 1) * (2 ** PLANES.length - 1) + 1);
  });
});

/** The pilot has one color for the whole scene. */
const isLit = ({ tone, light }: { readonly tone: string; readonly light: number }): boolean =>
  tone === "pilot" || light > 0.5;
/** What a person can read in the picture. A part that is almost gone does not count. */
function readIn(picture: Drawing<string>) {
  const words = labelsOf(picture)
    .filter(({ strength }) => strength > 0.5)
    .map((label) => ({ words: textOf(picture, label.key) ?? "", letters: lettersOf(label) }));
  const tiles = picture.surfaces
    .filter(({ strength }) => strength > 0.5)
    .map(({ key, tone, light }) => {
      const box = boxOf(picture, key);
      const inside = words.filter(({ letters }) => letters.every((at) => isIn(at, box)));
      return { key, tone, light, box, words: inside.map((one) => one.words) };
    });
  /** The parts of one row touch each other. Each part has one word. */
  const rowsOf = (all: typeof tiles) => {
    const isStart = ({ box }: (typeof tiles)[number]) =>
      !all.some((left) => touches(left.box, box));
    return all.filter(isStart).map((first) => {
      const parts = [first];
      for (let next = first; ; parts.push(next)) {
        const right = all.find(({ box }) => touches(next.box, box));
        if (right === undefined) {
          return parts;
        }
        next = right;
      }
    });
  };
  const rows = rowsOf(tiles.filter(({ tone }) => tone !== "empty"));
  const wordsIn = (parts: typeof tiles) => parts.map((part) => part.words.join("+")).join(" ");
  const isBright = (parts: typeof tiles) => parts.every(isLit);
  const lines = rows.map((parts) => ({ words: wordsIn(parts), isBright: isBright(parts), parts }));
  const long = lines.filter(({ parts }) => parts.length > 1);
  const empties = rowsOf(tiles.filter(({ key }) => key.endsWith("-empty"))).map(wordsIn);
  const open = tiles.filter(({ key }) => key.startsWith("place"));
  return {
    /** The rows with two or three parts, from top to bottom. */
    rows: long.map((line) => line.words),
    bright: long.filter((line) => line.isBright).map((line) => line.words),
    lit: sorted(tiles.flatMap((tile) => (isLit(tile) ? tile.words : []))),
    /** The parts that stand alone: the names at the edges of the box. */
    names: lines.filter(({ parts }) => parts.length === 1),
    /** The empty places with words: rows that nobody wrote. And the places without words. */
    missing: empties.filter((text) => text.trim() !== ""),
    open: open.filter((place) => place.words.length === 0).length,
    places: open.length,
    tiles,
    words,
    long,
    number: textOf(picture, "number"),
    word: textOf(picture, "word"),
  };
}
type Box = ReturnType<typeof boxOf>;
const touches = (left: Box, right: Box): boolean =>
  Math.abs(left.right - right.left) < 1e-6 && Math.abs(left.top - right.top) < 1e-6;
/** More than a thin edge of one box lies on the other one. */
const EDGE = 0.2;
const liesOn = (a: Box, b: Box): boolean =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > EDGE &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > EDGE;
const isBeside = (a: Box, b: Box): boolean => touches(a, b) || touches(b, a);
type Seen = ReturnType<typeof readIn>;

/** Each pair of the box is below its plane and beside its language. */
function checkBox(seen: Seen): void {
  const middle = ({ left, right, top, bottom }: Box) => [(left + right) / 2, (top + bottom) / 2];
  for (const { words, parts } of seen.long) {
    const [first, last] = [parts[0]?.box, parts.at(-1)?.box];
    if (first === undefined || last === undefined) {
      throw new Error("A row has no parts.");
    }
    const beside = seen.names.find(({ parts: [name] }) => {
      const [, y = 0] = name === undefined ? [] : middle(name.box);
      return name?.tone === "language" && y > first.top && y < first.bottom;
    });
    const over = seen.names.find(({ parts: [name] }) => {
      const [x = 0] = name === undefined ? [] : middle(name.box);
      return name?.tone === "plane" && x > first.left && x < last.right;
    });
    expect(`${beside?.words} ${over?.words}`).toBe(words);
  }
}

describe("the picture", () => {
  test.prop([anyRows])("has the rows of the person, and each false row of the join", (numbers) => {
    checkOwn(numbers);
  });
  it("has them also for no row, for one row and for all rows", () => {
    for (const { rows } of CHOICES) {
      checkOwn(rowsIn(rows));
    }
  });

  function checkOwn(numbers: readonly number[]): void {
    const rows = numbers.map(readOf);
    for (const picture of picturesOf(ownOf(numbers))) {
      const seen = readIn(picture);
      expect(sorted(seen.rows)).toEqual(asText(rows));
      expect(sorted(seen.missing)).toEqual(asText(wrongOf(rows)));
      expect(seen.number).toBe(`${wrongOf(rows).length}`);
      expect(seen.word).toBe(wrongOf(rows).length === 1 ? "false row" : "false rows");
      checkBox(seen);
      expect(seen.places).toBe(PAIRS.length);
      // Bright: the rows, and the values that the two lists have after a cut.
      const values = [...new Set(rows.flat())];
      expect(seen.lit).toEqual(sorted([PILOT, ...values, ...rows.flat()]));
    }
  }

  it("has each word in its part of the row, and each part has one word", () => {
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        const { tiles } = readIn(picture);
        for (const { key, words, tone } of tiles.filter((tile) => tile.tone !== "empty")) {
          expect(words, `${key} at ${FILM.names[p.shot]}`).toHaveLength(1);
          const list = { language: LANGUAGES, plane: PLANES, pilot: [PILOT] }[tone];
          expect(list).toContain(words[0]);
        }
      }
    }
  });

  it("has two colors for the two lists, and cream only for the number", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      for (const picture of picturesOf(p)) {
        for (const { key, parts } of labelsOf(picture)) {
          expect(
            parts.map(({ tone }) => tone === "answer"),
            key,
          ).toEqual([key === "number"]);
        }
      }
    }
    expect(tones).toMatchObject({ language: "sym-1", plane: "sym-2", answer: "sym-3" });
  });

  it("has the heads above the first row of each table, and the name of each of the two tables", () => {
    for (const p of SHOTS) {
      for (const picture of picturesOf(p)) {
        const { long, words } = readIn(picture);
        const tops = long.filter(({ parts }) => parts[0]?.tone === "pilot");
        const first = Math.min(...tops.map(({ parts }) => parts[0]?.box.top ?? 0));
        for (const { box, tone } of tops.flatMap(({ parts }) => parts)) {
          const over = words.filter(
            ({ letters: [[left], [, low]] }) =>
              left >= box.left && left < box.right && low < first && low > first - 4,
          );
          expect(over.map((one) => one.words)).toEqual([tone]);
        }
        for (const { parts } of tops.filter((row) => row.parts.length === 2)) {
          const [pilot, value] = parts;
          const names = words.filter(
            ({ letters: [[left], [, low]] }) =>
              Math.abs(left - (pilot?.box.left ?? 0)) < 1 && low < first - 4 && low > first - 12,
          );
          expect(names.map((one) => one.words)).toEqual([
            value?.tone === "language" ? "speaks" : "flies",
          ]);
        }
      }
    }
  });

  it("takes a row away with a click, or writes it", () => {
    for (const p of CHOICES) {
      const rows = asText(rowsIn(p.rows).map(readOf));
      for (const picture of picturesOf(p)) {
        const seen = readIn(picture);
        expect(picture.areas).toHaveLength(PAIRS.length);
        picture.areas.forEach(({ key, label, set, corners, pressed }) => {
          const place = seen.tiles.find((tile) => tile.key === key)?.box;
          const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
          expect(Math.min(...xs)).toBeCloseTo(place?.left ?? 0, 6);
          expect(Math.max(...xs)).toBeCloseTo(place?.right ?? 0, 6);
          expect(Math.min(...ys)).toBeCloseTo(place?.top ?? 0, 6);
          expect(Math.max(...ys)).toBeCloseTo(place?.bottom ?? 0, 6);
          const [, verb, language, on] =
            /^(Take away the|Write a) row with (\w+) and (\w+)$/.exec(label) ?? [];
          const row = `${language} ${on}`;
          const has = rows.includes(row);
          expect(verb).toBe(has ? "Take away the" : "Write a");
          expect(asText(rowsIn(Number(set?.rows)).map(readOf))).toEqual(
            has ? rows.filter((other) => other !== row) : sorted([...rows, row]),
          );
          // A pressed area would give all rows back to the film.
          expect(pressed).toBeUndefined();
        });
      }
    }
    for (const p of FILM_AT.filter(({ shot }) => shot < LAST)) {
      expect(picturesOf(p).flatMap(({ areas }) => areas)).toEqual([]);
    }
  });

  it("is in its frame at each moment, with each key once and no text on a text", () => {
    for (const p of [...CHOICES, ...FILM_AT]) {
      const { drawing, tall } = model(p);
      const where = `${p.shot}, ${p.rows}`;
      expect(outsideOf(drawing, 84), where).toEqual([]);
      expect(outsideOf(tall, 40), where).toEqual([]);
      expect([drawing, tall].flatMap(doubleKeys), where).toEqual([]);
      expect([drawing, tall].flatMap(textsOnTexts), where).toEqual([]);
    }
  });

  it("loses no row on the way: a row that is there before and after a motion is there all the time", () => {
    const rowsAt = (shot: number, form: 0 | 1): readonly number[] => {
      const picture = picturesOf({ ...REST, shot })[form] ?? model(REST).drawing;
      const rows = readIn(picture).rows.map((row) => row.replace(`${PILOT} `, ""));
      return NUMBERS.filter((number) => rows.includes(readOf(number).join(" ")));
    };
    for (const p of FILM_AT.filter(({ shot }) => !Number.isInteger(shot))) {
      picturesOf(p).forEach((picture, i) => {
        const form = i === 0 ? 0 : 1;
        const after = rowsAt(Math.ceil(p.shot), form);
        const both = rowsAt(Math.floor(p.shot), form).filter((number) => after.includes(number));
        for (const number of both) {
          for (const half of ["language", "plane"]) {
            const part = picture.surfaces.find(({ key }) => key === `${half} of ${number}`);
            expect(part?.strength, `${half} of ${number} at ${p.shot}`).toBeCloseTo(1, 6);
          }
        }
      });
    }
  });

  it("has no part on a part with another word, also on the way", () => {
    /** The word that belongs to a part. */
    const wordFor = (key: string): string => {
      const [kind = "", of, number] = key.replace(",", "").split(" ");
      const at = Number(number ?? of);
      const pair = PAIRS[at];
      const place = of === "of" ? (kind === "plane" ? pair?.plane : pair?.language) : at;
      return kind === "pilot"
        ? PILOT
        : ((kind === "plane" ? PLANES : LANGUAGES)[place ?? -1] ?? "");
    };
    // 25 moments between each two shots, so also a short time of a motion counts.
    const moments = Array.from({ length: LAST * 25 }, (_, n) => ({ ...REST, shot: n / 25 }));
    for (const p of [...CHOICES, ...moments]) {
      for (const picture of picturesOf(p)) {
        const parts = [...picture.surfaces, ...(picture.moving?.surfaces ?? [])]
          .filter(({ tone, strength }) => tone !== "empty" && strength > 0.15)
          .map(({ key }) => ({ key, word: wordFor(key), box: boxOf(picture, key) }));
        const pairs = parts.flatMap((a, i) => parts.slice(i + 1).map((b) => [a, b] as const));
        const wrong = pairs
          .filter(([a, b]) => a.word !== b.word && liesOn(a.box, b.box))
          .map(([a, b]) => `${a.key} on ${b.key}`);
        expect(wrong, `${p.shot}`).toEqual([]);
      }
    }
  });

  it("goes from one number to the next one, with no number between them", () => {
    for (let n = 0; n < scene.duration * 40; n++) {
      const { shot } = paramsAt(n / 40);
      for (const [i, picture] of picturesOf({ ...REST, shot }).entries()) {
        const number = labelsOf(picture).find(({ key }) => key === "number");
        if (number !== undefined && number.strength > 0.05) {
          const rests = [Math.floor(shot), Math.ceil(shot)].map((at) =>
            textOf(picturesOf({ ...REST, shot: at })[i] ?? picture, "number"),
          );
          expect(rests, `${shot}`).toContain(textOf(picture, "number"));
        }
      }
    }
  });

  it("has no jump and no flash: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      const pictureAt = (t: number) => model(paramsAt(t))[form];
      // An empty place comes under a row that is there, so nobody sees it come.
      const jumps = jumpsOf(pictureAt, scene.duration).filter((jump) => !/-empty /.test(jump));
      expect(jumps).toEqual([]);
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
    const seen = [LAST - 1e-9, LAST].map((shot) =>
      picturesOf({ ...REST, shot }).map((picture) => {
        const { rows, missing, lit, number, word } = readIn(picture);
        return { rows, missing, lit, number, word };
      }),
    );
    expect(seen[0]).toEqual(seen[1]);
  });
});

const ada = (...rows: readonly string[]): string => rows.map((row) => `${PILOT} ${row}`).join();
const IN_TABLE = ["English A320", "Polish A320", "English B737", "Polish B737"];
const FULL = asText(LANGUAGES.flatMap((language) => PLANES.map((plane) => [language, plane])));
const LESSON_ROWS = asText(LESSONS.map(readOf));
const hasRows = (seen: Seen, rows: readonly string[]): boolean =>
  sorted(seen.rows).join() === rows.join();
const counts = (seen: Seen, number: number, word = "rows"): boolean =>
  seen.number === `${number}` && seen.word === word;

/** The film: each sentence, and what must be true when it ends. */
const STORY: readonly (readonly [caption: string, isTrue: (end: Seen) => readonly boolean[]])[] = [
  [
    "Ada flies one plane, the A320.",
    (end) => [
      end.rows.join() === ada("English A320", "Polish A320"),
      end.lit.join() === "A320,A320,Ada,Ada",
    ],
  ],
  ["Ada speaks two languages.", (end) => [end.lit.join() === "Ada,Ada,English,Polish"]],
  [
    "On any plane, Ada can speak both.",
    (end) => [end.lit.join() === "Ada,Ada,English,Polish", end.rows.length === 2],
  ],
  ["Two languages, so two rows.", (end) => [end.bright.length === 2, end.rows.length === 2]],

  [
    "Now Ada flies the B737, too.",
    (end) => [
      end.rows.length === 2,
      // The new row has no language, so it is in two parts.
      end.names.map(({ words }) => words).join() === "Ada,B737",
      // Between them, the place of the language is empty.
      end.tiles.some(
        ({ tone, box }) =>
          tone === "empty" &&
          end.names.filter(({ parts: [part] }) => part && isBeside(part.box, box)).length === 2,
      ),
      end.lit.join() === "Ada,Ada,Ada,B737",
    ],
  ],
  ["Which language goes with it?", (end) => [end.lit.join() === "Ada,Ada,Ada,B737"]],
  ["First, try only English.", (end) => [end.bright.join() === ada("English B737")]],
  [
    "Now Polish is only with the A320.",
    (end) => [
      end.bright.join() === ada("Polish A320"),
      end.rows.filter((row) => row.includes("Polish")).length === 1,
    ],
  ],
  ["But Ada speaks it on any plane.", (end) => [end.lit.join() === "Ada,Ada,Ada,B737,Polish"]],
  ["So the B737 needs Polish, too.", (end) => [end.bright.join() === ada("Polish B737")]],
  [
    "One new plane, two new rows.",
    (end) => [end.bright.join() === ada("English B737", "Polish B737"), end.rows.length === 4],
  ],

  ["Put the planes on top.", (end) => [hasRows(end, sorted(IN_TABLE)), end.names.length === 5]],
  ["A full place is one row.", (end) => [counts(end, 4), end.places === 4, end.open === 0]],
  [
    "Ada learns Danish: two new places.",
    (end) => [end.open === 2, end.lit.join() === "Ada,Danish", counts(end, 4)],
  ],
  [
    "Danish needs a row for each plane.",
    (end) => [end.bright.join() === "Danish A320,Danish B737", counts(end, 6), end.open === 0],
  ],
  [
    "The ATR opens three new places.",
    (end) => [end.open === 3, end.lit.join() === "Ada,ATR", counts(end, 6)],
  ],
  [
    "Again, each language needs a row.",
    (end) => [end.bright.join() === "English ATR,Polish ATR,Danish ATR", counts(end, 9)],
  ],
  [
    "3 + 3 facts, but 3 × 3 rows.",
    (end) => [hasRows(end, FULL), end.names.length === 1 + 3 + 3, counts(end, 9)],
  ],

  [
    "Give each list its own table.",
    (end) => [
      sorted(end.rows).join() ===
        sorted([...LANGUAGES, ...PLANES].map((value) => `${PILOT} ${value}`)).join(),
    ],
  ],
  ["Now 3 + 3 rows are enough.", (end) => [counts(end, 6), end.rows.length === 6]],
  [
    "The ATR is one row, not three.",
    (end) => [
      end.bright.join() === ada("ATR"),
      end.rows.filter((row) => /ATR/.test(row)).length === 1,
    ],
  ],
  ["Both are in fourth normal form.", (end) => [end.rows.length === 6, end.bright.length === 6]],
  ["A join gives each pair again.", (end) => [hasRows(end, FULL), end.missing.length === 0]],
  ["The same rows, so nothing is lost.", (end) => [hasRows(end, FULL), counts(end, 9)]],

  ["Another table: Ada gives lessons.", (end) => [hasRows(end, LESSON_ROWS), end.open === 6]],
  [
    "On the A320, only in English.",
    (end) => [
      end.bright.join() === "English A320",
      end.rows.filter((row) => row.includes("A320")).length === 1,
    ],
  ],
  ["Empty: Ada gives no such lesson.", (end) => [end.open === 6, end.missing.length === 0]],
  ["Cut this table, and join it again.", (end) => [hasRows(end, FULL)]],
  [
    "The join adds 6 false rows.",
    (end) => [
      hasRows(end, LESSON_ROWS),
      sorted([...end.missing, ...end.rows]).join() === FULL.join(),
      counts(end, 6, "false rows"),
    ],
  ],
  ["So keep the lessons in one table.", (end) => [hasRows(end, LESSON_ROWS)]],
  ["Click until a join adds no row.", (end) => [counts(end, 6, "false rows")]],
];

describe("the words", () => {
  it("are the sentences of the story, and each one is true for its picture", () => {
    const all = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
    expect(all).toEqual(STORY.map(([caption]) => caption));
    const ends = new Map<string, number>();
    for (let n = 0; n < scene.duration * 20; n++) {
      ends.set(scene.frame(n / 20, {}).caption, n / 20);
    }
    for (const [caption, isTrue] of STORY) {
      for (const picture of picturesOf(paramsAt(ends.get(caption) ?? 0))) {
        const seen = readIn(picture);
        const checks = isTrue(seen);
        expect(checks, `${caption} ${seen.rows.join()} | ${seen.lit.join()}`).toEqual(
          checks.map(() => true),
        );
      }
    }
  });

  it("reply to each answer of the person", () => {
    const said = [0, 1, 2, 3].map((guess) =>
      captionsOf(scene, "second", guess === 0 ? {} : { guess }).find((words) =>
        /First|You said/.test(words),
      ),
    );
    expect(said).toEqual([
      "First, try only English.",
      "You said English. Let us try it.",
      "You said Polish. Try only English.",
      "You said both. Try only English.",
    ]);
    const control = scene.controls.find(({ key }) => key === "guess");
    expect(control !== undefined && "options" in control ? control.options : []).toEqual(GUESSES);
  });

  test.prop([anyRows])("are true for each choice of the person", (numbers) => {
    const { caption } = scene.frame(scene.duration, { rows: maskOf(numbers) });
    const wrong = wrongOf(numbers.map(readOf)).length;
    const isStart = numbers.join() === LESSONS.join();
    const wanted = isStart
      ? "Click until a join adds no row."
      : numbers.length === 0
        ? "No rows, so no false rows."
        : wrong === 0
          ? "Today, a join gives the same rows."
          : `A join adds ${wrong} false ${wrong === 1 ? "row" : "rows"}.`;
    expect(caption).toBe(wanted);
  });

  it("say it for no row, for one row, for a full box, and for one false row", () => {
    const said = [[], [0], NUMBERS, NUMBERS.slice(1), [0, 4]].map(
      (rows) => scene.frame(scene.duration, { rows: maskOf(rows) }).caption,
    );
    expect(said).toEqual([
      "No rows, so no false rows.",
      "Today, a join gives the same rows.",
      "Today, a join gives the same rows.",
      "A join adds 1 false row.",
      "A join adds 2 false rows.",
    ]);
  });
});
