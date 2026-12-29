/**
 * Placeholder scene: the sum of the first odd numbers is a square.
 *
 * Row k has 2k - 1 cells. The right half of each row turns up about the middle
 * cell. Then the row is a corner around the rows before it, and all rows
 * together are a square.
 *
 * Pure mathematics. No graphics imports and no DOM.
 */
import {
  type Area,
  between,
  type Drawing,
  inkOn,
  LABEL_STYLES,
  type Label,
  type Line,
  type Place,
  shifted,
  typeset,
  visible,
} from "../../math/drawing";
import { clamp, mix, smooth, staggered, unit } from "../../math/motion";
import { cutOut, roundedBox } from "../../math/outline";

/** How many rows the person can select. */
export const ROWS = [4, 5, 6] as const;

/** What a color means in this scene. */
export type Tone = "cell" | "quiet" | "side" | "answer" | "text" | "dark" | "muted" | "ground";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SquaresParams = {
  /** An index in ROWS. */
  readonly rows: number;
  /** 0: rows. 1: the square. */
  readonly bend: number;
  /** From 0 to 1: the square makes room, then its side comes, then the number of cells. */
  readonly side: number;
  /** 1: each second row is quiet. */
  readonly tint: number;
  /** The row that is pointed at, from 1. 0: none. */
  readonly pick: number;
  /** The answer of the person. -1: none. */
  readonly guess: number;
};

export interface SquaresModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly rows: number;
  /** The number of cells in each row: 1, 3, 5, ... */
  readonly odd: readonly number[];
  readonly cells: number;
  /** The row that is pointed at and its number of cells, or null. */
  readonly picked: { readonly row: number; readonly cells: number } | null;
}

/** The places of one form of the picture. */
interface Form {
  /** The length of the longest row. While it turns, it needs a little more room at its right end. */
  readonly width: number;
  /** The middle of the rows, at first and when the answer is there. */
  readonly alone: Place;
  readonly beside: Place;
  /** The number of cells, and the word and the note next to it. A place is an end of the letters, on their baseline. */
  readonly number: Pick<Label<Tone>, "at" | "anchor" | "size">;
  readonly word: Place;
  readonly note: Place;
}

const WIDE: Form = {
  width: 90,
  alone: [0, 5],
  beside: [-27, -1],
  number: { at: [28, 17], anchor: "start", size: LABEL_STYLES.giant.size },
  word: [28, 31],
  note: [28, 40],
};

const TALL: Form = {
  width: 72,
  alone: [0, 0],
  beside: [0, -26],
  number: { at: [11, 40], anchor: "end", size: 40 },
  word: [13, 40],
  note: [13, 47],
};

/** The space between two cells, and between the square and the bar for its side. */
const GAP = 0.8;
/** The size of a number in a cell of size 1, and from the middle of its digits to its baseline. */
const NUMBER = { size: 0.62, down: 0.22 };
const BAR = { below: 2.5, height: 6 };

/** One row at a moment: the middle cell, and the direction of its right half. */
interface Row {
  readonly k: number;
  /** From one cell to the next. */
  readonly step: number;
  readonly middle: Place;
  /** From (1, 0), along the row, to (0, -1), up. */
  readonly right: Place;
}

function rowAt(k: number, count: number, bend: number, step: number, [x, y]: Place): Row {
  const turn = smooth(staggered(bend, k - 1, count, 1.6));
  const angle = (turn * Math.PI) / 2;
  const down = (k - 1 - (count - 1) / 2) * step;
  return {
    k,
    step,
    // In the square, the middle cells are on the diagonal.
    middle: [x + mix(0, down, turn), y + down],
    right: [Math.cos(angle), -Math.sin(angle)],
  };
}

/** The middle of each cell of a row, from the left end to the right end. */
function cellsOf({ k, step, middle, right }: Row): readonly Place[] {
  return Array.from({ length: 2 * k - 1 }, (_, i) => {
    const c = i - (k - 1);
    return c <= 0
      ? shifted(middle, c * step, 0)
      : shifted(middle, c * step * right[0], c * step * right[1]);
  });
}

/** The outline around a row. At bend 1 it is the outline of a corner. */
function outlineOf({ k, step, middle, right }: Row): readonly Place[] {
  const half = step / 2;
  const end = (k - 1) * step + half;
  const [rx, ry] = right;
  // From the middle of the right end to its lower edge: a quarter turn from `right`.
  const [nx, ny] = [-ry * half, rx * half];
  return [
    shifted(middle, -end, half),
    shifted(middle, -end, -half),
    shifted(middle, -nx, -half),
    shifted(middle, rx * end - nx, ry * end - ny),
    shifted(middle, rx * end + nx, ry * end + ny),
    shifted(middle, nx, half),
  ];
}

/**
 * The bar for the side of the square, from its left end to `end`. It is as long
 * as the side, and thin lines divide it into parts that are as long as a cell.
 */
function barOf([x, y]: Place, count: number, step: number, end: number) {
  const [length, r] = [count * step, BAR.height / 2];
  const left = x - length / 2;
  const seams = Array.from({ length: count - 1 }, (_, i) => left + (i + 1) * step);
  const whole = roundedBox([x, y], [length, BAR.height], [r, r, r, r]);
  return {
    whole,
    outline: cutOut(whole, left, end),
    seams: seams
      .filter((seam) => seam < end)
      .map(
        (seam): Line<Tone> => ({
          key: `seam-${seam}`,
          points: [
            [seam, y - r],
            [seam, y + r],
          ],
          width: 0.35,
          tone: "ground",
          strength: 1,
        }),
      ),
  };
}

/** One form of the picture. `pick` is 0 or the number of a row. */
function draw(form: Form, params: SquaresParams, count: number, pick: number): Drawing<Tone> {
  // The end has three parts, one after the other: the rows make room, the side grows, the number comes.
  const part = (index: number): number => smooth(staggered(params.side, index, 3));
  const [room, grown, answer] = [part(0), part(1), part(2)];
  const middle = between(form.alone, form.beside, room);
  const step = form.width / (2 * count - 1);
  const rows = Array.from({ length: count }, (_, i) =>
    rowAt(i + 1, count, unit(params.bend), step, middle),
  );
  // A bright row is a row that the scene talks about now.
  const bright = (row: Row): boolean =>
    pick === 0 ? params.tint < 0.5 || row.k % 2 === 1 : row.k === pick;

  const half = (count * step) / 2;
  const [left, right] = [middle[0] - half, middle[0] + half];
  const below = middle[1] + half + BAR.below + BAR.height / 2;
  const { outline, whole, seams } = barOf([middle[0], below], count, step, mix(left, right, grown));

  const labels: Label<Tone>[] = [
    ...rows.map((row) =>
      typeset<Tone>(
        `odd-${row.k}`,
        shifted(row.middle, 0, NUMBER.down * step),
        `${2 * row.k - 1}`,
        inkOn(bright(row) ? 1 : 0),
        "count",
        { size: NUMBER.size * step, strong: row.k === pick },
      ),
    ),
    typeset<Tone>(
      "side",
      [left - 2.5, below + 2],
      [{ text: "side", tone: "text", dot: "side" }],
      "text",
      "name",
      { anchor: "end", strength: grown },
    ),
    typeset<Tone>("length", [right + 2.5, below + 2], `${count}`, "text", "name", {
      anchor: "start",
      strength: grown,
    }),
    typeset<Tone>("cells", form.number.at, `${count * count}`, "answer", "giant", {
      ...form.number,
      strength: answer,
    }),
    typeset<Tone>("word", form.word, "cells", "text", "title", {
      anchor: "start",
      strength: answer,
    }),
    typeset<Tone>("guess", form.note, `your answer: ${params.guess}`, "muted", "note", {
      anchor: "start",
      strength: params.guess >= 0 ? 1 : 0,
    }),
  ];

  return {
    boxes: rows.flatMap((row) =>
      cellsOf(row).map((at) => ({
        at,
        size: [step - GAP, step - GAP] as const,
        tone: bright(row) ? ("cell" as const) : ("quiet" as const),
      })),
    ),
    surfaces:
      grown > 0
        ? [{ key: "side", outline, whole, tone: "side", light: pick === 0 ? 1 : 0, strength: 1 }]
        : [],
    lines: seams,
    dots: [],
    labels: visible(labels),
    areas: rows.map(
      (row): Area => ({
        key: `row-${row.k}`,
        corners: outlineOf(row),
        label: `Row ${row.k}`,
        pressed: row.k === pick,
        tabStop: true,
        // A second click on the same row takes the mark away.
        set: { pick: row.k === pick ? 0 : row.k },
      }),
    ),
  };
}

export function model(params: SquaresParams): SquaresModel {
  const count = ROWS[clamp(Math.round(params.rows), 0, ROWS.length - 1)] ?? ROWS[0];
  const pick = params.pick >= 1 && params.pick <= count ? params.pick : 0;
  return {
    drawing: draw(WIDE, params, count, pick),
    tall: draw(TALL, params, count, pick),
    rows: count,
    odd: Array.from({ length: count }, (_, i) => 2 * i + 1),
    cells: count * count,
    picked: pick === 0 ? null : { row: pick, cells: 2 * pick - 1 },
  };
}
