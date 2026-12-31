import { fc, test } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { CAPTION, type Drawing, edgesOf, typeset } from "../../math/drawing";
import { areasOnAreas } from "../../test/area";
import { captionsOf } from "../../test/film";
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
import { FIRST, type HoursParams, model, type Tone } from "./math";
import { ANSWERS, BUTTONS, SWITCH } from "./math/draw";
import { FILM, shotOf } from "./math/film";
import { endOf, longestOf, newsAfter, oldFor, type Ways } from "./math/hour";
import { scene } from "./scene";
import { tones } from "./symbols";

/** What a person can choose: the minutes between two questions, a call, and the row without its call. */
interface Choice {
  readonly every: number;
  readonly calls: boolean;
  readonly lost: number | null;
}

/**
 * A second way to calculate: the clock goes on second by second, and messages travel. The airline has a
 * gate and the phone has a gate. A question brings the gate of this second. A call brings the new gate
 * after one minute.
 */
function live(change: number, every: number, call: boolean) {
  const [HOUR, LONG] = [3600, 3 * 3600];
  let [airline, phone] = [5, 5];
  const arrives: number[] = [];
  let [old, questions, until] = [0, 0, null as number | null];
  for (let second = 0; second < LONG; second += 1) {
    if (second === change) {
      airline = 8;
      if (call) {
        arrives.push(second + 60);
      }
    }
    if (every > 0 && second % (60 * every) === 0) {
      phone = airline;
      // The question at 10:00 belongs to this hour, and the one at 9:00 to the hour before.
      questions += second > 0 && second <= HOUR ? 1 : 0;
    }
    if (arrives.includes(second)) {
      phone = 8;
    }
    if (phone === airline) {
      until ??= second >= change ? second : null;
    } else {
      old += 1;
    }
  }
  return { old: phone === airline ? old : null, until, questions };
}
const ROWS = Array.from({ length: 12 }, (_, row) => row);
/** The times of the changes, as in the table of the research file. */
const TIMES = [1, 6, 11, 16, 21, 26, 31, 36, 41, 46, 51, 56];
const EVERY = [0, 30, 20, 10];
const LOST = [null, ...ROWS];
const CHOICES: readonly Choice[] = EVERY.flatMap((every) =>
  [true, false].flatMap((calls) => LOST.map((lost) => ({ every, calls, lost }))),
);
const cache = new Map<string, ReturnType<typeof live>>();
function rowBy({ every, calls, lost }: Choice, row: number) {
  const call = calls && lost !== row;
  const key = `${row} ${every} ${call}`;
  const known = cache.get(key) ?? live((TIMES[row] ?? 0) * 60, every, call);
  cache.set(key, known);
  return known;
}
const minuteOf = (seconds: number | null) => (seconds === null ? null : seconds / 60);
/** The longest time of all rows in words, from the second way. */
function longestBy(choice: Choice): string {
  const all = ROWS.map((row) => rowBy(choice, row).old);
  return all.includes(null) ? "no limit" : `${Math.max(...all.map((old) => old ?? 0)) / 60} min`;
}

describe("the hour", () => {
  it("has the same messages as a clock that goes second by second", () => {
    expect(CHOICES).toHaveLength(4 * 2 * 13);
    for (const choice of CHOICES) {
      const ways: Ways = choice;
      for (const row of ROWS) {
        const { old, until } = rowBy(choice, row);
        expect(endOf(row, ways)).toBe(minuteOf(until));
        expect(oldFor(row, ways)).toBe(minuteOf(old));
      }
      const longest = longestOf(ways);
      expect(longest === null ? "no limit" : `${longest} min`).toBe(longestBy(choice));
    }
  });

  test.prop([fc.nat(3599), fc.constantFrom(0, 7, 10, 20, 30, 45), fc.boolean()])(
    "has the same news for a change at any second and for other times between two questions",
    (second, every, isCalled) => {
      // Not a change in the same second as a question: nobody can say which one was first.
      fc.pre(every === 0 || second % (60 * every) !== 0);
      const change = second / 60;
      const until = newsAfter(change, every, isCalled);
      const { old } = live(second, every, isCalled);
      if (until === null || old === null) {
        expect([until, old]).toEqual([null, null]);
        expect([every, isCalled]).toEqual([0, false]);
        return;
      }
      expect(60 * until - second).toBeCloseTo(old, 6);
      // "The copy is old for under 20 min", and "under 10 min". And a call never makes it longer.
      expect(until - change).toBeLessThan((isCalled ? 1 : every) + 1e-9);
      expect(until).toBeGreaterThan(change);
    },
  );

  test.prop([fc.constantFrom(10, 20, 30), fc.integer({ min: 0, max: 1 })])(
    "has nearly the whole time between two questions for a change just after a question",
    (every, n) => {
      const soon = n * every + 1 / 60;
      expect((newsAfter(soon, every, false) ?? 0) - soon).toBeCloseTo(every - 1 / 60, 6);
      expect(live(n * every * 60 + 1, every, false).old).toBe(every * 60 - 1);
    },
  );

  it("needs the next question if the change comes in the same second as a question", () => {
    expect(newsAfter(20, 20, false)).toBe(40);
  });

  // The table of the research file.
  it("has the numbers of the research file", () => {
    const longest = (every: number) => longestOf({ every, calls: false, lost: null });
    expect([10, 20, 30].map(longest)).toEqual([9, 19, 29]);
  });
});

type Picture = Drawing<Tone>;
const NOTHING: HoursParams = { shot: 0, value: 0, ...FIRST };
const paramsOf = ({ every, calls, lost }: Choice): HoursParams => ({
  ...NOTHING,
  shot: shotOf("try"),
  every: EVERY.indexOf(every),
  calls: calls ? 1 : 0,
  lost: lost === null ? 0 : lost + 1,
});
/** The two forms, with half of the width of each one. */
const formsOf = (p: HoursParams) => {
  const now = model(p);
  return [
    { form: "wide", picture: now.drawing, right: 800 / 9 },
    { form: "phone", picture: now.tall, right: 40 },
  ] as const;
};

/** From a place in the picture to a time. The scale comes from the times that a person sees. */
function clockIn(picture: Picture): (x: number) => number {
  const middleOf = (words: string): number => {
    const text = picture.labels.find(
      ({ key }) => key.startsWith("time ") && textOf(picture, key) === words,
    );
    if (text === undefined) {
      throw new Error(`The picture has no time ${words}.`);
    }
    const [[left], [right]] = lettersOf(text);
    return (left + right) / 2;
  };
  const [from, to] = [middleOf("9:00"), middleOf("10:00")];
  return (x) => (60 * (x - from)) / (to - from);
}
const near = (time: number): number => {
  // Two pieces have a small space between them, so an edge can be a little beside its time.
  expect(Math.abs(time - Math.round(time))).toBeLessThan(0.3);
  return Math.round(time);
};

/**
 * What a person sees in the strips or rows, from the top to the bottom: the pieces with their times, a "!" for a
 * bright one, and the gate in it. "..." is a piece that goes on after the end of the picture.
 */
function stripsIn(picture: Picture): { name: string; pieces: string[] }[] {
  const time = clockIn(picture);
  const own = picture.surfaces
    .filter(({ tone, strength }) => /^(airline|phone)$/.test(tone) && strength > 0.95)
    .map((surface) => ({ surface, box: boxOf(picture, surface.key) }))
    .sort((a, b) => a.box.top - b.box.top);
  const tops = [...new Set(own.map(({ box }) => box.top.toFixed(3)))];
  const names = picture.labels.filter(
    ({ strength, key }) => strength > 0.95 && !/^time /.test(key),
  );
  return tops.map((top) => {
    const parts = own
      .filter(({ box }) => box.top.toFixed(3) === top)
      .sort((a, b) => a.box.left - b.box.left);
    const [first] = parts;
    if (first === undefined) {
      throw new Error("The strip is empty.");
    }
    const middle = (first.box.top + first.box.bottom) / 2;
    // The name is at the left of the strip. On a phone, a long name is directly above its left end.
    const beside = names.filter((text) => {
      const [[, high], [right, low]] = lettersOf(text);
      return right < first.box.left && high < middle && low > middle;
    });
    const above = names.filter((text) => {
      const [[left], [, low]] = lettersOf(text);
      return low < first.box.top && first.box.top - low < 4 && left < first.box.left;
    });
    const name = (beside.length > 0 ? beside : above).map(({ key }) => textOf(picture, key));
    const pieces: string[] = [];
    let end = -1;
    let goesOn = 0;
    for (const { surface, box } of parts) {
      const [from, to] = [time(box.left), time(box.right)];
      if (from > 63) {
        goesOn += 1;
        expect(surface.light).toBe(1);
        continue;
      }
      // No piece lies on another one.
      if (end >= 0) {
        // Between two pieces there is a small space, and its middle is the minute of the change or of the news.
        expect(from - end).toBeGreaterThan(0.2);
        expect((from + end) / 2).toBeCloseTo(Math.round((from + end) / 2), 6);
      }
      end = to;
      const text = names
        .filter((label) => lettersOf(label).every((corner) => isIn(corner, box)))
        .map((label) => {
          const tone = label.parts[0]?.tone;
          const ink = typeof tone === "object" ? (tone.k === 1 ? tone.to : tone.from) : tone;
          const isDark = surface.light === 1;
          expect(ink).toBe(isDark ? "dark" : "text");
          return ` ${textOf(picture, label.key)}`;
        });
      pieces.push(`${near(from)}-${near(to)}${surface.light === 1 ? "!" : ""}${text.join("")}`);
    }
    // A question mark can stand where the strip has no piece.
    const open = names.filter((label) => {
      const [[left, high], [, low]] = lettersOf(label);
      return (
        left > first.box.left && high < middle && low > middle && textOf(picture, label.key) === "?"
      );
    });
    pieces.push(...open.map(() => "?"));
    expect([0, 2]).toContain(goesOn);
    return { name: name.join(" "), pieces: goesOn > 0 ? [...pieces, "..."] : pieces };
  });
}
/** The same from the second way: before the change, old, and after the news. */
function rowsBy(choice: Choice) {
  return ROWS.map((row) => {
    const change = TIMES[row] ?? 0;
    const until = minuteOf(rowBy(choice, row).until);
    return {
      name: `9:${String(change).padStart(2, "0")}`,
      pieces: [
        `0-${change}`,
        ...(until === null ? [`${change}-63!`, "..."] : [`${change}-${until}!`, `${until}-63`]),
      ],
    };
  });
}
/** The times of the questions: the lines that go through all rows, or from the phone to the airline. */
function questionsIn(picture: Picture): number[] {
  const time = clockIn(picture);
  const strips = stripsIn(picture).length;
  const boxes = picture.surfaces
    .filter(({ tone }) => tone === "phone" || tone === "airline")
    .map(({ key }) => boxOf(picture, key));
  const [top, bottom] = [
    Math.min(...boxes.map((box) => box.top)),
    Math.max(...boxes.map((box) => box.bottom)),
  ];
  return picture.lines
    .filter(({ tone }) => tone === "text")
    .map(({ points, strength }) => {
      const [[x0, y0], [x1, y1]] = [points[0] ?? [0, 0], points.at(-1) ?? [0, 0]];
      expect(x0).toBe(x1);
      expect(strength).toBe(1);
      const [high, low] = [Math.min(y0, y1), Math.max(y0, y1)];
      if (strips === 2) {
        const between = boxes.every((box) => box.bottom < high || box.top > low);
        expect(between).toBe(true);
      } else {
        expect(high < top && low > bottom).toBe(true);
      }
      return near(time(x0));
    });
}
/** The words that a person sees at a key. */
const wordsAt = (picture: Picture, key: string): string =>
  picture.labels
    .filter((label) => label.key.startsWith(`${key} `) && label.strength > 0.95)
    .map((label) => textOf(picture, label.key) ?? "")
    .join(" ");
const numberIn = (picture: Picture): string =>
  [wordsAt(picture, "word"), wordsAt(picture, "number")].filter((part) => part !== "").join(" ");
const noteIn = ({ labels }: Picture): string =>
  labels
    .filter(({ key, strength }) => key.startsWith("note ") && strength > 0.95)
    .map(({ parts }) => parts.map(({ text }) => text).join(""))
    .join(" ");
/** The minutes of the hour with a question. */
const linesBy = ({ every }: Choice): number[] =>
  every === 0 ? [] : [10, 20, 30, 40, 50, 60].filter((time) => time % every === 0);
const linesInWords = (times: readonly number[]): string =>
  times.length === 0 ? "" : `questions at ${times.join(" ")}`;
/** For each row, the piece that is not quiet: the time with the old gate, or an empty place. */
const rowsInWords = (rows: readonly { readonly pieces: readonly string[] }[]): string =>
  rows.map(({ pieces }) => pieces.filter((one) => /[!.?]/.test(one)).join("")).join(" ");
const costBy = ({ every, calls }: Choice): string => {
  const { questions } = live(60, every, false);
  const asked = questions === 0 ? "no questions" : `${questions} questions in one hour`;
  return calls ? `${asked}, 1 call for each change` : asked;
};

const timeOf = (row: number): string => `9:${String(TIMES[row]).padStart(2, "0")}`;
/** The times beside the rows that are bright. */
const brightTimeIn = (picture: Picture): string =>
  picture.labels
    .filter(({ key, parts }) => {
      const tone = parts[0]?.tone;
      const ink = typeof tone === "object" ? (tone.k < 0.5 ? tone.from : tone.to) : tone;
      return /^row \d+ time$/.test(key) && ink === "text";
    })
    .map(({ key }) => textOf(picture, key) ?? "")
    .join(" ");

describe("the picture", () => {
  it("shows the hours of the second way, for each choice of the last step", () => {
    for (const choice of CHOICES) {
      for (const { form, picture } of formsOf(paramsOf(choice))) {
        expect(stripsIn(picture), form).toEqual(rowsBy(choice));
        expect(questionsIn(picture), form).toEqual(linesBy(choice));
        expect(numberIn(picture), form).toBe(`longest ${longestBy(choice)}`);
        expect(wordsAt(picture, "cost"), form).toBe(costBy(choice));
        // Only the time of the row without its call is bright.
        const { calls, lost } = choice;
        expect(brightTimeIn(picture), form).toBe(calls && lost !== null ? timeOf(lost) : "");
      }
    }
  });

  it("names the time of each question, and each time is at its place", () => {
    for (let shot = 0; shot < FILM.names.length; shot += 1) {
      for (const every of EVERY) {
        for (const { form, picture } of formsOf({
          ...NOTHING,
          shot,
          every: EVERY.indexOf(every),
        })) {
          const time = clockIn(picture);
          const axis = picture.labels.filter(({ key }) => key.startsWith("time "));
          const named = axis.map((text) => {
            const [[left, high], [right]] = lettersOf(text);
            const words = textOf(picture, text.key) ?? "";
            const [hour = 0, minute = 0] = words.split(":").map(Number);
            expect(60 * (hour - 9) + minute, `${form} ${words}`).toBeCloseTo(
              time((left + right) / 2),
              6,
            );
            for (const { key } of picture.surfaces.filter(({ tone }) => tone === "phone")) {
              expect(high).toBeGreaterThan(boxOf(picture, key).bottom);
            }
            return 60 * (hour - 9) + minute;
          });
          const questions = questionsIn(picture);
          expect(named, form).toEqual([0, ...(questions.length > 0 ? questions : [20, 40, 60])]);
          // The time of the change is above the end of the old gate.
          const change = picture.labels.find(({ key }) => key === "change");
          const isRows = stripsIn(picture).length === ROWS.length;
          expect(change !== undefined, `${form} ${shot}`).toBe(!isRows && shot >= shotOf("change"));
          // In the rows, the words are only the times of the changes, and a gate has no room.
          const words = picture.labels.map(({ key }) => textOf(picture, key));
          expect(words.includes("change at")).toBe(isRows);
          expect(words.some((one) => one?.startsWith("gate"))).toBe(!isRows);
          if (change !== undefined) {
            const [[left], [right, low]] = lettersOf(change);
            expect(textOf(picture, "change")).toBe("9:26");
            expect(near(time((left + right) / 2))).toBe(26);
            expect(low).toBeLessThan(boxOf(picture, "airline before").top);
          }
        }
      }
    }
  });

  it("has a call from the change at the airline to the end of the old copy", () => {
    for (let shot = 0; shot < FILM.names.length; shot += 1) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot })) {
        const calls = picture.lines.filter(({ tone }) => tone === "airline");
        expect(calls, `${form} ${shot}`).toHaveLength(shot === shotOf("call") ? 1 : 0);
        for (const { points } of calls) {
          const [from, to] = [points[0] ?? [0, 0], points.at(-1) ?? [0, 0]];
          const [airline, phone] = ["airline after", "row 5 old"].map((key) => boxOf(picture, key));
          const time = clockIn(picture);
          expect([from, to].map(([x]) => time(x))).toEqual([
            expect.closeTo(26, 6),
            expect.closeTo(27, 6),
          ]);
          expect(from[1]).toBeGreaterThan(airline?.bottom ?? 99);
          expect(to[1]).toBeLessThan(phone?.top ?? -99);
          expect(to[1] - from[1]).toBeGreaterThan(5);
        }
      }
    }
  });

  it("has no moment at which an old piece goes past the line of a question", () => {
    for (let shot = shotOf("asks"); shot <= shotOf("try"); shot += 0.02) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot })) {
        const full = picture.lines.filter(
          ({ key, points }) =>
            key.startsWith("question") &&
            // The line goes through all rows, or from strip to strip.
            Math.abs((points[0]?.[1] ?? 0) - (points[1]?.[1] ?? 0)) >
              (form === "wide" ? 14.9 : 13.9),
        );
        const time = clockIn(picture);
        for (const { key } of picture.surfaces.filter((surface) => / old$/.test(surface.key))) {
          const { left, right } = boxOf(picture, key);
          const cut = full.filter(({ points: [first] }) => {
            const x = first?.[0] ?? 0;
            return time(left) < time(x) - 0.3 && time(right) > time(x) + 0.3;
          });
          expect(
            cut.map((line) => `${line.key} ${key}`),
            `${form} ${shot}`,
          ).toEqual([]);
        }
      }
    }
  });

  it("has no strip below the names while the rows go to their places", () => {
    for (let shot = shotOf("asks"); shot <= shotOf("call"); shot += 0.02) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot })) {
        for (const text of picture.labels.filter(({ key }) => /^(Airline|Phone)$/.test(key))) {
          const [[left, top], [right, bottom]] = lettersOf(text);
          const below = picture.surfaces.filter(({ key }) => {
            const box = boxOf(picture, key);
            return box.left < right && box.right > left && box.top < bottom && box.bottom > top;
          });
          expect(
            below.map(({ key }) => key),
            `${form} ${shot} ${text.key}`,
          ).toEqual([]);
        }
      }
    }
  });

  it("brings the other rows out from below the row of the story", () => {
    const start = shotOf("asks");
    const order = (picture: Picture, key: string) =>
      picture.surfaces.findIndex((surface) => surface.key === key);
    for (const { picture } of formsOf({ ...NOTHING, shot: start + 0.4 })) {
      const rows = ROWS.filter((row) => order(picture, `row ${row} old`) >= 0);
      expect(rows).toEqual(ROWS);
      for (const row of ROWS.filter((one) => one !== 5)) {
        expect(order(picture, `row ${row} old`)).toBeLessThan(order(picture, "row 5 before"));
        expect(picture.surfaces[order(picture, `row ${row} old`)]?.strength).toBe(1);
      }
    }
  });

  it("has cream only for the longest time", () => {
    expect(tones).toEqual({
      airline: "sym-1",
      phone: "sym-2",
      answer: "sym-3",
      text: "fg",
      dark: "dark",
      muted: "muted",
      button: "region",
      chosen: "muted",
    });
    for (let n = 0; n <= FILM.names.length - 1; n += 0.05) {
      for (const { form, picture } of formsOf({ ...NOTHING, shot: n })) {
        for (const label of labelsOf(picture)) {
          const [tone] = label.parts.map((part) => part.tone);
          if (tone === "answer" || (typeof tone === "object" && tone.to === "answer")) {
            expect(label.key, `${form} ${n}`).toMatch(/^number/);
            const at = [Math.floor(n), Math.ceil(n)].map((i) => FILM.at(i).after.word);
            expect(at, `${form} ${n}`).toContain("longest");
          }
        }
        expect(picture.surfaces.some(({ tone }) => tone === "answer")).toBe(false);
      }
    }
  });

  it("asks with three answers, and does not show the right one", () => {
    for (const { form, picture } of formsOf(paramsAt(askAt()))) {
      expect(picture.areas.map(({ label, set }) => [label, set])).toEqual([
        ["1 minute", { value: 1 }],
        ["20 minutes", { value: 2 }],
        ["no limit", { value: 3 }],
      ]);
      expect(stripsIn(picture)[4], form).toEqual({
        name: "9:21",
        pieces: ["0-21", "?"],
      });
      expect(numberIn(picture)).toBe("");
      expect(questionsIn(picture)).toEqual([]);
    }
  });

  it("has a click for each choice", () => {
    const names = ["no questions", "every 30 min", "every 20 min", "every 10 min"];
    expect([...BUTTONS, SWITCH]).toEqual([...names, "the airline calls"]);
    for (const choice of CHOICES) {
      for (const { form, picture } of formsOf(paramsOf(choice))) {
        const next = picture.areas.map((area) => {
          const to = { ...paramsOf(choice), ...area.set };
          // A click does something. If the picture shows its choice now, it goes back to the steps.
          expect(area.pressed === true).toBe(
            Object.entries(paramsOf(choice)).every(
              ([key, value]) => to[key as keyof typeof to] === value,
            ),
          );
          return { label: area.label, to };
        });
        expect(areasOnAreas(picture.areas)).toEqual([]);
        const rows = ROWS.map((row) => {
          const isLost = choice.calls && choice.lost === row;
          return {
            label: `The call of ${timeOf(row)} ${isLost ? "arrives" : "is lost"}`,
            to: paramsOf({ ...choice, calls: true, lost: isLost ? null : row }),
          };
        });
        expect(next, form).toEqual([
          ...rows,
          ...names
            .map((label, i) => ({ label, to: paramsOf({ ...choice, every: EVERY[i] ?? 0 }) }))
            .filter(({ label }) => choice.every !== 20 || label !== "every 20 min"),
          {
            label: choice.calls ? "The airline does not call" : "The airline calls",
            to: paramsOf({ ...choice, calls: !choice.calls }),
          },
        ]);
        // The buttons of the choice are bright, and the others are not.
        const on = picture.surfaces
          .filter(({ tone }) => tone === "chosen")
          .map(({ key }) => textOf(picture, key));
        expect(on, form).toEqual([
          names[EVERY.indexOf(choice.every)],
          ...(choice.calls ? ["the airline calls"] : []),
        ]);
        // The area of a row is around the whole row and its time.
        for (const { key, corners } of picture.areas.filter((area) => /^row/.test(area.key))) {
          const [[left, top] = [0, 0], , [right, bottom] = [0, 0]] = corners;
          const box = {
            left: left - 0.1,
            top: top - 0.1,
            right: right + 0.1,
            bottom: bottom + 0.1,
          };
          const label = picture.labels.find((text) => text.key === `${key} time`);
          expect(label !== undefined && lettersOf(label).every((at) => isIn(at, box))).toBe(true);
          const { left: from, right: to, top: high, bottom: low } = boxOf(picture, `${key} old`);
          expect(isIn([from, high], box) && isIn([to, low], box)).toBe(true);
        }
      }
    }
  });

  it("has nothing to click in the other shots and while the picture moves", () => {
    const clicks = ["ask", "try"].map(shotOf);
    for (let shot = 0; shot <= FILM.names.length - 1; shot += 0.25) {
      if (!clicks.includes(shot)) {
        for (const { picture } of formsOf({ ...NOTHING, shot })) {
          expect(picture.areas, `${shot}`).toEqual([]);
        }
      }
    }
  });

  const params: fc.Arbitrary<HoursParams> = fc.record({
    shot: fc.integer({ min: 0, max: (FILM.names.length - 1) * 20 }).map((n) => n / 20),
    value: fc.nat(ANSWERS.length),
    every: fc.nat(EVERY.length - 1),
    calls: fc.nat(1),
    lost: fc.nat(12),
  });
  test.prop([params])("is in the frame, and no text lies on another text or on a pill", (p) => {
    // The last step comes more often, because it has the most choices.
    for (const some of [p, { ...p, shot: shotOf("try") }]) {
      for (const { form, picture, right } of formsOf(some)) {
        expect(outsideOf(picture, right), form).toEqual([]);
        expect(textsOnTexts(picture), form).toEqual([]);
        expect(doubleKeys(picture), form).toEqual([]);
        // Each pill has its own words only, and lies on nothing.
        const pills = picture.surfaces.filter(({ tone }) => tone === "button" || tone === "chosen");
        for (const { key } of pills) {
          const box = boxOf(picture, key);
          const over = picture.labels.filter((text) => {
            const [[x0, y0], [x1, y1]] = lettersOf(text);
            return x0 < box.right && x1 > box.left && y0 < box.bottom && y1 > box.top;
          });
          expect(
            over.map((text) => text.key),
            form,
          ).toEqual([key]);
          const beside = picture.surfaces.filter((other) => {
            const { left, right: end, top, bottom } = boxOf(picture, other.key);
            return left < box.right && end > box.left && top < box.bottom && bottom > box.top;
          });
          expect(
            beside.map((other) => other.key),
            form,
          ).toEqual([key]);
        }
      }
    }
  });
});

const paramsAt = (t: number) => scene.frame(t, {}).params as unknown as HoursParams;
const stepOf = (id: string) => {
  const found = scene.steps.find((one) => one.id === id);
  if (found === undefined) {
    throw new Error(`There is no step ${id}.`);
  }
  return found;
};
/** A moment at which the scene waits for the answer. */
function askAt(): number {
  const { start, end } = stepOf("lost");
  for (let t = end; t > start; t -= 0.05) {
    if (paramsAt(t).shot === shotOf("ask")) {
      return t - 0.2;
    }
  }
  throw new Error("The scene has no question.");
}

describe("the film", () => {
  it("has no jump: no part comes or goes at once", () => {
    for (const form of ["drawing", "tall"] as const) {
      // 40 pictures for each part of 4 seconds are enough, because the search goes on in a large change.
      const at = (part: number) => model(paramsAt(part * 4))[form];
      expect(jumpsOf(at, scene.duration / 4, "lines too")).toEqual([]);
    }
  });

  it("shows what the caption says, at each moment of rest", () => {
    const seen: Record<string, string[]> = {};
    for (let t = 0.05; t < scene.duration; t += 0.1) {
      const p = paramsAt(t);
      const { caption } = scene.frame(t, {});
      seen[caption] ??= [];
      if (Number.isInteger(p.shot)) {
        const [first, second] = formsOf(p).map(({ picture }) => {
          for (const { key, strength } of [...picture.labels, ...picture.surfaces]) {
            expect(strength, `${caption} ${key}`).toBe(1);
          }
          const strips = stripsIn(picture);
          const state = [
            ...(strips.length > 2
              ? [rowsInWords(strips)]
              : strips.map(({ name, pieces }) => `${name}: ${pieces.join(", ")}`)),
            linesInWords(questionsIn(picture)),
            brightTimeIn(picture),
            numberIn(picture),
            wordsAt(picture, "cost"),
            noteIn(picture),
          ];
          return state.filter((part) => part !== "").join(" | ");
        });
        expect(second).toBe(first);
        if (first !== undefined && seen[caption].at(-1) !== first) {
          seen[caption].push(first);
        }
      }
    }
    /** Twelve rows with their lines, the longest time and the messages, from the second way. */
    const hours = (choice: Choice, ...more: string[]) => [
      [
        rowsInWords(rowsBy(choice)),
        linesInWords(linesBy(choice)),
        choice.lost === null ? "" : timeOf(choice.lost),
        `longest ${longestBy(choice)}`,
        costBy(choice),
        ...more,
      ]
        .filter((part) => part !== "")
        .join(" | "),
    ];
    const without = (texts: string[], word: RegExp) =>
      texts.map((text) =>
        text
          .split(" | ")
          .filter((part) => !word.test(part))
          .join(" | "),
      );
    const asks = (every: number): Choice => ({ every, calls: false, lost: null });
    const told: Choice = { every: 0, calls: true, lost: null };
    const lost: Choice = { ...told, lost: 4 };
    const both: Choice = { ...lost, every: 20 };
    // The row of 9:21 has a question mark, and nobody sees an end.
    const open = without(hours(lost), /^longest/).map((text) => text.replace("21-63!...", "?"));
    expect(open[0]).toContain("?");
    expect(seen).toEqual({
      "Your flight leaves from gate 5.": ["Airline: 0-17! gate 5"],
      "Your phone keeps a copy of it.": ["Airline: 0-22 gate 5 | Phone: 0-22! gate 5"],
      "At 9:26, the gate changes to 8.": [
        "Airline: 0-26 gate 5, 26-46! gate 8 | Phone: 0-46 gate 5",
      ],
      "The phone still says gate 5.": [
        "Airline: 0-26 gate 5, 26-63 gate 8 | Phone: 0-26 gate 5, 26-63! gate 5, ... | Nobody has told the phone, and it has not asked.",
      ],
      "The phone asks every 20 minutes.": [
        "Airline: 0-26 gate 5, 26-63 gate 8 | Phone: 0-26 gate 5, 26-40! gate 5, 40-63 gate 8 | questions at 20 40 60 | old for 14 min | 3 questions in one hour | The question of 9:20 came too early. The next one, at 9:40, brings the new gate.",
      ],
      "The change can come at any time.": without(
        hours(asks(20), "Each row is the same hour. Only the time of the change is another one."),
        /^longest/,
      ),
      "The copy is old for under 20 min.": hours(
        asks(20),
        "The longest pieces begin just after a question.",
      ),
      "Every 10 minutes: under 10 min.": hours(
        asks(10),
        "The time is shorter, but two times as many questions go out, also if nothing changes.",
      ),
      "File systems do this, too.": without(
        hours(
          asks(10),
          "NFS asks if its copy of a file is old. On Linux, it then waits 3 to 60 seconds.",
        ),
        /^longest|questions in/,
      ),
      // First all rows, and then one hour again.
      "Now the phone asks nothing.": [
        ...without(hours(asks(0)), /^longest/),
        "Airline: 0-26 gate 5, 26-63 gate 8 | Phone: 0-26 gate 5, 26-63! gate 5, ... | no questions",
      ],
      "Instead, the airline calls it.": [
        "Airline: 0-26 gate 5, 26-63! gate 8 | Phone: 0-26 gate 5, 26-27!, 27-63 gate 8 | old for 1 min | no questions, 1 call for each change | The call takes a minute. The airline needs a list of all phones that have a copy.",
      ],
      "So the copy is old for 1 minute.": hours(
        told,
        "The airline promises to call. In the file system AFS, this promise is named a callback.",
      ),
      "Then the call of 9:21 is lost.": open,
      "How long is this copy old now?": open,
      "No limit: the phone hears nothing.": hours(
        lost,
        "For the phone, a lost call looks the same as an hour without a change.",
      ),
      "So let the phone also ask.": hours(
        both,
        "In all other rows, the call arrives. There, the copy is old for one minute only.",
      ),
      "Now it is under 20 min again.": hours(
        both,
        "The file system AFS did both. Its computers also asked every ten minutes.",
      ),
      "Click another row to lose its call.": hours(both),
    });
  });

  it("replies to each answer", () => {
    const reply = (value: number) => captionsOf(scene, "lost", { value })[2];
    expect([1, 2, 3].map(reply)).toEqual([
      "No, no limit: it hears nothing.",
      "No, no limit: it hears nothing.",
      "Right, no limit: it hears nothing.",
    ]);
  });

  it("says what each choice of a person does", () => {
    const { start, end } = stepOf("try");
    const captions = CHOICES.map((choice) => {
      const { every, calls, lost } = paramsOf(choice);
      const { caption } = scene.frame((start + end) / 2, { every, calls, lost });
      const line = typeset("caption", CAPTION, caption, "text", "title", { anchor: "start" });
      expect(edgesOf(line)[1], caption).toBeLessThan(800 / 9);
      if (every === FIRST.every && calls === FIRST.calls && lost === FIRST.lost) {
        expect(caption).toBe("Click another row to lose its call.");
        return caption;
      }
      const isLost = choice.calls && choice.lost !== null;
      const longest = longestBy(choice);
      const until = isLost ? minuteOf(rowBy(choice, choice.lost ?? 0).until) : null;
      const time = timeOf(choice.lost ?? 0);
      if (!choice.calls) {
        expect(caption).toBe(
          choice.every === 0
            ? "Nobody says anything: no limit."
            : `Only questions: under ${choice.every} min.`,
        );
        expect(longest).toBe(choice.every === 0 ? "no limit" : `${choice.every - 1} min`);
      } else if (!isLost) {
        expect(caption).toBe("All calls arrive: 1 minute.");
        expect(longest).toBe("1 min");
      } else if (until === null) {
        expect(caption).toBe(`The call of ${time} is lost: no limit.`);
        expect(longest).toBe("no limit");
      } else {
        const hears = until === 60 ? "10:00" : `9:${until}`;
        expect(caption).toBe(`Lost, but the phone asks at ${hears}.`);
      }
      return caption;
    });
    expect(new Set(captions).size).toBeGreaterThan(15);
  });
});
