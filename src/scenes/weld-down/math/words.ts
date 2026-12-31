/** A type as text. The font of the picture has no arrow, so each arrow is a line. */
import {
  edgesOf,
  type Label,
  type Line,
  type Paint,
  type Place,
  typeset,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { HALF } from "../../../math/parts";
import type { Shot } from "./film";
import type { Form } from "./form";
import { type Case, type Layout, widthOf } from "./layout";
import type { Tone } from "./tones";
import { ARROW, type Choice, type Result, type Slot } from "./types";

type Text = Label<Tone>;

/** An arrow as a line: the shaft, and then the two sides of its head. */
export function arrowLine(
  key: string,
  [left, y]: Place,
  width: number,
  tone: Paint<Tone>,
  strength: number,
): Line<Tone> {
  const tip: Place = [left + width, y];
  const side = (way: number): Place => [left + width * 0.66, y + way * width * 0.26];
  return {
    key,
    points: [[left, y], tip, side(-1), tip, side(1)],
    width: width * 0.085,
    tone,
    strength,
  };
}

/** A piece of a type as text. An arrow is a line, because the font of the picture has none. */
interface Piece {
  readonly key: string;
  readonly words: string;
  readonly tone: Tone;
  readonly strength: number;
  /** The place of the right type that a person can change: its first and its last piece. */
  readonly opens?: Slot | undefined;
  readonly closes?: Slot | undefined;
}

/** The space beside an arrow, and the length of an arrow, as a part of the size. */
const BESIDE = 0.26;
const LENGTH = 0.76;
const PILL = 0.22;
const LETTER_GAP = 0.1;

/** The ground of a place that a person can change. */
interface Pill {
  readonly slot: Slot;
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
}

/** A type in one line of text, from its left end on its baseline. */
export function writeType(
  key: string,
  [left, y]: Place,
  size: number,
  pieces: readonly Piece[],
  pill: number,
) {
  let x = left;
  let start = left;
  const labels: Text[] = [];
  const lines: Line<Tone>[] = [];
  const pills: Pill[] = [];
  const room = pill * PILL * size;
  for (const { key: name, words, tone, strength, opens, closes } of pieces) {
    if (opens !== undefined) {
      start = x;
      x += room;
    }
    if (words === ARROW) {
      const from: Place = [x + BESIDE * size, y - 0.27 * size];
      lines.push(arrowLine(`${key} ${name}`, from, LENGTH * size, tone, strength));
      x = from[0] + (LENGTH + BESIDE) * size;
    } else {
      const text = typeset<Tone>(`${key} ${name}`, [x, y], words, tone, "value", {
        anchor: "start",
        size,
        strength,
      });
      labels.push(text);
      x = edgesOf(text)[1] + LETTER_GAP * size;
    }
    if (closes !== undefined) {
      x += room;
      pills.push({ slot: closes, at: [start, y - 0.95 * size], size: [x - start, 1.35 * size] });
    }
  }
  return { labels, lines, pills, right: x };
}

/** The pieces of "(input → result) → last". `above`: how well the outer function shows. */
export function piecesOf(
  [first, second, last]: readonly [string, string, string],
  { word, sign }: { readonly word: Tone; readonly sign: Tone },
  strength: number,
  above: number,
): readonly Piece[] {
  const outer = strength * above;
  return [
    { key: "open", words: "(", tone: sign, strength: outer },
    { key: "first", words: first, tone: word, strength, opens: "a", closes: "a" },
    { key: "inner arrow", words: ARROW, tone: sign, strength },
    { key: "second", words: second, tone: word, strength, opens: "b", closes: "b" },
    { key: "close", words: ")", tone: sign, strength: outer },
    { key: "arrow", words: ARROW, tone: sign, strength: outer },
    ...(last === ARROW
      ? [
          { key: "last open", words: "(", tone: sign, strength: outer, opens: "c" as const },
          { key: "last input", words: "Z", tone: word, strength: outer },
          { key: "last arrow", words: ARROW, tone: sign, strength: outer },
          { key: "last result", words: "Z", tone: word, strength: outer },
          { key: "last close", words: ")", tone: sign, strength: outer, closes: "c" as const },
        ]
      : [
          {
            key: "last",
            words: last,
            tone: word,
            strength: outer,
            opens: "c" as const,
            closes: "c" as const,
          },
        ]),
  ];
}

export const wordFor = (choice: Choice): string => (choice === "function" ? ARROW : choice);

/** Why no type fits: two known types that are not the same, or a type that is a part of itself. */
export function drawFail(form: Form, one: Case, { spots }: Layout, result: Result, shot: Shot) {
  if (result.kind === "fits" || shot.answer === 0) {
    return { labels: [], lines: [] };
  }
  const { size, side } = form.fails;
  const strength = afterOther(shot.answer);
  const words =
    result.kind === "ring"
      ? ["Z", "=", "Z", ARROW, "Z"]
      : result.words.flatMap((word, i) => [
          ...(i === 0 ? [] : ["≠"]),
          ...(word === ARROW ? ["Z", ARROW, "Z"] : [word]),
        ]);
  const pieces = words.map(
    (text, i): Piece => ({ key: `${i}`, words: text, tone: "answer", strength }),
  );
  const spaced = (at: Place) => {
    // The two signs "=" and "≠" have the space of an arrow beside them.
    let x = at[0];
    const parts = pieces.map((piece) => {
      const isSign = piece.words === "=" || piece.words === "≠";
      const line = writeType("fail", [x + (isSign ? BESIDE * size : 0), at[1]], size, [piece], 0);
      x = line.right + (isSign ? BESIDE * size : 0);
      return line;
    });
    return { parts, width: x - at[0] };
  };
  const { width } = spaced([0, 0]);
  const edges = [...one.graph.keys()]
    .filter((id) => !id.includes(" "))
    .map((id) => (spots[id]?.[0] ?? 0) + widthOf(form, one.graph, id) / 2);
  const [middle] = result.block
    .map((id) => spots[id]?.[0] ?? 0)
    .sort((a, b) => a - b)
    .slice(-1);
  const at: Place =
    side === "beside"
      ? [
          Math.min(Math.max(...edges) + form.pad + 5, form.half - width),
          form.rows.part + HALF * size,
        ]
      : [Math.min((middle ?? 0) - width / 2, form.half - width), form.fails.y];
  const { parts } = spaced(at);
  return {
    labels: parts.flatMap(({ labels }) => labels),
    lines: parts.flatMap(({ lines }) => lines),
  };
}
