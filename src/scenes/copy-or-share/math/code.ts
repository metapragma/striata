/** The rows of the code. `x` and its type have one color, and `y` and its type the other one. */
import {
  edgesOf,
  type Label,
  type Line,
  lineBelow,
  type Part,
  type Place,
  typeset,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import type { Shot } from "./film";
import type { Form } from "./form";
import type { Program } from "./program";
import type { Tone } from "./tones";

type Words = readonly Part<Tone>[];
const plain = (text: string): Part<Tone> => ({ text, tone: "text" });
const outer = (text: string): Part<Tone> => ({ text, tone: "outer" });
const own = (text: string): Part<Tone> => ({ text, tone: "own" });

const HEAD_WORDS: Readonly<Record<"plain" | "letters", Words>> = {
  plain: [plain("f = ("), outer("x"), plain(") => {")],
  letters: [
    plain("f = <"),
    outer("X"),
    plain(">("),
    outer("x"),
    plain(": "),
    outer("X"),
    plain(") => {"),
  ],
};
const BODY: Words = [plain("print("), own("y"), plain("); return "), outer("x"), plain(" }")];
const LOG: Words = [plain("log = ("), own("y"), plain(") => {")];
const LOG_WITH_LETTERS: Words = [
  plain("log = <"),
  own("Y"),
  plain(">("),
  own("y"),
  plain(": "),
  own("Y"),
  plain("): "),
  outer("X"),
  plain(" => {"),
];

/** How far each line of the code is inside. */
const DEPTHS = [0, 1, 2, 1, 1, 0, 0];

/** A call of `log` with a value. The value has the color of `y`. */
interface Call {
  readonly before: string;
  readonly value: string;
  readonly after: string;
}

/** A value in the code that a person can change: its number, and the corners of its place. */
export interface Changeable {
  readonly i: 0 | 1;
  readonly from: Place;
  readonly to: Place;
}

export function drawCode(
  { code: { size, left, inside, y } }: Form,
  shot: Shot,
  { values: [first, second] }: Program,
): {
  readonly labels: readonly Label<Tone>[];
  readonly lines: readonly Line<Tone>[];
  readonly values: readonly Changeable[];
} {
  const row = (key: string, i: number, words: Words, strength: number): Label<Tone> =>
    typeset<Tone>(
      `code ${key}`,
      [left + (DEPTHS[i] ?? 0) * inside, y[i] ?? 0],
      words,
      "text",
      "note",
      {
        anchor: "start",
        size,
        strength,
      },
    );
  const [plainly, letters] = [afterOther(1 - shot.letters), afterOther(shot.letters)];
  const calls: readonly (readonly [key: string, i: 0 | 1, call: Call, strength: number])[] = [
    ["first", 0, { before: "log(", value: first, after: ")" }, afterOther(1 - shot.trim)],
    [
      "first with trim",
      0,
      { before: "trim(log(", value: first, after: "))" },
      afterOther(shot.trim),
    ],
    ["second", 1, { before: "log(", value: second, after: ")" }, 1],
  ];
  const rows = calls.map(([key, i, { before, value, after }, strength]) => {
    const seen = strength * shot.uses;
    const label = row(key, i + 3, [plain(before), own(value), plain(after)], seen);
    const [start, end] = [before, before + value].map(
      (words) => edgesOf(row(key, i + 3, [plain(words)], 1))[1],
    ) as [number, number];
    // Only the letters of the value, for the line below them.
    const mark = lineBelow<Tone>(
      row(key, i + 3, [plain(before + value)], 1),
      "text",
      seen * shot.free,
    );
    const line: Line<Tone> = {
      ...mark,
      points: mark.points.map(([x, at]): Place => [Math.max(x, start + 0.1 * size), at]),
    };
    // A short value also has a place that a finger can hit.
    const half = Math.max(end - start + 0.7 * size, 1.6 * size) / 2;
    const middle = (start + end) / 2;
    const place: Changeable = {
      i,
      from: [middle - half, (y[i + 3] ?? 0) - 1.15 * size],
      to: [middle + half, (y[i + 3] ?? 0) + 0.55 * size],
    };
    return { label, line, place, seen };
  });
  return {
    labels: [
      row("f", 0, HEAD_WORDS.plain, plainly),
      row("f with letters", 0, HEAD_WORDS.letters, letters),
      row("log", 1, LOG, plainly),
      row("log with letters", 1, LOG_WITH_LETTERS, letters),
      ...rows.map(({ label }) => label),
      row("body", 2, BODY, 1),
      row("end", 5, [plain("}")], shot.uses),
      row("call", 6, [plain("f("), outer("5"), plain(")")], shot.uses),
    ],
    lines: rows.map(({ line }) => line),
    values: rows.filter(({ seen }) => seen === 1).map(({ place }) => place),
  };
}
