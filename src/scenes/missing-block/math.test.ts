import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Area, type Drawing, type Label, wordsOf as textIn } from "../../math/drawing";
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
import { ANSWERS, type DisksParams, model, RIGHT, type Tone } from "./math";
import {
  answersFor,
  bitOf,
  CHANGED,
  COLUMNS,
  type Column,
  DATA,
  DISKS,
  type Disk,
  EXTRA,
  FIRST,
  flipped,
  isData,
  LATER,
  lostFrom,
  OTHER_PAIR,
  type Prices,
  restOf,
  rowsOf,
  switched,
  VALUES,
  WRONG,
} from "./math/disks";
import { FILM, NOTES, shotOf } from "./math/film";
import { scene } from "./scene";

/** A row as six digits. A computer writes a number in this way, too. */
const digits = (row: number): string => row.toString(2).padStart(6, "0");
/** The number of 1s in a column of some rows of digits. */
const onesIn = (rows: readonly string[], column: Column): number =>
  rows.filter((row) => row[column - 1] === "1").length;
const isEven = (rows: readonly string[]): boolean =>
  COLUMNS.every((column) => onesIn(rows, column) % 2 === 0);
const EVERY_ROW = Array.from({ length: VALUES }, (_, row) => row);

const row = fc.integer({ min: 0, max: VALUES - 1 });
const prices: fc.Arbitrary<Prices> = fc.record({ 1: row, 2: row, 3: row, 4: row });
const column = fc.constantFrom(...COLUMNS);
const disk = fc.constantFrom(...DISKS);
const inOrder = ({ 1: a, 2: b, 3: c, 4: d }: Prices): readonly number[] => [a, b, c, d];

describe("the extra row", () => {
  test.prop([prices])("is what the operator of the machine for this rule gives", (own) => {
    expect(restOf(inOrder(own))).toBe(own[1] ^ own[2] ^ own[3] ^ own[4]);
  });

  test.prop([prices])("is the only row that makes each column even", (own) => {
    const data = inOrder(own).map(digits);
    const fits = EVERY_ROW.filter((one) => isEven([...data, digits(one)]));
    expect(fits).toEqual([rowsOf(own)[EXTRA]]);
  });

  test.prop([prices, disk])("gives back any one lost row by the same rule", (own, lost) => {
    const rows = rowsOf(own);
    const others = DISKS.filter((one) => one !== lost).map((one) => rows[one]);
    expect(restOf(others)).toBe(rows[lost]);
  });

  test.prop([prices, fc.constantFrom(...DATA), column])(
    "changes at the column of a new bit, and nobody has to read the other disks",
    (own, one, at) => {
      const [before, after] = [
        rowsOf(own)[EXTRA],
        rowsOf({ ...own, [one]: flipped(own[one], at) })[EXTRA],
      ];
      const changes = COLUMNS.filter(
        (place) => digits(before)[place - 1] !== digits(after)[place - 1],
      );
      expect(changes).toEqual([at]);
    },
  );

  test.prop([prices, fc.constantFrom(...DATA), row])(
    "follows from its old bits and from the old and the new row of one disk",
    (own, one, now) => {
      const after = rowsOf({ ...own, [one]: now })[EXTRA];
      expect(restOf([rowsOf(own)[EXTRA], own[one], now])).toBe(after);
    },
  );

  test.prop([prices, disk, column])(
    "shows the column of one wrong bit, but not its disk",
    (own, one, at) => {
      const rows = rowsOf(own);
      const wrong = { ...rows, [one]: flipped(rows[one], at) };
      const read = DISKS.map((place) => digits(wrong[place]));
      expect(COLUMNS.filter((place) => onesIn(read, place) % 2 === 1)).toEqual([at]);
      // Another bit on any of the five disks makes the column even again.
      for (const other of DISKS) {
        const fixed = { ...wrong, [other]: flipped(wrong[other], at) };
        expect(isEven(DISKS.map((place) => digits(fixed[place])))).toBe(true);
      }
    },
  );
});

describe("a row of bits", () => {
  test.prop([row, column])("has the digits of its number", (one, at) => {
    expect(`${bitOf(one, at)}`).toBe(digits(one)[at - 1]);
    const other = [...digits(one)]
      .map((digit, i) => (i === at - 1 ? (digit === "1" ? "0" : "1") : digit))
      .join("");
    expect(digits(flipped(one, at))).toBe(other);
  });
});

describe("the number of answers", () => {
  test.prop([prices, fc.shuffledSubarray([...DISKS], { minLength: 2, maxLength: 2 })])(
    "for two lost disks is the number of pairs that agree with the others",
    (own, lost) => {
      const rows = rowsOf(own);
      const others = DISKS.filter((one) => !lost.includes(one)).map((one) => digits(rows[one]));
      const pairs = EVERY_ROW.flatMap((a) =>
        EVERY_ROW.filter((b) => isEven([...others, digits(a), digits(b)])),
      );
      expect(answersFor(2)).toBe(pairs.length);
    },
  );

  it("is the product of the answers of the six columns, for each number of lost disks", () => {
    for (const lost of [0, 1, 2, 3, 4, 5]) {
      for (const others of [0, 1]) {
        // All ways to write the lost bits of a column, and the ways that make the column even.
        const ways = Array.from({ length: 2 ** lost }, (_, n) => n.toString(2));
        const fits = ways.filter(
          (way) => (others + [...way].filter((bit) => bit === "1").length) % 2 === 0,
        );
        if (lost > 0) {
          expect([lost, answersFor(lost)]).toEqual([lost, fits.length ** COLUMNS.length]);
        }
      }
    }
    expect(answersFor(0)).toBe(1);
  });
});

describe("the lost disks", () => {
  test.prop([fc.subarray([...DISKS]), disk])("are one number", (lost, one) => {
    const number = lost.reduce(switched, 0);
    expect(lostFrom(number)).toEqual(lost);
    const other = lost.includes(one) ? lost.filter((place) => place !== one) : [...lost, one];
    expect(lostFrom(switched(number, one))).toEqual([...other].sort((a, b) => a - b));
  });
});

type Picture = Drawing<Tone>;
type Form = "drawing" | "tall";
const FORMS: readonly Form[] = ["drawing", "tall"];
const atTime = (t: number) => scene.frame(t, {}).params as unknown as DisksParams;
/** The scene as it plays, in small steps. */
const EVERY = 0.05;
const PLAYED = Array.from({ length: Math.floor(scene.duration / EVERY) }, (_, i) => {
  const { params, caption } = scene.frame(i * EVERY, {});
  return { t: i * EVERY, caption, params: params as unknown as DisksParams };
});
const FILMED = PLAYED.map(({ params: p }) => model(p));
const TRY = atTime(scene.duration - 0.1);
const at = (shot: string, form: Form = "drawing"): Picture =>
  model({ ...TRY, shot: shotOf(shot) })[form];
/** What a person can set in the last step: any prices, and any lost disks. */
const hands = fc.record({ own: prices, lost: fc.subarray([...DISKS]) }).map(({ own, lost }) => ({
  own,
  lost,
  set: {
    price1: own[1],
    price2: own[2],
    price3: own[3],
    price4: own[4],
    lost: lost.reduce(switched, 0),
  },
}));

const labelOf = (picture: Picture, key: string): Label<Tone> | undefined =>
  labelsOf(picture).find((text) => text.key === key);
/** The middle of a text. The letters of a number are above its baseline. */
const middleOf = ({ at: [x, y], size }: Label<Tone>): readonly [number, number] => [
  x,
  y - 0.33 * size,
];
/** The disk of a text, from its place: the row of bits that is at the same height. */
const diskAt = (picture: Picture, text: Label<Tone>): Disk | undefined =>
  DISKS.find((one) => {
    const row = [`place ${one} 1`, `card place ${one}`].find((key) => strengthOf(picture, key) > 0);
    const [, y] = middleOf(text);
    const { top, bottom } = row === undefined ? { top: 0, bottom: 0 } : boxOf(picture, row);
    return top < y && y < bottom;
  });
/** The column of a text, from its place. */
const columnAt = (picture: Picture, text: Label<Tone>): Column | undefined =>
  COLUMNS.find((one) => {
    const { left, right } = boxOf(picture, `place 1 ${one}`);
    return left < text.at[0] && text.at[0] < right;
  });

/** What a person reads in the picture: a sign for each bit, from its place. "." is an empty place. */
function gridOf(picture: Picture): readonly string[] {
  const signs = DISKS.map(() => COLUMNS.map(() => "."));
  for (const text of labelsOf(picture)) {
    if (/^(number|question) /.test(text.key) && text.strength > 0.5) {
      const [one, place] = [diskAt(picture, text), columnAt(picture, text)];
      const line = one === undefined ? undefined : signs[one - 1];
      if (line === undefined || place === undefined || line[place - 1] !== ".") {
        throw new Error(`"${text.key}" has no own place.`);
      }
      line[place - 1] = textIn(text);
    }
  }
  return signs.map((line) => line.join(""));
}
/** The numbers below the columns, with their words. */
const countsOf = (picture: Picture): readonly string[] =>
  COLUMNS.map((one) => {
    const [number, word] = [labelOf(picture, `count ${one}`), labelOf(picture, `parity ${one}`)];
    if (number === undefined || word === undefined) {
      return "";
    }
    const places = [number, word].map((text) => columnAt(picture, text));
    expect(places).toEqual([one, one]);
    // From the top: the last row, the number, its word.
    const heights = [boxOf(picture, `place ${EXTRA} 1`).bottom, middleOf(number)[1], word.at[1]];
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    return `${textIn(number)} ${textIn(word)}`;
  });
/** The same, from the signs that a person reads. */
const countsFrom = (grid: readonly string[]): readonly string[] =>
  COLUMNS.map((one) => {
    const ones = onesIn(grid, one);
    return `${ones} ${ones % 2 === 1 ? "odd" : "even"}`;
  });

const LOST = "......";
const [ONE, TWO, THREE, FOUR] = ["111100", "011001", "101011", "101000"] as const;
const [EXTRA_ROW, NEW_THREE, NEW_EXTRA] = ["100110", "101110", "100011"] as const;
/** The rows of each shot, as a person reads them. */
const GRIDS: Readonly<Record<string, readonly string[]>> = {
  bits: [ONE, TWO, THREE, FOUR, LOST],
  count: [ONE, TWO, THREE, FOUR, LOST],
  odd: [ONE, TWO, THREE, FOUR, LOST],
  one: [ONE, TWO, THREE, FOUR, "1....."],
  even: [ONE, TWO, THREE, FOUR, "10...."],
  rest: [ONE, TWO, THREE, FOUR, EXTRA_ROW],
  "all even": [ONE, TWO, THREE, FOUR, EXTRA_ROW],
  break: [ONE, LOST, THREE, FOUR, EXTRA_ROW],
  ask: [ONE, "?.....", THREE, FOUR, EXTRA_ROW],
  zero: [ONE, "0.....", THREE, FOUR, EXTRA_ROW],
  next: [ONE, "01....", THREE, FOUR, EXTRA_ROW],
  row: [ONE, TWO, THREE, FOUR, EXTRA_ROW],
  back: [ONE, TWO, THREE, FOUR, EXTRA_ROW],
  "extra breaks": [ONE, TWO, THREE, FOUR, LOST],
  "extra back": [ONE, TWO, THREE, FOUR, EXTRA_ROW],
  parity: [ONE, TWO, THREE, FOUR, EXTRA_ROW],
  price: [ONE, TWO, NEW_THREE, FOUR, EXTRA_ROW],
  follow: [ONE, TWO, NEW_THREE, FOUR, NEW_EXTRA],
  reads: [ONE, TWO, NEW_THREE, FOUR, NEW_EXTRA],
  turns: [ONE, TWO, NEW_THREE, FOUR, NEW_EXTRA],
  two: [ONE, LOST, NEW_THREE, LOST, NEW_EXTRA],
  pair: [ONE, TWO, NEW_THREE, FOUR, NEW_EXTRA],
  "other pair": [ONE, "011110", NEW_THREE, "101111", NEW_EXTRA],
  unknown: [ONE, "??????", NEW_THREE, "??????", NEW_EXTRA],
  six: [ONE, "??????", NEW_THREE, "??????", NEW_EXTRA],
  "all work": [ONE, TWO, NEW_THREE, FOUR, NEW_EXTRA],
  wrong: ["111000", TWO, NEW_THREE, FOUR, NEW_EXTRA],
  error: ["111000", TWO, NEW_THREE, FOUR, NEW_EXTRA],
  which: ["111000", TWO, NEW_THREE, FOUR, NEW_EXTRA],
  "shows itself": ["111000", TWO, NEW_THREE, FOUR, NEW_EXTRA],
  own: [ONE, TWO, NEW_THREE, FOUR, NEW_EXTRA],
};
const CARDS = ["prices", "lost", "enough"];
const wordsAt = (picture: Picture, key: string): string | undefined => {
  const text = labelOf(picture, key);
  return text === undefined || text.strength < 0.5 ? undefined : textIn(text);
};

/** The words about a disk, which must be at its row. */
const saidAt = (picture: Picture, one: Disk): string | undefined => {
  const text = labelOf(picture, `status ${one}`);
  return text !== undefined && diskAt(picture, text) !== one
    ? "at another disk"
    : wordsAt(picture, `status ${one}`);
};
/** The color of a text at rest. */
const colorOf = (picture: Picture, key: string) =>
  labelOf(picture, key)?.parts.map(({ tone }) => tone)[0];

describe("the picture", () => {
  it("has the rows of the story in each shot, and below them the number of 1s", () => {
    expect([...CARDS, ...Object.keys(GRIDS)]).toEqual(FILM.names);
    for (const [shot, grid] of Object.entries(GRIDS)) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        expect([shot, gridOf(picture)]).toEqual([shot, grid]);
        const counts = shot === "bits" ? COLUMNS.map(() => "") : countsFrom(grid);
        expect([shot, countsOf(picture)]).toEqual([shot, counts]);
        const name = shot === "bits" ? undefined : "number of 1s";
        expect([shot, wordsAt(picture, "counts")]).toEqual([shot, name]);
      }
    }
  });

  it("has a price on each disk before the bits come, and beside its row after that", () => {
    for (const form of FORMS) {
      for (const shot of FILM.names) {
        const picture = at(shot, form);
        const isCard = CARDS.includes(shot);
        const shown = DISKS.map((one) => wordsAt(picture, `${isCard ? "card " : ""}price ${one}`));
        const grid = GRIDS[shot];
        const expected = DISKS.map((one) => {
          const digitsOf = grid?.[one - 1] ?? "";
          if (isCard) {
            const gone = (shot === "lost" && one === 2) || one === EXTRA;
            return gone ? undefined : `${{ ...FIRST, [EXTRA]: 0 }[one]}`;
          }
          if (one === EXTRA || !/^[01]+$/.test(digitsOf)) {
            return undefined;
          }
          const guess = ["pair", "other pair"].includes(shot) && (one === 2 || one === 4);
          return `${Number.parseInt(digitsOf, 2)}${guess ? "?" : ""}`;
        });
        expect([shot, shown]).toEqual([shot, expected]);
        for (const one of DATA) {
          // The price is at one place only.
          expect(labelOf(picture, `${isCard ? "" : "card "}price ${one}`)).toBe(undefined);
          const text = labelOf(picture, `${isCard ? "card " : ""}price ${one}`);
          expect(text === undefined || diskAt(picture, text) === one).toBe(true);
        }
      }
    }
  });

  it("has rows and columns with the same way between them, and with space", () => {
    for (const form of FORMS) {
      const picture = at("own", form);
      const cells = DISKS.map((one) => boxOf(picture, `place ${one} 1`));
      const lanes = COLUMNS.map((one) => boxOf(picture, `place 1 ${one}`));
      const down = cells.slice(1).map(({ top }, i) => top - (cells[i]?.top ?? 0));
      const right = lanes.slice(1).map(({ left }, i) => left - (lanes[i]?.left ?? 0));
      const [cell] = cells;
      for (const step of down) {
        expect(step).toBeCloseTo(down[0] ?? 0, 6);
        expect(step).toBeGreaterThan((cell?.bottom ?? 0) - (cell?.top ?? 0) + 1);
      }
      for (const step of right) {
        expect(step).toBeCloseTo(right[0] ?? 0, 6);
        expect(step).toBeGreaterThan((cell?.right ?? 0) - (cell?.left ?? 0) + 0.5);
      }
    }
  });

  it("has a bit with its value from the start, when it comes or goes", () => {
    const [from, to] = [shotOf("bits"), shotOf("own")];
    for (let shot = from; shot < to; shot += 0.05) {
      const { cells } = FILM.at(shot);
      const partly = DISKS.flatMap((one) => cells[one]).filter(
        ({ there }) => there > 0 && there < 1,
      );
      expect(partly.every(({ value }) => value === 0 || value === 1)).toBe(true);
    }
  });

  it("has the name of each disk at its row", () => {
    for (const form of FORMS) {
      const picture = at("own", form);
      const names = DISKS.map((one) => {
        const text = labelOf(picture, `name ${one}`);
        return text && diskAt(picture, text) === one ? textIn(text) : undefined;
      });
      expect(names).toEqual(["disk 1", "disk 2", "disk 3", "disk 4", "extra disk"]);
    }
  });

  it("has the bright color for a 1 and the quiet one for a 0", () => {
    for (const [shot, grid] of Object.entries(GRIDS)) {
      if (shot === "reads" || shot === "turns") {
        continue;
      }
      for (const form of FORMS) {
        for (const one of DISKS) {
          for (const place of COLUMNS) {
            const sign = grid[one - 1]?.[place - 1];
            const cells = at(shot, form).surfaces.filter(({ key }) =>
              [`bit ${one} ${place}`, `found ${one} ${place}`].includes(key),
            );
            const isFound = cells.some(({ key }) => key.startsWith("found"));
            const tone = isFound
              ? sign === "1"
                ? "answer"
                : "empty"
              : isData(one)
                ? "data"
                : "extra";
            const light = sign === "1" || isFound ? 1 : 0;
            const expected = sign === "1" || sign === "0" ? [[tone, light, 1]] : [];
            expect([shot, cells.map((cell) => [cell.tone, cell.light, cell.strength])]).toEqual([
              shot,
              expected,
            ]);
          }
        }
      }
    }
  });

  it("has the color of the answer only for a row that comes from the others", () => {
    const made: Readonly<Record<string, Disk>> = { zero: 2, next: 2, row: 2, back: 2 };
    for (const shot of FILM.names) {
      const own = made[shot] ?? (shot === "extra back" ? EXTRA : undefined);
      for (const form of FORMS) {
        const found = at(shot, form).surfaces.filter(({ key }) => key.startsWith("found"));
        const disks = [...new Set(found.map(({ key }) => Number(key.split(" ")[1])))];
        expect([shot, disks]).toEqual([shot, own === undefined ? [] : [own]]);
        const cream = at(shot, form).surfaces.filter(({ tone }) => tone === "answer");
        expect(cream.every(({ key }) => found.some((cell) => cell.key === key))).toBe(true);
      }
    }
  });

  it("has dark numbers on the bright bits, and light numbers on the quiet ones", () => {
    for (const [shot, grid] of Object.entries(GRIDS)) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const found = new Set(
          picture.surfaces.flatMap(({ key }) => (key.startsWith("found") ? [key.slice(6)] : [])),
        );
        for (const one of DISKS) {
          for (const place of COLUMNS) {
            const key = `${one} ${place}`;
            const sign = grid[one - 1]?.[place - 1];
            const isDim = ["reads", "turns"].includes(shot) && [1, 2, 4].includes(one);
            const expected = {
              ".": undefined,
              "?": undefined,
              "1": isDim ? "text" : "dark",
              "0": found.has(key) ? "answer" : "text",
            }[sign ?? "."];
            const own = colorOf(picture, `number ${key}`);
            expect([shot, key, own]).toEqual([shot, key, expected]);
          }
        }
      }
    }
  });

  it("has the price that comes back in the color of the answer", () => {
    for (const form of FORMS) {
      const colors = (shot: string) => DATA.map((one) => colorOf(at(shot, form), `price ${one}`));
      expect(colors("bits")).toEqual(["text", "text", "text", "text"]);
      expect(colors("back")).toEqual(["text", "answer", "text", "text"]);
      expect(colors("reads")).toEqual(["muted", "muted", "text", "muted"]);
    }
  });

  it("has a quiet name at a broken disk", () => {
    for (const shot of FILM.names.filter((name) => !["reads", "turns"].includes(name))) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const quiet = DISKS.filter((one) => colorOf(picture, `name ${one}`) === "muted");
        const broken = DISKS.filter((one) => saidAt(picture, one) === "broken");
        expect([shot, quiet]).toEqual([shot, broken]);
      }
    }
  });

  it("has a bright number below an odd column, and below the column that a caption names", () => {
    for (const shot of Object.keys(GRIDS)) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const band = picture.surfaces.find(({ tone }) => tone === "column");
        const behind = band === undefined ? undefined : boxOf(picture, band.key);
        for (const one of COLUMNS) {
          const [number, word] = [
            labelOf(picture, `count ${one}`),
            labelOf(picture, `parity ${one}`),
          ];
          if (number === undefined || word === undefined) {
            continue;
          }
          const named = behind !== undefined && isIn(middleOf(number), behind);
          const color = named || textIn(word) === "odd" ? "text" : "muted";
          expect([shot, one, colorOf(picture, number.key), colorOf(picture, word.key)]).toEqual([
            shot,
            one,
            color,
            color,
          ]);
        }
      }
    }
  });

  it("has a card for each price, and an empty place where the price is gone", () => {
    const [full, empty] = [["empty 0 1", "data 1 1"], ["empty 0 1"]];
    const expected: Readonly<Record<string, readonly (readonly string[])[]>> = {
      prices: [full, full, full, full, []],
      lost: [full, empty, full, full, []],
      enough: [full, full, full, full, empty],
    };
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const cards = DISKS.map((one) =>
          at(shot, form)
            .surfaces.filter(({ key }) => [`card place ${one}`, `card ${one}`].includes(key))
            .map(({ tone, light, strength }) => `${tone} ${light} ${strength}`),
        );
        expect([shot, cards]).toEqual([shot, expected[shot] ?? DISKS.map(() => [])]);
      }
    }
  });

  it("has quiet disks where nobody reads them, and all other disks are bright", () => {
    for (const shot of Object.keys(GRIDS)) {
      const quiet = ["reads", "turns"].includes(shot) ? [1, 2, 4] : [];
      for (const form of FORMS) {
        const picture = at(shot, form);
        const dim = DISKS.filter((one) =>
          picture.surfaces.some(
            ({ key, light }) => key.startsWith(`bit ${one} `) && light > 0 && light < 1,
          ),
        );
        expect([shot, dim]).toEqual([shot, quiet]);
      }
    }
    for (const form of FORMS) {
      const words = DISKS.map((one) => saidAt(at("reads", form), one));
      const used = form === "drawing" ? "read, then written" : "read, written";
      expect(words).toEqual(["not read", "not read", used, "not read", used]);
    }
  });

  it('says "broken" at a disk that is lost, and "made again" when its row is complete', () => {
    const said = (shot: string, form: Form) =>
      DISKS.flatMap((one) => {
        const words = saidAt(at(shot, form), one);
        return words === undefined ? [] : [`${one} ${words}`];
      });
    const expected: Readonly<Record<string, readonly string[]>> = {
      lost: ["2 broken"],
      break: ["2 broken"],
      ask: ["2 broken"],
      zero: ["2 broken"],
      next: ["2 broken"],
      row: ["2 made again"],
      back: ["2 made again"],
      "extra breaks": ["5 broken"],
      "extra back": ["5 made again"],
      two: ["2 broken", "4 broken"],
      pair: ["2 broken", "4 broken"],
      "other pair": ["2 broken", "4 broken"],
      unknown: ["2 broken", "4 broken"],
      six: ["2 broken", "4 broken"],
    };
    for (const form of FORMS) {
      for (const shot of FILM.names.filter((name) => !["reads", "turns"].includes(name))) {
        expect([shot, said(shot, form)]).toEqual([shot, expected[shot] ?? []]);
      }
    }
  });

  it("has the band behind the column that a caption names", () => {
    const bands: Readonly<Record<string, Column>> = {
      odd: 1,
      one: 1,
      even: 2,
      ask: 1,
      zero: 1,
      next: 2,
      error: WRONG,
      which: WRONG,
      "shows itself": WRONG,
    };
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        const picture = at(shot, form);
        const own = bands[shot];
        const band = picture.surfaces.filter(({ tone }) => tone === "column");
        expect([shot, band.length]).toEqual([shot, own === undefined ? 0 : 1]);
        if (own !== undefined) {
          const { left, right, top, bottom } = boxOf(picture, band[0]?.key ?? "");
          const inside = COLUMNS.filter((one) => {
            const cell = boxOf(picture, `place 3 ${one}`);
            return left < cell.left && cell.right < right;
          });
          expect([shot, inside]).toEqual([shot, [own]]);
          const word = labelOf(picture, `parity ${own}`)?.at[1] ?? 0;
          expect(top < boxOf(picture, "place 1 1").top && word < bottom).toBe(true);
        }
      }
    }
  });

  it("goes with the band from column to column, and a bit comes only when the band is there", () => {
    for (const [from, to] of [
      ["even", "rest"],
      ["next", "row"],
      ["extra breaks", "extra back"],
    ] as const) {
      for (let k = 0.01; k < 0.99; k += 0.01) {
        const picture = model({ ...TRY, shot: shotOf(from) + k }).drawing;
        const band = picture.surfaces.find(({ tone }) => tone === "column");
        const comes = picture.surfaces.filter(
          ({ key, strength }) => /^(bit|found) /.test(key) && strength > 0.02 && strength < 0.98,
        );
        expect(comes.length).toBeLessThanOrEqual(1);
        if (comes[0] !== undefined && band !== undefined) {
          const [cell, behind] = [boxOf(picture, comes[0].key), boxOf(picture, band.key)];
          expect([to, behind.left < cell.left && cell.right < behind.right]).toEqual([to, true]);
        }
      }
    }
  });

  it("has lines around the bits that change, and around the bits that can be wrong", () => {
    const marksIn = (shot: string, form: Form) => {
      const picture = at(shot, form);
      return picture.lines
        .map(({ points }) => {
          const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
          const inside = DISKS.flatMap((one) =>
            COLUMNS.filter((place) => {
              const cell = boxOf(picture, `place ${one} ${place}`);
              return (
                Math.min(...xs) < cell.left + 0.1 &&
                Math.max(...xs) > cell.right - 0.1 &&
                Math.min(...ys) < cell.top + 0.1 &&
                Math.max(...ys) > cell.bottom - 0.1
              );
            }).map((place) => `${one} ${place}`),
          );
          return inside.join(" and ");
        })
        .sort();
    };
    const newBits = CHANGED.map((one) => `3 ${one}`);
    const extraBits = CHANGED.map((one) => `${EXTRA} ${one}`);
    const expected: Readonly<Record<string, readonly string[]>> = {
      price: newBits,
      follow: [...newBits, ...extraBits],
      reads: [...newBits, ...extraBits],
      wrong: [`1 ${WRONG}`],
      which: DISKS.map((one) => `${one} ${WRONG}`),
    };
    for (const form of FORMS) {
      for (const shot of FILM.names) {
        expect([shot, marksIn(shot, form)]).toEqual([shot, expected[shot] ?? []]);
      }
    }
  });

  test.prop([hands])(
    "makes one lost row again, and has a ? in more of them",
    ({ own, lost, set }) => {
      const rows = rowsOf(own);
      for (const form of FORMS) {
        const picture = model({ ...TRY, ...set })[form];
        const grid = DISKS.map((one) =>
          lost.length > 1 && lost.includes(one) ? "??????" : digits(rows[one]),
        );
        expect(gridOf(picture)).toEqual(grid);
        expect(countsOf(picture)).toEqual(countsFrom(grid));
        const shown = DISKS.map((one) => wordsAt(picture, `price ${one}`));
        expect(shown).toEqual(
          DISKS.map((one) =>
            isData(one) && !(lost.length > 1 && lost.includes(one)) ? `${own[one]}` : undefined,
          ),
        );
        const broken = DISKS.filter((one) => wordsAt(picture, `status ${one}`) === "broken");
        expect(broken).toEqual(lost);
        const found = picture.surfaces.filter(({ key }) => key.startsWith("found"));
        expect(found.length).toBe(lost.length === 1 ? COLUMNS.length : 0);
        expect(found.every(({ key }) => key.startsWith(`found ${lost[0]} `))).toBe(true);
      }
    },
  );

  it("never changes a number while a person can read it", () => {
    for (const form of FORMS) {
      const all = FILMED.map(
        (m) => new Map(labelsOf(m[form]).map((text) => [text.key, text] as const)),
      );
      const sudden = all.slice(1).flatMap((now, i) =>
        [...now].flatMap(([key, text]) => {
          const before = all[i]?.get(key);
          const isSudden =
            before && textIn(before) !== textIn(text) && before.strength + text.strength > 0.6;
          return isSudden ? [`${key} at ${((i + 1) * EVERY).toFixed(2)}`] : [];
        }),
      );
      expect(sudden).toEqual([]);
    }
  });

  it("has the right number below a column as soon as a bit has come", () => {
    for (const [i, { t }] of PLAYED.entries()) {
      const picture = FILMED[i]?.drawing ?? at("own");
      const grid = labelOf(picture, "counts") === undefined ? undefined : gridOf(picture);
      const isStill = picture.surfaces.every(({ key, strength, light }) =>
        /^(bit|found) /.test(key) ? strength === 1 && [0, 0.3, 1].includes(light) : true,
      );
      if (grid !== undefined && isStill) {
        expect([t, countsOf(picture)]).toEqual([t, countsFrom(grid)]);
      }
    }
  });

  it("has the price of a lost row, and its words, only when the last bit comes", () => {
    for (const [from, one] of [
      ["next", 2],
      ["extra breaks", EXTRA],
    ] as const) {
      for (let k = 0.02; k < 1; k += 0.02) {
        const { cells, prices: said, status } = FILM.at(shotOf(from) + k);
        const isLast = (cells[one].at(-1)?.there ?? 0) > 0;
        const isThere = [said[one], status[one]].some(
          ({ text, strength }) => strength > 0 && !["", "broken"].includes(text),
        );
        expect([from, k, isThere && !isLast]).toEqual([from, k, false]);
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

  it("never lets a bit flash", () => {
    expect(
      flashesIn(
        FILMED.map(({ drawing }) => drawing),
        5,
      ),
    ).toEqual([]);
  });

  const expectInOrder = (p: DisksParams) => {
    const { drawing, tall } = model(p);
    expect(outsideOf(drawing, 800 / 9)).toEqual([]);
    expect(outsideOf(tall, 40)).toEqual([]);
    for (const picture of [drawing, tall]) {
      expect(textsOnTexts(picture)).toEqual([]);
      expect(doubleKeys(picture)).toEqual([]);
      expect(notesOnPills(picture, ["place", "bit", "card"])).toEqual([]);
      // The names and the words about a disk are beside its bits, and not on them.
      const first = boxOf(picture, "place 1 1").left;
      const names = labelsOf(picture).filter(({ key }) => /^(name|counts)/.test(key));
      expect(names.length).toBeGreaterThan(0);
      for (const name of names) {
        const [, [right]] = lettersOf(name);
        expect([textIn(name), right < first]).toEqual([textIn(name), true]);
      }
    }
  };

  it("stays inside of its edges, and no text lies on another one, as it plays", () => {
    for (const [i, { params: p }] of PLAYED.entries()) {
      if (i % 3 === 0 && p.shot >= shotOf("bits")) {
        expectInOrder(p);
      }
    }
    for (const shot of CARDS) {
      expect(outsideOf(at(shot), 800 / 9)).toEqual([]);
      expect(outsideOf(at(shot, "tall"), 40)).toEqual([]);
    }
  });

  test.prop([hands])("stays inside of its edges for each choice of the person", ({ set }) => {
    expectInOrder({ ...TRY, ...set });
  });

  test.prop([fc.constantFrom(...PLAYED)])("says the same words in both forms", ({ params: p }) => {
    // On a phone, a note has two lines, and the words about a used disk are shorter.
    const wordsIn = (picture: Picture) =>
      labelsOf(picture)
        .filter(({ strength }) => strength > 0.99)
        .map((text) => textIn(text).replace("read, then written", "read, written"))
        .join(" ");
    expect(wordsIn(model(p).tall)).toBe(wordsIn(model(p).drawing));
  });
});

describe("the click areas", () => {
  const sidesOf = (corners: Area["corners"]) => {
    const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
    return {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
  };

  test.prop([hands])("break a disk, make it work again, or change a bit", ({ own, lost, set }) => {
    for (const form of FORMS) {
      const picture = model({ ...TRY, ...set })[form];
      const areaAt = (key: string): Area | undefined => {
        const box = boxOf(picture, key);
        const middle = [(box.left + box.right) / 2, (box.top + box.bottom) / 2] as const;
        const found = picture.areas.filter(({ corners }) => isIn(middle, sidesOf(corners)));
        expect(found.length).toBeLessThanOrEqual(1);
        return found[0];
      };
      const names = picture.areas.filter(({ set: next }) => "lost" in next);
      expect(names.map(({ set: next }) => lostFrom(next.lost ?? 0))).toEqual(
        DISKS.map((one) => DISKS.filter((other) => (other === one) !== lost.includes(other))),
      );
      for (const one of DISKS) {
        // The name of a disk is in its own area.
        const name = labelsOf(picture).filter(({ key }) => key === `name ${one}`);
        expect(
          name.flatMap(lettersOf).map((end) => isIn(end, sidesOf(names[one - 1]?.corners ?? []))),
        ).toEqual([true, true]);
        for (const place of COLUMNS) {
          const area = areaAt(`place ${one} ${place}`);
          if (lost.includes(one) || !isData(one)) {
            expect(area).toBe(names[one - 1]);
          } else {
            const next = own[one] ^ (2 ** (6 - place));
            expect(area?.set).toEqual({ [`price${one}`]: next });
            expect(area?.label).toBe(`Disk ${one}: change bit ${place}. The price is then ${next}`);
          }
        }
      }
      expect(names.map(({ label }) => label)).toEqual(
        DISKS.map((one) => {
          const name = one === EXTRA ? "The extra disk" : `Disk ${one}`;
          return lost.includes(one) ? `${name} works again` : `${name} breaks`;
        }),
      );
      const labels = picture.areas.map(({ label }) => label);
      expect(new Set(labels).size).toBe(labels.length);
    }
  });

  it("are there only in the last step", () => {
    for (const shot of FILM.names) {
      for (const form of FORMS) {
        expect(at(shot, form).areas.length > 0).toBe(shot === "own");
      }
    }
  });
});

describe("the words", () => {
  /** The last moment of each caption. */
  const last = new Map(PLAYED.map(({ caption, t }) => [caption, t] as const));
  const [first, later] = [rowsOf(FIRST), rowsOf(LATER)];
  const four = inOrder(FIRST).map(digits);

  it("tell the story of the four prices, sentence after sentence", () => {
    const [ones, afterOne] = [onesIn(four, 1), onesIn([...four, digits(first[EXTRA])], 1)];
    expect([ones, afterOne, onesIn(four, 2)]).toEqual([3, 4, 2]);
    const others = [first[1], first[3], first[4], first[EXTRA]].map(digits);
    expect([onesIn(others, 1), onesIn(others, 2) % 2]).toEqual([4, 1]);
    const lines = `Four disks, and a price on each.
      Disk 2 breaks. The ${FIRST[2]} is gone.
      Start again, with one extra disk.
      A price is a row of bits.
      Count the 1s in each column.
      Column 1 has three 1s: odd.
      An extra ${bitOf(first[EXTRA], 1)} makes it even.
      Column 2 is even: an extra ${bitOf(first[EXTRA], 2)}.
      The same in each column.
      Now all six columns are even.
      Now disk 2 breaks.
      Which bit was in column 1?
      A ${bitOf(first[2], 1)}: the four 1s are even.
      The next column is odd: a ${bitOf(first[2], 2)}.
      The same rule fills the whole row.
      ${restOf([first[1], first[3], first[4], first[EXTRA]])} is back.
      Any row follows from the others.
      The extra bits are called parity.
      Disk 3 gets a new price: ${LATER[3]}.
      Two new bits: two odd columns.
      So two extra bits change, too.
      Nobody has to read the others.
      Each change needs the extra disk.
      Now two disks break.
      ${LATER[2]} and ${LATER[4]} fit. All are even.
      ${OTHER_PAIR[2]} and ${OTHER_PAIR[4]} fit as well.
      ${answersFor(2)} pairs fit. Nobody can know.
      RAID 6 adds a second extra row.
      All five disks work again.
      A bit of disk 1 goes wrong.
      Column ${WRONG} is odd: an error.
      But which of the five is wrong?
      A broken disk shows itself.
      Break a disk, or change a bit.`;
    expect([...last.keys()]).toEqual(lines.split("\n").map((line) => line.trim()));
  });

  it("come with their picture", () => {
    const shots = new Map(
      [...last].map(([caption, t]) => [FILM.names[Math.round(atTime(t).shot)], caption]),
    );
    // These shots are in the middle of a caption.
    const inside = ["extra breaks"];
    expect([...shots.keys()]).toEqual(FILM.names.filter((name) => !inside.includes(name)));
  });

  it("have two new bits in two columns", () => {
    expect(CHANGED.length).toBe(2);
    const isNew = (one: Disk) =>
      COLUMNS.filter((place) => bitOf(first[one], place) !== bitOf(later[one], place));
    expect([isNew(3), isNew(EXTRA)]).toEqual([CHANGED, CHANGED]);
  });

  it("have a second pair that fits", () => {
    const rows = DISKS.map((one) => digits({ ...later, ...OTHER_PAIR }[one]));
    expect(isEven(rows)).toBe(true);
    expect([OTHER_PAIR[2] === LATER[2], OTHER_PAIR[4] === LATER[4]]).toEqual([false, false]);
  });

  it("have a question that most of the other bits answer wrongly", () => {
    const others = [first[1], first[3], first[4], first[EXTRA]].map((one) => bitOf(one, 1));
    expect(others).toEqual([1, 1, 1, 1]);
    expect(RIGHT).toBe(0);
    expect(ANSWERS).toEqual(["0", "1"]);
    // The person sees the question before the bit.
    for (const [i, { caption }] of PLAYED.entries()) {
      if (caption === "Which bit was in column 1?") {
        expect(gridOf(FILMED[i]?.drawing ?? at("ask"))[1]).toMatch(/^[.?]\.{5}$/);
      }
    }
  });

  it("answer the person", () => {
    const t = last.get("A 0: the four 1s are even.") ?? 0;
    const said = [{}, { says: 1 }, { says: 2 }].map((set) => scene.frame(t, set).caption);
    expect(said).toEqual([
      "A 0: the four 1s are even.",
      "Yes, a 0: the four 1s are even.",
      "No, a 0: the four 1s are even.",
    ]);
  });

  test.prop([hands])("say what the person has done", ({ own, lost, set }) => {
    const { caption } = scene.frame(scene.duration - 0.1, set);
    const isOld = inOrder(own).join() === inOrder(LATER).join();
    const [only] = lost;
    if (lost.length === 0) {
      expect(caption).toBe(
        isOld ? "Break a disk, or change a bit." : "The extra row follows the change.",
      );
    } else if (lost.length === 1 && only !== undefined) {
      expect(caption).toBe(
        isData(only) ? `The other four give ${own[only]} back.` : "The prices give the extra row.",
      );
    } else if (lost.length === DISKS.length) {
      expect(caption).toBe("All five are lost: nothing is left.");
    } else {
      const answers = { 2: "64", 3: "4,096", 4: "262,144" }[lost.length];
      expect(caption).toBe(`${lost.length} are lost: ${answers} answers fit.`);
    }
    const note = labelsOf(model({ ...TRY, ...set }).drawing)
      .filter(({ key }) => key.startsWith("note"))
      .map(textIn);
    expect(note).toEqual([
      lost.length === 0
        ? isOld
          ? "Click the name of a disk: it breaks. Click a bit: it changes."
          : "One new bit makes its column odd. So the extra bit changes, too."
        : lost.length === 1
          ? "Only this row makes all columns even."
          : lost.length < DISKS.length
            ? "In each column, the others only say if the number of lost 1s is odd or even."
            : "Click the name of a disk: it works again.",
    ]);
  });

  it("have each note at its caption", () => {
    const told = PLAYED.flatMap(({ caption, params: p }, i) => {
      const isAtRest = PLAYED[i + 1]?.params.shot === p.shot;
      const shown = Object.entries(FILM.at(p.shot).now.notes).flatMap(([id, k]) =>
        k === 1 ? [id] : [],
      );
      return isAtRest ? shown.map((id) => `${caption} ${id}`) : [];
    });
    expect([...new Set(told)]).toEqual([
      "Disk 2 breaks. The 25 is gone. lost",
      "Start again, with one extra disk. copies",
      "A price is a row of bits. bits",
      "Now all six columns are even. copy",
      "Now disk 2 breaks. works",
      "Which bit was in column 1? works",
      "A 0: the four 1s are even. even",
      "The next column is odd: a 1. even",
      "25 is back. repair",
      "Any row follows from the others. any",
      "The extra bits are called parity. name",
      "Nobody has to read the others. reads",
      "Each change needs the extra disk. turns",
      "64 pairs fit. Nobody can know. pairs",
      "RAID 6 adds a second extra row. six",
      "But which of the five is wrong? column",
      "A broken disk shows itself. place",
      "Break a disk, or change a bit. own",
    ]);
  });

  it("have notes that agree with the rows", () => {
    // "No other disk has this price", and the extra row is no copy.
    for (const rows of [first, later]) {
      expect(new Set(Object.values(rows)).size).toBe(DISKS.length);
    }
    expect(NOTES.bits.join(" ")).toBe(
      "Here, a row has six bits. A row on a real disk has thousands.",
    );
    expect(COLUMNS.length).toBe(6);
    expect(NOTES.copies.join(" ")).toContain("four prices would need four more disks.");
    expect(DATA.length).toBe(4);
    // RAID 5 has one extra row in turns, and RAID 6 has two of them.
    expect(NOTES.turns.join(" ")).toContain("in RAID 5, each disk has the extra row for some");
    expect(NOTES.six.join(" ")).toContain("any two lost disks can come back");
    expect(NOTES.pairs.join(" ")).toBe(
      `In each column, two answers fit: ${COLUMNS.map(() => 2).join(" × ")} = ${answersFor(2)} pairs.`,
    );
  });

  it("speak about a wrong bit that the picture has", () => {
    const wrong = ["all work", "wrong"].map((shot) => gridOf(at(shot)));
    const differs = DISKS.flatMap((one) =>
      COLUMNS.filter(
        (place) => wrong[0]?.[one - 1]?.[place - 1] !== wrong[1]?.[one - 1]?.[place - 1],
      ).map((place) => [one, place]),
    );
    expect(differs).toEqual([[1, WRONG]]);
    expect(strengthOf(at("wrong"), "bit 1 4")).toBe(1);
    expect(textOf(at("wrong"), "parity 4")).toBe("odd");
  });
});
