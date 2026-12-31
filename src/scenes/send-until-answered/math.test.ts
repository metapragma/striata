import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { type Drawing, edgesOf, type Label } from "../../math/drawing";
import { expectClose } from "../../test/approx";
import { captionsOf, restsOf } from "../../test/film";
import {
  boxOf,
  doubleKeys,
  isIn,
  jumpsOf,
  labelsOf,
  lettersOf,
  outsideOf,
  textOf,
  textsOnTexts,
} from "../../test/picture";
import { model, type SendParams } from "./math";
import { type Bank, bankAfter, PASTS, receive, UNPAID, WAYS, type Way } from "./math/bank";
import {
  FILM,
  HEADS,
  NOTES,
  ownShot,
  ROWS,
  type Row,
  SIDES,
  type Side,
  shotOf,
  TRIPS,
  type Trip,
} from "./math/film";
import { scene } from "./scene";
import { tones } from "./symbols";

/** The work of Bo's bank as a list. What is in one item is written together. */
const LISTS = {
  "no number": [["add"], ["answer"]],
  "10 first": [["add"], ["note"], ["answer"]],
  "7 first": [["note"], ["add"], ["answer"]],
  "one step": [["add", "note"], ["answer"]],
  // No way of the scene. The fifth step shows what goes wrong with it.
  "answer first": [["answer"], ["add", "note"]],
} as const satisfies Record<Way | "answer first", readonly (readonly string[])[]>;

/**
 * One payment as a list of tries. A try is cut after so many items of the list, and what was written
 * before the cut stays. The ledger has one entry for each time that 10 was added. With `stops`, Ada's
 * bank does not send again after an answer. Without it, all answers are lost.
 */
function run(way: keyof typeof LISTS, tries: readonly number[], stops = false) {
  const ledger: number[] = [];
  const notes = new Set<number>();
  let isAnswered = false;
  for (const items of tries) {
    if (stops && isAnswered) {
      break;
    }
    if (notes.has(7)) {
      isAnswered ||= items > 0;
      continue;
    }
    for (const item of LISTS[way].slice(0, items)) {
      for (const work of item as readonly string[]) {
        if (work === "add") {
          ledger.push(10);
        } else if (work === "note") {
          notes.add(7);
        } else {
          isAnswered = true;
        }
      }
    }
  }
  return { bo: 20 + ledger.reduce((sum, ten) => sum + ten, 0), knows: notes.has(7), isAnswered };
}
const FULL = 3;
/** How far the first try comes in each past. In the last one, all is written, and the answer is lost. */
const cutIn = (past: (typeof PASTS)[number], way: Way): number => {
  const writes = LISTS[way].length - 1;
  return { "message lost": 0, "bank failed": writes - 1, "answer lost": writes }[past];
};

describe("Bo's bank", () => {
  it("has what a list of tries gives, for each way, each past and each number of copies", () => {
    for (const way of WAYS) {
      for (const past of PASTS) {
        for (const copies of [0, 1, 2, 3]) {
          const { bo, knows } = run(way, [cutIn(past, way), ...Array(copies).fill(FULL)]);
          expect(bankAfter(past, way, copies), `${way}, ${past}, ${copies}`).toEqual({ bo, knows });
        }
      }
    }
  });

  it("is right in all three pasts only with one step", () => {
    const right = WAYS.filter((way) => PASTS.every((past) => bankAfter(past, way, 1).bo === 30));
    expect(right).toEqual(["one step"]);
    // To stop without an answer is not right in all pasts, whatever the bank does.
    for (const way of WAYS) {
      expect(new Set(PASTS.map((past) => bankAfter(past, way, 0).bo)).size).toBe(2);
    }
  });

  it("must answer after its step: if it fails between the two, an early answer loses the 10", () => {
    // The bank fails after the first item. Then the message comes again if there was no answer.
    const early = run("answer first", [1, FULL], true);
    const late = run("one step", [1, FULL], true);
    expect(early).toEqual({ bo: 20, knows: false, isAnswered: true });
    expect(late).toEqual({ bo: 30, knows: true, isAnswered: true });
    const boIn = (name: string) =>
      [0, 1].map((row) => bankIn(at(name).drawing, row as Row, "bo").money);
    expect(boIn("both fail")).toEqual([early.bo, run("one step", [1]).bo]);
    expect(boIn("again below")).toEqual([early.bo, late.bo]);
    // Only with an answer is the number gone at Ada's bank.
    const keeps = (name: string) =>
      [0, 1].map((row) => bankIn(at(name).drawing, row as Row, "ada").number === "7");
    expect(keeps("both fail")).toEqual([false, true]);
    expect(keeps("again below")).toEqual([false, true]);
  });

  test.prop([fc.array(fc.constantFrom("lost", "fails", "comes"), { maxLength: 8 })])(
    "counts a message one time with one step, in each order of losses and failures",
    (events) => {
      const banks = Object.fromEntries(
        WAYS.map((way) => {
          let bank: Bank = UNPAID;
          for (const event of events) {
            bank = event === "lost" ? bank : receive(bank, way, event === "fails");
          }
          return [way, bank];
        }),
      ) as Record<Way, Bank>;
      const came = events.filter((event) => event === "comes").length;
      const reached = events.filter((event) => event !== "lost");
      expect(banks["one step"]).toEqual({ bo: came > 0 ? 30 : 20, knows: came > 0 });
      expect(banks["no number"].bo).toBe(20 + 10 * came);
      // Each failure before the first good try leaves one more 10 there.
      const failed = reached.indexOf("comes") < 0 ? reached.length : reached.indexOf("comes");
      expect(banks["10 first"].bo).toBe(20 + 10 * (failed + (came > 0 ? 1 : 0)));
      expect(banks["7 first"].bo).toBe(reached[0] === "comes" ? 30 : 20);
    },
  );
});

/** The person starts with one step, the right way. */
const REST: SendParams = { shot: 0, send: 0, way: WAYS.indexOf("one step"), copies: 0 };
const at = (shot: string) => model({ ...REST, shot: shotOf(shot) });
const picturesOf = (p: SendParams): readonly Drawing<string>[] => {
  const { drawing, tall } = model(p);
  return [drawing, tall];
};
const FREE = shotOf("free");
/** Each choice of the person in the last step. */
const CHOICES: readonly SendParams[] = WAYS.flatMap((_, way) =>
  [0, 1, 2, 3].map((copies) => ({ ...REST, shot: FREE, way, copies })),
);
const SHOTS: readonly SendParams[] = FILM.names.map((_, shot) => ({ ...REST, shot }));

/** The shots with the money together in both rows. */
const WITH_SUMS: readonly string[] = [
  "stop",
  "added again",
  "known below",
  "answers too",
  "stops now",
  "both wrong",
  "both right",
  "again below",
];

const surface = ({ surfaces }: Drawing<string>, key: string) =>
  surfaces.find((one) => one.key === key);
const wordIn = (picture: Drawing<string>, start: string): string | undefined => {
  const found = labelsOf(picture).filter(({ key }) => key.startsWith(start));
  expect(found.length, start).toBeLessThan(2);
  return found[0] === undefined ? undefined : textOf(picture, found[0].key);
};
const rowsIn = (picture: Drawing<string>): readonly Row[] =>
  ROWS.filter((row) => surface(picture, `bank ${row} ada`) !== undefined);
/** What a bank has in the picture. A bank below the cover has no words. */
const bankIn = (picture: Drawing<string>, row: Row, side: Side) => {
  const money = labelsOf(picture)
    .filter(({ key }) => new RegExp(`^${side} ${row} \\d+$`).test(key))
    .map(({ key }) => Number(textOf(picture, key)));
  expect(money.length).toBeLessThan(2);
  const number = textOf(picture, `${side} ${row} number`);
  const name = textOf(picture, `${side} ${row} person`);
  expect(name).toBe(money.length === 0 ? undefined : { ada: "Ada", bo: "Bo" }[side]);
  // A number has a box, and a box has a number.
  expect(surface(picture, `number ${row} ${side}`) !== undefined).toBe(number !== undefined);
  return { money: money[0], number, note: wordIn(picture, `note ${row} ${side}`) };
};
const isBright = (picture: Drawing<string>, key: string): boolean => {
  const light = surface(picture, key)?.light;
  expect([0, 1], key).toContain(light);
  return light === 1;
};
/** Where a message or an answer is, if a person can see it. */
const wayIn = (picture: Drawing<string>, name: Trip, row: Row) => {
  const words = labelsOf(picture).filter(({ key }) => key.startsWith(`${name} ${row} `));
  if (words.length === 0) {
    return undefined;
  }
  const keys = picture.surfaces.filter(({ key }) => key.startsWith(`${name} ${row} `));
  const boxes = keys.map(({ key }) => boxOf(picture, key));
  const [left, right] = [
    Math.min(...boxes.map((box) => box.left)),
    Math.max(...boxes.map((box) => box.right)),
  ];
  const [ada, bo] = SIDES.map((side) => boxOf(picture, `bank ${row} ${side}`));
  const [before, after] = [left - (ada?.right ?? 0), (bo?.left ?? 0) - right];
  const place = Math.abs(before - after) < 1e-6 ? "middle" : before < after ? "at Ada" : "at Bo";
  return {
    words: words.map(({ key }) => textOf(picture, key)),
    place,
    isLost: !isBright(picture, keys[0]?.key ?? ""),
  };
};

/** The words that are not completely on their box. */
const besideTheirBox = (picture: Drawing<string>): readonly string[] =>
  labelsOf(picture)
    .filter(({ strength }) => strength > 0.5)
    .flatMap((text) => {
      const [first, row, name] = text.key.split(" ");
      const box = {
        ada: `${name === "number" ? "number" : "money"} ${row} ada`,
        bo: `${name === "number" ? "number" : "money"} ${row} bo`,
        message: `message ${row} ${name}`,
        answer: `answer ${row} all`,
      }[first ?? ""];
      if (box === undefined) {
        return [];
      }
      return lettersOf(text).every((corner) => isIn(corner, boxOf(picture, box))) ? [] : [text.key];
    });

describe("the picture", () => {
  it("has each word of a bank and of a message on its box", () => {
    for (const p of [...CHOICES, ...SHOTS]) {
      expect(picturesOf(p).flatMap(besideTheirBox), JSON.stringify(p)).toEqual([]);
    }
  });

  it("adds the money of the two banks, and makes only the right sum cream", () => {
    let seen = 0;
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        const rows = rowsIn(picture);
        for (const row of rows) {
          const words = wordIn(picture, rows.length === 1 ? "alone" : `sum ${row}`);
          if (words === undefined) {
            continue;
          }
          seen++;
          const [ada, bo] = SIDES.map((side) => bankIn(picture, row, side).money ?? 0);
          const sum = (ada ?? 0) + (bo ?? 0);
          expect(words).toBe(rows.length === 1 ? `together ${sum}` : `${sum}`);
          expect(textOf(picture, `together ${row}`)).toBe(
            rows.length === 1 ? undefined : "together",
          );
          const label = labelsOf(picture).find(({ key }) =>
            key.startsWith(rows.length === 1 ? "alone" : `sum ${row}`),
          );
          expect(label?.parts.at(-1)?.tone).toBe(sum === 70 ? "answer" : "text");
        }
        const cream = labelsOf(picture).filter(({ parts }) =>
          parts.some(({ tone }) => tone === "answer"),
        );
        expect(cream.every(({ key }) => /^(alone|sum) /.test(key))).toBe(true);
      }
    }
    const more = SHOTS.map(({ shot }) => FILM.names[shot]).filter(
      (name) => name !== undefined && WITH_SUMS.includes(name),
    ).length;
    // One row at the end of the first payment, one of two rows, two rows, and three at the end.
    expect(more).toBe(WITH_SUMS.length);
    expect(seen).toBe(2 * (3 * CHOICES.length + 1 + 1 + 2 * more + 3));
  });

  it("has one color for the money and one for the number", () => {
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        for (const { key, tone } of picture.surfaces) {
          const [first, , part] = key.split(" ");
          if (first === "money" || part === "money") {
            expect(tone, key).toBe("money");
          } else if (first === "number" || first === "answer" || part === "number") {
            expect(tone, key).toBe("number");
          } else {
            expect(["bank", "band", "cover"]).toContain(first);
            expect(["money", "number"], key).not.toContain(tone);
          }
        }
      }
    }
    // Coral and celadon are for the two objects, and cream is only for the right sum.
    expect(tones).toMatchObject({ money: "sym-1", number: "sym-2", answer: "sym-3", text: "fg" });
    expect(Object.values(tones).filter((token) => token.startsWith("sym-"))).toHaveLength(3);
  });

  it("has more space between a person and the money than at the ends of the box", () => {
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        for (const row of rowsIn(picture)) {
          for (const side of SIDES.filter((one) => bankIn(picture, row, one).money !== undefined)) {
            const box = boxOf(picture, `money ${row} ${side}`);
            const words = labelsOf(picture).filter(({ key }) =>
              new RegExp(`^${side} ${row} (person|\\d+)$`).test(key),
            );
            const [person, money] = words
              .map((text) => ({ text, ends: edgesOf(text) }))
              .sort((a, b) => a.ends[0] - b.ends[0]);
            const between = (money?.ends[0] ?? 0) - (person?.ends[1] ?? 0);
            expect(between).toBeGreaterThan((person?.ends[0] ?? 0) - box.left);
            // And both stand on one line.
            const lineOf = (text: Label<string> | undefined) =>
              text === undefined ? 0 : lettersOf(text)[1][1];
            expect(Math.abs(lineOf(person?.text) - lineOf(money?.text))).toBeLessThan(0.6);
          }
        }
      }
    }
  });

  it("takes the 10 from Ada before a message goes out", () => {
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        for (const row of rowsIn(picture)) {
          const { money } = bankIn(picture, row, "ada");
          const isOut = TRIPS.some((name) => wayIn(picture, name, row));
          expect([40, 50]).toContain(money);
          if (isOut) {
            expect(money).toBe(40);
          }
        }
      }
    }
  });

  it("joins the number of a copy with the same number in Bo's bank, and nothing else", () => {
    const withLines = FILM.names.filter((name) => at(name).drawing.lines.length > 0);
    expect(withLines).toEqual([
      "the copy",
      "new above",
      "works again",
      "7 comes again",
      "again below",
    ]);
    for (const name of withLines) {
      const { drawing, tall } = at(name);
      for (const picture of [drawing, tall]) {
        expect(picture.lines.map(({ key }) => key)).toEqual(["equal 1"]);
        const [from, to] = [picture.lines[0]?.points[0], picture.lines[0]?.points[1]];
        expect(wayIn(picture, "message", 1)?.words).toEqual(["10", "7"]);
        expect(bankIn(picture, 1, "bo").number).toBe("7");
        const [copy, noted] = [boxOf(picture, "message 1 number"), boxOf(picture, "number 1 bo")];
        expectClose(from?.[0] ?? 0, copy.right);
        expectClose(to?.[0] ?? 0, noted.left);
        for (const box of [copy, noted]) {
          expect(from?.[1]).toBeGreaterThan(box.top);
          expect(from?.[1]).toBeLessThan(box.bottom);
        }
        // Above, a copy at the door has no equal number.
        if (wayIn(picture, "message", 0) !== undefined) {
          expect(bankIn(picture, 0, "bo").number).toBeUndefined();
        }
      }
    }
  });

  it("draws this line only when the copy is on its last half of the way", () => {
    for (let n = 0; n <= FREE * 25; n++) {
      for (const picture of picturesOf({ ...REST, shot: n / 25 })) {
        for (const { key, points, strength } of picture.lines) {
          const row = Number(key.split(" ")[1]) as Row;
          const [ada, bo] = SIDES.map((side) => boxOf(picture, `bank ${row} ${side}`));
          const middle = ((ada?.right ?? 0) + (bo?.left ?? 0)) / 2;
          if ((strength ?? 1) > 0.1) {
            expect(points[0]?.[0], `${n / 25}`).toBeGreaterThan(middle);
          }
        }
      }
    }
  });

  it("puts a band around Ada's banks only if they are equal in all rows", () => {
    const banded = SHOTS.filter(
      ({ shot }) => surface(model({ ...REST, shot }).drawing, "band") !== undefined,
    );
    expect(banded.map(({ shot }) => FILM.names[shot])).toEqual([
      ...FILM.names.slice(shotOf("the same"), shotOf("stops now") + 1),
      "free",
    ]);
    for (const p of [...banded, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const band = boxOf(picture, "band");
        const rows = rowsIn(picture);
        const banks = rows.map((row) => {
          const { left, right, top, bottom } = boxOf(picture, `bank ${row} ada`);
          expect(left > band.left && right < band.right).toBe(true);
          expect(top > band.top && bottom < band.bottom).toBe(true);
          expect(boxOf(picture, `bank ${row} bo`).left).toBeGreaterThan(band.right);
          return bankIn(picture, row, "ada");
        });
        expect(new Set(banks.map((bank) => JSON.stringify(bank))).size).toBe(1);
        for (const text of labelsOf(picture)) {
          const isHers = /^(ada|note \d ada)/.test(text.key);
          // What happened is not in the band, because her bank cannot see it.
          const inside = lettersOf(text).filter((corner) => isIn(corner, band)).length;
          expect(inside, text.key).toBe(isHers ? 2 : 0);
        }
      }
    }
  });

  it("closes the 10 and the 7 to one piece only where they are one step", () => {
    const gapIn = (picture: Drawing<string>, row: Row, side: Side): number => {
      const [money, number] = [`money ${row} ${side}`, `number ${row} ${side}`].map((key) =>
        boxOf(picture, key),
      );
      return side === "ada"
        ? (number?.left ?? 0) - (money?.right ?? 0)
        : (money?.left ?? 0) - (number?.right ?? 0);
    };
    let [closed, open] = [0, 0];
    for (const p of [...CHOICES, ...SHOTS]) {
      const name = FILM.names[p.shot] ?? "";
      const isIn_ = (from: string, to: string) => p.shot >= shotOf(from) && p.shot <= shotOf(to);
      const steps = {
        ada: isIn_("Ada's bank before", "goes out"),
        bo: p.shot === FREE ? WAYS[p.way] === "one step" : isIn_("one step", "again below"),
      };
      for (const picture of picturesOf(p)) {
        for (const row of rowsIn(picture)) {
          for (const side of SIDES.filter(
            (one) => bankIn(picture, row, one).number !== undefined,
          )) {
            const gap = gapIn(picture, row, side);
            expect(gap, name).toBeGreaterThan(0);
            expect(gap < 0.5, `${name}, ${side}`).toBe(steps[side]);
            if (steps[side]) {
              closed++;
            } else {
              open++;
            }
          }
        }
      }
    }
    expect(closed).toBeGreaterThan(20);
    expect(open).toBeGreaterThan(20);
  });

  it("makes only a failed bank and a lost message dark", () => {
    let dark = 0;
    for (const p of [...CHOICES, ...SHOTS]) {
      const name = FILM.names[p.shot] ?? "";
      for (const picture of picturesOf(p)) {
        for (const row of rowsIn(picture)) {
          for (const side of SIDES) {
            const { note, number } = bankIn(picture, row, side);
            const bright = note !== "failed";
            dark += bright ? 0 : 1;
            expect(isBright(picture, `money ${row} ${side}`), `${name}, ${side}`).toBe(bright);
            if (number !== undefined) {
              expect(isBright(picture, `number ${row} ${side}`), name).toBe(bright);
            }
          }
          for (const trip of TRIPS) {
            const way = wayIn(picture, trip, row);
            // A message in the middle did not come. Only one answer is there on its way.
            if (way !== undefined && name !== "answers first") {
              expect(way.isLost, `${name}, ${trip}`).toBe(way.place === "middle");
            }
          }
        }
      }
    }
    // Two banks in each of the four shots with a failure, one in each start of the person.
    expect(dark).toBe(2 * (2 * 4 + 1 + WAYS.length));
  });

  it("covers all that Ada's bank cannot see, and nothing of her bank", () => {
    const covered = SHOTS.filter(
      ({ shot }) => surface(model({ ...REST, shot }).drawing, "cover") !== undefined,
    );
    expect(covered.map(({ shot }) => FILM.names[shot])).toEqual(["no answer"]);
    for (const picture of covered.flatMap(picturesOf)) {
      const cover = boxOf(picture, "cover");
      expect(cover.left).toBeGreaterThanOrEqual(boxOf(picture, "bank 0 ada").right);
      const { left, right, top, bottom } = boxOf(picture, "bank 0 bo");
      for (const corner of [
        [left, top],
        [right, bottom],
      ] as const) {
        expect(isIn(corner, cover)).toBe(true);
      }
      expect(bankIn(picture, 0, "bo").money).toBeUndefined();
      expect(wayIn(picture, "message", 0)).toBeUndefined();
      expect(textOf(picture, "cover ?")).toBe("?");
    }
  });

  it("has the group behind the banks, a message behind them too, and the cover over all", () => {
    for (let n = 0; n <= FREE * 10; n++) {
      for (const { surfaces } of picturesOf({ ...REST, shot: n / 10 })) {
        const order = surfaces.map(({ key }) => key);
        const [banks, messages] = [/^bank /, /^(message|answer) /].map((start) =>
          order.flatMap((key, i) => (start.test(key) ? [{ row: key.split(" ")[1], i }] : [])),
        );
        for (const { row, i } of messages ?? []) {
          expect(banks?.filter((bank) => bank.row === row && bank.i < i)).toEqual([]);
        }
        // A row that comes out is behind the row before it.
        expect(order.filter((key) => /^bank . ada/.test(key))).toEqual(
          ROWS.map((row) => `bank ${row} ada`)
            .filter((key) => order.includes(key))
            .reverse(),
        );
        expect(order.indexOf("band")).toBeLessThan(1);
        expect([-1, order.length - 1]).toContain(order.indexOf("cover"));
      }
    }
  });

  it("names each bank above its box, and puts each sum beside its own row", () => {
    for (const picture of picturesOf({ ...REST, shot: shotOf("start") })) {
      for (const [side, words] of [
        ["ada", "Ada's bank"],
        ["bo", "Bo's bank"],
      ] as const) {
        const name = labelsOf(picture).find(({ key }) => key === `name ${side}`);
        expect(textOf(picture, `name ${side}`)).toBe(words);
        const box = boxOf(picture, `money 0 ${side}`);
        const [[left], [, bottom]] = name === undefined ? [[0], [0, 0]] : lettersOf(name);
        expect(Math.abs((left ?? 0) - box.left)).toBeLessThan(1);
        expect(bottom).toBeLessThan(box.top);
        expect(box.top - (bottom ?? 0)).toBeLessThan(6);
      }
    }
    for (const p of [...CHOICES, ...SHOTS]) {
      for (const picture of picturesOf(p)) {
        const rows = rowsIn(picture);
        const middleOf = (row: Row) => {
          const { top, bottom } = boxOf(picture, `money ${row} bo`);
          return (top + bottom) / 2;
        };
        for (const text of labelsOf(picture)) {
          const [first, row] = text.key.split(" ");
          if (rows.length < 2 || !/^(sum|together|head|copies)$/.test(first ?? "")) {
            continue;
          }
          const [[, top], [, bottom]] = lettersOf(text);
          const far = (one: Row) => Math.abs((top + bottom) / 2 - middleOf(one));
          const nearest = [...rows].sort((a, b) => far(a) - far(b))[0];
          expect(`${nearest}`, `${text.key} at ${p.shot}`).toBe(row);
        }
      }
    }
  });

  it("is the same at the end of the film and at the start of the person", () => {
    expect(scene.frame(0, {}).params).toEqual(REST);
    const last = { ...REST, shot: FREE };
    expect(scene.frame(scene.duration, {}).params).toEqual(last);
    expect(FILM.at(FREE)).toEqual(ownShot("one step", 0));
    const near = model({ ...REST, shot: FREE - 1e-9 }).drawing;
    const there = model(last).drawing;
    const keysOf = (picture: Drawing<string>) =>
      new Set([...picture.surfaces, ...labelsOf(picture)].map(({ key }) => key));
    expect(keysOf(near)).toEqual(keysOf(there));
  });

  it("is in its frame at each moment, and each key is there once", () => {
    const all = [
      ...CHOICES,
      ...Array.from({ length: FREE * 8 + 1 }, (_, n) => ({ ...REST, shot: n / 8 })),
    ];
    for (const p of all) {
      const { drawing, tall } = model(p);
      expect(outsideOf(drawing, 84), `${p.shot}`).toEqual([]);
      expect(outsideOf(tall, 40), `${p.shot}`).toEqual([]);
      expect([drawing, tall].flatMap(doubleKeys)).toEqual([]);
    }
  });

  it("has no text on another text", () => {
    const all = Array.from({ length: FREE * 20 + 1 }, (_, n) => ({ ...REST, shot: n / 20 }));
    for (const p of [...CHOICES, ...all]) {
      expect(picturesOf(p).flatMap(textsOnTexts), `${p.shot}`).toEqual([]);
    }
  });
});

describe("the way between two shots", () => {
  it("has no words below a bank on the bright box of a row that comes out", () => {
    let seen = 0;
    for (let n = 0; n <= FREE * 100; n++) {
      for (const picture of picturesOf({ ...REST, shot: n / 100 })) {
        const bright = picture.surfaces.filter(
          ({ key, light, strength }) => /^(money|number) /.test(key) && light * strength > 0.3,
        );
        for (const text of labelsOf(picture)) {
          if (!/^(note|head|copies)/.test(text.key) || (text.strength ?? 1) < 0.15) {
            continue;
          }
          seen++;
          const [[left, top], [right, bottom]] = lettersOf(text);
          const covered = bright.filter(({ key }) => {
            const box = boxOf(picture, key);
            return left < box.right && box.left < right && top < box.bottom && box.top < bottom;
          });
          expect(
            covered.map(({ key }) => key),
            `${text.key} at ${n / 100}`,
          ).toEqual([]);
        }
      }
    }
    expect(seen).toBeGreaterThan(1000);
  });

  it("has no jump: each part comes and goes slowly", () => {
    for (const form of ["drawing", "tall"] as const) {
      expect(jumpsOf((shot) => model({ ...REST, shot })[form], FREE)).toEqual([]);
    }
  });

  it("lets a message out of a bank only when the bank has its new state", () => {
    const senders = { message: "ada", answer: "bo" } as const satisfies Record<Trip, Side>;
    let seen = 0;
    for (let shot = 1; shot <= FREE; shot++) {
      const [first, last] = [FILM.at(shot - 1), FILM.at(shot)];
      for (const trip of TRIPS) {
        for (const row of ROWS) {
          const [old, next] = [first.rows[row].trips[trip], last.rows[row].trips[trip]];
          const isNew =
            next.there * next.light === 1 && (old.there * old.light === 0 || old.at > next.at);
          if (!isNew) {
            continue;
          }
          for (let k = 1; k < 25; k++) {
            const picture = model({ ...REST, shot: shot - 1 + k / 25 }).drawing;
            const key = `${trip} ${row} ${trip === "message" ? "money" : "all"}`;
            const box = surface(picture, key);
            const isOut = box?.light === 1 && (box.strength ?? 1) > 0.5;
            if (!isOut || !rowsIn(picture).includes(row)) {
              continue;
            }
            seen++;
            const bank = last.rows[row].banks[senders[trip]];
            const money = surface(picture, `money ${row} ${senders[trip]}`);
            const amounts = labelsOf(picture)
              .filter((text) => new RegExp(`^${senders[trip]} ${row} \\d+$`).test(text.key))
              .filter(({ strength }) => strength > 0.1)
              .map(({ key: name }) => bank.money[Number(textOf(picture, name))]);
            const at = `${FILM.names[shot]}, ${key}, ${k}`;
            expect(amounts, at).toEqual(amounts.map(() => 1));
            expect(Math.abs((money?.light ?? 0) - bank.light), at).toBeLessThan(0.55);
            const number = surface(picture, `number ${row} ${senders[trip]}`);
            const shows = number === undefined ? 0 : (number.strength ?? 1);
            expect(Math.abs(shows - bank.number * last.numbered), at).toBeLessThan(0.55);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(50);
  });

  it("sends the copies in all rows at the same time", () => {
    /** The left end of a copy on its way. A lost message is dark, and it does not count. */
    const copyIn = (shot: number, row: Row): number | undefined => {
      const { drawing } = model({ ...REST, shot });
      const key = `message ${row} money`;
      return surface(drawing, key)?.light === 1 ? boxOf(drawing, key).left : undefined;
    };
    for (const name of ["send again", "the copy"]) {
      let both = 0;
      for (let k = 1; k <= 25; k++) {
        const shot = shotOf(name) - 1 + k / 25;
        const [above, below] = [copyIn(shot, 0), copyIn(shot, 1)];
        expect(above === undefined, `${name}, ${k}`).toBe(below === undefined);
        expectClose(above ?? 0, below ?? 0);
        both += above === undefined ? 0 : 1;
      }
      expect(both).toBeGreaterThan(8);
    }
  });

  it("sends each message from Ada to Bo and each answer from Bo to Ada", () => {
    /** The middle of a message, and how well it shows. */
    const seenIn = ({ surfaces }: Drawing<string>, start: string) => {
      const seen = surfaces.filter(({ key }) => key.startsWith(start));
      const xs = seen.flatMap(({ outline }) => outline.map(([x]) => x));
      return xs.length === 0
        ? undefined
        : { x: (Math.min(...xs) + Math.max(...xs)) / 2, strength: seen[0]?.strength ?? 0 };
    };
    const ways = { message: 1, answer: -1 } as const satisfies Record<Trip, number>;
    for (const name of TRIPS) {
      const way = ways[name];
      for (const row of [0, 1] as const) {
        let before: ReturnType<typeof seenIn>;
        let moved = 0;
        for (let n = 0; n <= FREE * 100; n++) {
          const now = seenIn(model({ ...REST, shot: n / 100 }).drawing, `${name} ${row} `);
          if (now !== undefined && before !== undefined) {
            const step = way * (now.x - before.x);
            moved += Math.max(0, step);
            // A new one starts when the old one is away, so nobody sees one on its way back.
            // The rows get smaller too, and then a message moves with its row.
            if (step < -1) {
              const seen = Math.min(now.strength, before.strength);
              expect(seen, `${name} ${row} at ${n / 100}`).toBeLessThan(0.1);
            }
          }
          before = now;
        }
        expect(moved, `${name} ${row}`).toBeGreaterThan(50);
      }
    }
  });
});

/** One line for each row: Ada's money and number, what is on its way, Bo's number and money. */
const storyOf = (picture: Drawing<string>): readonly string[] =>
  rowsIn(picture).map((row) => {
    const [ada, bo] = SIDES.map((side) => bankIn(picture, row, side));
    const ways = TRIPS.flatMap((name) => {
      const way = wayIn(picture, name, row);
      return way === undefined
        ? []
        : [`${way.words.join("+")} ${way.isLost ? "lost in the" : ""} ${way.place}`];
    });
    const has = (bank: typeof ada) =>
      [bank?.money, bank?.number, bank?.note].filter((part) => part !== undefined).join(" ");
    return [has(ada), ...ways, has(bo)].join(" | ").replaceAll("  ", " ");
  });

const LOST = "40 no answer | 10 lost in the middle | 20";
const UNKNOWN = "40 no answer | got it lost in the middle | 30";
const LOST_7 = "40 7 no answer | 10+7 lost in the middle | 20";
const UNKNOWN_7 = "40 7 no answer | got 7 lost in the middle | 30 7";
const DOOR = "40 7 | 10+7 at Bo | 20";
const KNOWN = "40 7 | 10+7 at Bo | 30 7";
const PAID = "40 7 | 30 7";
const DONE = "40 | 30 7";
/** The film: each sentence, and what a person sees when it ends. */
const STORY: readonly (readonly [caption: string, ...rows: readonly string[]])[] = [
  ["Ada and Bo are at two banks.", "50 | 20"],
  ["Ada pays 10. A message goes out.", "40 | 10 at Bo | 20"],
  ["Bo's bank adds 10 and answers.", "40 | 30"],
  ["Together, they still have 70.", "40 | 30"],

  ["Once more from the start.", "50 | 20"],
  ["But now, no answer comes.", "40 no answer | "],
  ["Perhaps the message was lost.", LOST],
  ["Or only the answer was lost.", LOST, UNKNOWN],
  ["Ada's bank sees the same in both.", LOST, UNKNOWN],
  ["Should it send again?", LOST, UNKNOWN],
  ["Let us test both.", LOST, UNKNOWN],
  ["If it stops, 10 are gone above.", LOST, UNKNOWN],
  ["If it sends again, above is right.", "40 | 30", "40 | 10 at Bo | 30"],
  ["But below, Bo gets two times 10.", "40 | 30", "40 | 40"],
  ["Stop or send: one row goes wrong.", "40 | 30", "40 | 40"],

  ["Each payment gets a new number.", LOST_7, UNKNOWN_7],
  ["Below, Bo's bank noted the 7 too.", LOST_7, UNKNOWN_7],
  ["Ada's bank sends 7 until answered.", DOOR, KNOWN],
  ["Above, 7 is new. So it counts.", PAID, KNOWN],
  ["Below, 7 is noted. It adds nothing.", PAID, PAID],
  ["Now both rows are right.", PAID, PAID],
  ["Bo's bank answers the copy too.", "40 7 | got 7 at Ada | 30 7", "40 7 | got 7 at Ada | 30 7"],
  ["So Ada's bank drops 7 and stops.", DONE, DONE],
  ["Bo's bank keeps 7 for late copies.", DONE, DONE],

  ["Once more: add 10 and note 7.", DOOR, DOOR],
  ["Above, 10 first. Below, 7 first.", DOOR, DOOR],
  ["Bo's bank can fail between them.", "40 7 | 30 failed", "40 7 | 20 7 failed"],
  ["It works again, and 7 comes again.", "40 7 | 10+7 at Bo | 30", "40 7 | 10+7 at Bo | 20 7"],
  ["Above: 10 twice. Below: never.", "40 7 | 40 7", "40 7 | 20 7"],
  ["Again, with 10 and 7 in one step.", `${DOOR} one step`, `${DOOR} one step`],
  ["One step saves both, or nothing.", "40 7 | 20 failed", "40 7 | 30 7 failed"],
  ["It runs again. A copy of 7 comes.", DOOR, KNOWN],
  ["Both rows are right again.", PAID, PAID],

  ["Now above, the answer goes first.", "40 7 | got 7 middle | 20", PAID],
  ["Then Bo's bank fails in both rows.", "40 | 20 failed", "40 7 | 30 7 failed"],
  ["Above, no 7 is left to send again.", "40 | 20", KNOWN],
  ["So the answer always comes last.", "40 | 20", KNOWN],
  ["Back to the start, at Ada's bank.", "50 | 20", "50 | 20"],
  ["Take 10 and keep 7: also one step.", "50 failed | 20", "40 7 failed | 20"],
  ["Failed before: nothing is paid.", "50 failed | 20", "40 7 failed | 20"],
  ["Failed after: 7 is there to send.", "50 | 20", DOOR],
  ["Three cases with no answer.", LOST_7, "40 7 no answer | 20 failed", UNKNOWN_7],
  ["Click Ada to send a copy.", LOST_7, "40 7 no answer | 20 failed", UNKNOWN_7],
];

describe("the words", () => {
  it("say what the picture shows, from the start to the end", () => {
    const rests = restsOf(scene);
    const seen = scene.steps
      .flatMap(({ id }) => captionsOf(scene, id))
      .map((caption) => {
        const [wide, tall] = picturesOf({ ...REST, shot: rests.get(caption) ?? 0 }).map(storyOf);
        expect(wide).toEqual(tall);
        return [caption, ...(wide ?? [])];
      });
    expect(seen).toEqual(STORY);
  });

  it("stop at some more pictures between two sentences", () => {
    const storyIn = (name: string) => storyOf(at(name).drawing);
    expect(storyIn("send again")).toEqual(["40 | 10 at Bo | 20", "40 | 10 at Bo | 30"]);
    // Her bank works again, and only then the message goes out.
    expect(storyIn("Ada's bank works")).toEqual(["50 | 20", "40 7 | 20"]);
  });

  it("speak of the money together", () => {
    const sumsAt = (name: string) => [0, 1].map((row) => wordIn(at(name).drawing, `sum ${row}`));
    expect(wordIn(at("answered").drawing, "alone")).toBe("together 70");
    expect(sumsAt("stop")).toEqual(["60", "70"]);
    expect(sumsAt("added above")).toEqual(["70", undefined]);
    expect(sumsAt("added again")).toEqual(["70", "80"]);
    expect(sumsAt("known below")).toEqual(["70", "70"]);
    expect(sumsAt("both wrong")).toEqual(["80", "60"]);
    expect(sumsAt("both right")).toEqual(["70", "70"]);
    expect(sumsAt("again below")).toEqual(["60", "70"]);
  });

  it("give the two rows of each story their names", () => {
    const pairs = [
      ["perhaps the answer", "stops now", "message lost", "answer lost"],
      ["two orders", "both wrong", "10 first", "7 first"],
      ["before or after", "both right", "failed before", "failed after"],
      ["answers first", "again below", "answer first", "answer last"],
      ["Ada's bank fails", "goes out", "failed before", "failed after"],
    ] as const;
    for (const [from, to, above, below] of pairs) {
      for (let shot = shotOf(from); shot <= shotOf(to); shot++) {
        for (const picture of picturesOf({ ...REST, shot })) {
          expect([0, 1].map((row) => wordIn(picture, `head ${row}`))).toEqual([above, below]);
        }
      }
    }
  });

  it("name each row after what happened in it", () => {
    for (const p of [...SHOTS, ...CHOICES]) {
      for (const picture of picturesOf(p)) {
        const rows = rowsIn(picture);
        const heads = rows.map((row) => wordIn(picture, `head ${row}`));
        const name = FILM.names[p.shot] ?? "";
        if (rows.length === 1 || ["two things", "one step", "Ada's bank before"].includes(name)) {
          expect(heads, name).toEqual(rows.map(() => undefined));
          continue;
        }
        const names: readonly string[] = HEADS;
        expect(heads.every((head) => head !== undefined && names.includes(head))).toBe(true);
        const lost = rows.map((row) => TRIPS.find((way) => wayIn(picture, way, row)?.isLost));
        lost.forEach((way, i) => {
          // After a click, the answer to the last copy is lost in each row.
          if (way !== undefined && p.copies === 0) {
            expect(heads[i]).toBe(`${way} lost`);
          }
        });
        expect(new Set(heads).size).toBe(rows.length);
        for (const row of rows) {
          for (const side of SIDES) {
            const { note } = bankIn(picture, row, side);
            expect([undefined, ...NOTES]).toContain(note);
          }
        }
      }
    }
  });

  it("reply to each answer of the person", () => {
    const replies = [0, 1, 2].map((send) =>
      captionsOf(scene, "silence", send === 0 ? {} : { send }).find((words) =>
        words.endsWith("test both."),
      ),
    );
    expect(replies).toEqual([
      "Let us test both.",
      "You said yes. Let us test both.",
      "You said no. Let us test both.",
    ]);
  });

  it("are on the button that sets their value", () => {
    const wordsOn = (key: string): readonly string[] => {
      const control = scene.controls.find((one) => one.key === key);
      return control !== undefined && "options" in control ? (control.options ?? []) : [];
    };
    // The first button is for 1, because 0 is no answer.
    expect(wordsOn("send")).toEqual(["Yes", "No"]);
    expect(wordsOn("send").map((_, i) => model({ ...REST, send: i + 1 }).send)).toEqual([
      "yes",
      "no",
    ]);
    expect(wordsOn("way").map((words) => words.toLowerCase())).toEqual(WAYS);
  });

  it("say each sentence one time", () => {
    const all = scene.steps.flatMap(({ id }) => captionsOf(scene, id));
    expect(all.filter((caption, i) => all.indexOf(caption) !== i)).toEqual([]);
  });
});

describe("the person who sends again", () => {
  it("sees the result of a list of tries in each row", () => {
    for (const p of CHOICES) {
      const way = WAYS[p.way] ?? "no number";
      for (const picture of picturesOf(p)) {
        expect(rowsIn(picture)).toHaveLength(3);
        PASTS.forEach((past, i) => {
          const row = ROWS[i] ?? 0;
          const { bo, knows } = run(way, [cutIn(past, way), ...Array(p.copies).fill(FULL)]);
          expect(wordIn(picture, `head ${row}`)).toBe(past);
          expect(bankIn(picture, row, "bo")).toEqual({
            money: bo,
            number: knows ? "7" : undefined,
            note: p.copies === 0 && past === "bank failed" ? "failed" : undefined,
          });
          expect(bankIn(picture, row, "ada")).toEqual({
            money: 40,
            number: way === "no number" ? undefined : "7",
            note: "no answer",
          });
          expect(wordIn(picture, `sum ${row}`)).toBe(`${40 + bo}`);
          if (p.copies > 0) {
            // There is still no answer, because the answer to the copy is lost.
            const [message, answer] = TRIPS.map((trip) => wayIn(picture, trip, row));
            // The copies are in the money already, so none of them is at the door.
            expect(message).toBeUndefined();
            expect(answer).toMatchObject({ place: "middle", isLost: true });
          }
          expect(wordIn(picture, `copies ${row}`)).toBe(
            [undefined, "1 copy", "2 copies", "3 copies"][p.copies],
          );
        });
      }
    }
  });

  it("reads a true sentence for each choice", () => {
    for (const p of CHOICES) {
      const { caption } = scene.frame(scene.duration, { way: p.way, copies: p.copies });
      const way = WAYS[p.way] ?? "no number";
      const banks = PASTS.map(
        (past) => run(way, [cutIn(past, way), ...Array(p.copies).fill(FULL)]).bo,
      );
      const middle = banks[1];
      if (p.copies === 0) {
        expect(caption).toBe("Click Ada to send a copy.");
        expect(new Set(banks).size).toBe(2);
      } else if (way === "no number") {
        expect(caption).toBe("Each copy that comes adds 10.");
        expect(banks).toEqual([20, 20, 30].map((bo) => bo + 10 * p.copies));
      } else if (way === "10 first") {
        expect(caption).toBe("Middle row: 10 counts two times.");
        expect([middle, banks[0], banks[2]]).toEqual([40, 30, 30]);
      } else if (way === "7 first") {
        expect(caption).toBe("Middle row: 10 never counts.");
        expect([middle, banks[0], banks[2]]).toEqual([20, 30, 30]);
      } else {
        expect(caption).toBe("Right each time. Change Bo's bank.");
        expect(banks).toEqual([30, 30, 30]);
      }
    }
  });

  it("reads it at each moment of the last step, also where a step button stops", () => {
    const { start, end } = scene.steps.at(-1) ?? { start: 0, end: 0 };
    for (const { way, copies } of CHOICES) {
      const last = scene.frame(scene.duration, { way, copies });
      for (let t = start; t < end; t += 0.5) {
        const { caption, params } = scene.frame(t, { way, copies });
        expect([caption, params]).toEqual([last.caption, last.params]);
      }
    }
  });

  it("clicks the group of Ada's banks for one copy more, and at the end for a new start", () => {
    for (const p of CHOICES) {
      for (const picture of picturesOf(p)) {
        expect(picture.areas).toHaveLength(1);
        const [area] = picture.areas;
        const isLast = p.copies === 3;
        expect(area?.label).toBe(isLast ? "Start with no copy" : "Send the message again");
        expect(area?.set).toEqual({ copies: isLast ? 0 : p.copies + 1 });
        expect(area?.pressed).toBeUndefined();
        const band = boxOf(picture, "band");
        const xs = area?.corners.map(([x]) => x) ?? [];
        expectClose(Math.min(...xs), band.left);
        expectClose(Math.max(...xs), band.right);
      }
    }
    for (const p of SHOTS.filter(({ shot }) => shot !== FREE)) {
      expect(picturesOf(p).flatMap(({ areas }) => areas)).toEqual([]);
    }
  });
});
