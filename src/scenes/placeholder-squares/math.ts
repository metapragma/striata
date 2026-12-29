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
  type Box,
  type Drawing,
  type Label,
  type Line,
  label,
  type Place,
  partial,
  shifted,
} from "../../math/drawing";
import { clamp, mix, smooth, staggered, unit } from "../../math/motion";

/** How many rows the person can select. */
export const ROWS = [4, 5, 6] as const;

/** What a color means in this scene. */
export type Tone = "cell" | "other" | "side" | "text" | "muted";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SquaresParams = {
  /** An index in ROWS. */
  readonly rows: number;
  /** 0: rows. 1: the square. */
  readonly bend: number;
  /** From 0 to 1: how far the line with the length of the side is drawn. */
  readonly side: number;
  /** 1: each second row has another color. */
  readonly tint: number;
  /** The row that is pointed at, from 1. 0: none. */
  readonly pick: number;
  /** The answer of the person. -1: none. */
  readonly guess: number;
};

export interface SquaresModel {
  readonly drawing: Drawing<Tone>;
  readonly rows: number;
  /** The number of cells in each row: 1, 3, 5, ... */
  readonly odd: readonly number[];
  readonly cells: number;
  /** The row that is pointed at and its number of cells, or null. */
  readonly picked: { readonly row: number; readonly cells: number } | null;
}

/** From one cell to the next, and the length of the side of a cell. */
const STEP = 8.4;
const CELL = 7.2;
/** The middle of the picture part below the formula. */
const MIDDLE_Y = 2;
const BESIDE = 66;

/** One row at a moment: the middle cell, and the direction of its right half. */
interface Row {
  readonly k: number;
  readonly middle: Place;
  /** From (1, 0), along the row, to (0, -1), up. */
  readonly right: Place;
}

function rowAt(k: number, count: number, bend: number): Row {
  const turn = smooth(staggered(bend, k - 1, count, 1.6));
  const angle = (turn * Math.PI) / 2;
  const down = (k - 1 - (count - 1) / 2) * STEP;
  // In the square, the middle cells are on the diagonal.
  return {
    k,
    middle: [mix(0, down, turn), MIDDLE_Y + down],
    right: [Math.cos(angle), -Math.sin(angle)],
  };
}

/** The middle of each cell of a row, from the left end to the right end. */
function cellsOf({ k, middle, right }: Row): readonly Place[] {
  return Array.from({ length: 2 * k - 1 }, (_, i) => {
    const c = i - (k - 1);
    return c <= 0
      ? shifted(middle, c * STEP, 0)
      : shifted(middle, c * STEP * right[0], c * STEP * right[1]);
  });
}

/** The outline around a row. At bend 1 it is the outline of a corner. */
function outlineOf({ k, middle, right }: Row): readonly Place[] {
  const half = STEP / 2;
  const end = (k - 1) * STEP + half;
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

export function model(params: SquaresParams): SquaresModel {
  const count = ROWS[clamp(Math.round(params.rows), 0, ROWS.length - 1)] ?? ROWS[0];
  const rows = Array.from({ length: count }, (_, i) => rowAt(i + 1, count, unit(params.bend)));
  const pick = params.pick >= 1 && params.pick <= count ? params.pick : 0;
  const cells = count * count;
  const side = unit(params.side);
  const reach = (count * STEP) / 2;
  const below = MIDDLE_Y + reach + 3;

  const boxes = rows.flatMap((row): Box<Tone>[] =>
    cellsOf(row).map((at) => ({
      at,
      size: [CELL, CELL],
      level: 0,
      tone: params.tint >= 0.5 && row.k % 2 === 0 ? "other" : "cell",
      fade: pick === 0 || pick === row.k ? 0 : 0.7,
    })),
  );
  const lines: Line<Tone>[] = [
    ...rows
      .filter((row) => row.k === pick)
      .map((row): Line<Tone> => {
        const outline = outlineOf(row);
        const closed = [...outline, ...outline.slice(0, 1)];
        return { key: "picked", points: closed, width: 0.6, tone: "text", strength: 1 };
      }),
    {
      key: "side",
      points: partial(
        [
          [-reach, below],
          [reach, below],
        ],
        side,
      ),
      width: 0.6,
      tone: "side",
      strength: side > 0 ? 1 : 0,
    },
  ];
  const labels: Label<Tone>[] = [
    ...rows.map((row) =>
      label<Tone>(`odd-${row.k}`, row.middle, `${2 * row.k - 1}`, "text", "value", {
        strong: row.k === pick,
      }),
    ),
    label<Tone>("side", [0, below + 5], `${count}`, "side", "count", { strength: side }),
    label<Tone>("cells", [BESIDE, 0], `${cells} cells`, "text", "count", { strength: side }),
    label<Tone>("guess", [BESIDE, 8], `your answer: ${params.guess}`, "muted", "note", {
      strength: params.guess >= 0 ? 1 : 0,
    }),
  ];
  const areas = rows.map(
    (row): Area => ({
      key: `row-${row.k}`,
      corners: outlineOf(row),
      thin: false,
      label: `Row ${row.k}`,
      pressed: row.k === pick,
      tabStop: true,
      // A second click on the same row takes the mark away.
      set: { pick: row.k === pick ? 0 : row.k },
    }),
  );
  return {
    drawing: {
      boxes,
      lines: lines.filter((line) => line.strength > 0),
      dots: [],
      labels: labels.filter((item) => item.strength > 0),
      areas,
    },
    rows: count,
    odd: rows.map((row) => 2 * row.k - 1),
    cells,
    picked: pick === 0 ? null : { row: pick, cells: 2 * pick - 1 },
  };
}
