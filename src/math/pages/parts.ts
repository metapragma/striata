/**
 * The parts of a picture of pages and frames: rows that are one piece until somebody cuts
 * them, a line from a page to its frame, and an address with its note.
 *
 * Pure: no graphics, no DOM.
 */

import { cornersOf } from "../cards";
import {
  edgesOf,
  type Label,
  type Line,
  type Paint,
  type Part,
  type Place,
  type Surface,
  typeset,
} from "../drawing";
import { mix, smooth, within } from "../motion";
import { roundedBox } from "../outline";
import { HALF } from "../parts";
import { type PagesForm, placesOf, type Side } from "./form";

/** Where a row is in its piece: its number from 0, and how many rows the piece has. */
export interface InPiece {
  readonly at: number;
  readonly of: number;
}
export const ALONE: InPiece = { at: 0, of: 1 };

/**
 * Rows of one piece lie on each other by this much, so that no line shows between them. While the
 * piece comes or goes, you can see through it. Then a wide overlap is itself a line.
 */
const SEAM = { solid: 0.3, clear: 0.06 } as const;

/**
 * A row of a piece. `cut` 0: the rows are one piece without a line between them. 1: each row
 * is a box with a space below it. The light lies on the whole piece, so it does not jump at the cut.
 */
export function rowOf<Tone extends string>(
  key: string,
  { row, gap, radius }: Pick<PagesForm, "row" | "gap" | "radius">,
  [x, y]: Place,
  width: number,
  { at, of }: InPiece,
  cut: number,
  tone: Tone,
  { light = 0, strength = 1 }: { readonly light?: number; readonly strength?: number } = {},
): Surface<Tone> {
  const [first, last] = [at === 0, at === of - 1];
  const half = (row - gap) / 2;
  const seam = mix(SEAM.clear, SEAM.solid, smooth(within(strength, 0.85, 1)));
  const up = first ? half : mix(row / 2, half, cut);
  const down = last ? half : mix(row / 2 + seam, half, cut);
  const [above, below] = [first ? radius : radius * cut, last ? radius : radius * cut];
  const middle = y + (down - up) / 2;
  return {
    key,
    outline: roundedBox([x, middle], [width, up + down], [above, above, below, below]),
    whole: roundedBox(
      [x, y + ((of - 1) / 2 - at) * row],
      [width, of * row - gap],
      [radius, radius, radius, radius],
    ),
    tone,
    light,
    strength,
  };
}

/** The number of a page or of a frame, in the middle of its height. */
export const numberAt = <Tone extends string>(
  key: string,
  [x, y]: Place,
  text: string,
  tone: Paint<Tone>,
  size: number,
  strength: number,
): Label<Tone> => typeset<Tone>(key, [x, y + HALF * size], text, tone, "count", { size, strength });

/**
 * How much a frame has changed, its light or its word, when a line comes to it: 0 until the line is
 * near, and 1 at its end. `way` is the bright part of the line, from 0 to 1.
 */
export const arrived = (way: number): number => smooth(within(way, 0.8, 1));

/** The four corners of a page with its row in the table, for a click area. */
export function cornersOfPage(form: PagesForm, side: Side, page: number): readonly Place[] {
  const places = placesOf(form);
  const left = side < 0 ? -form.half : places.tile.inner;
  return cornersOf(
    [left, places.row(page) - form.row / 2],
    [form.half - places.tile.inner, form.row],
  );
}

/** The line from a page, or from its row in the table, to a frame. `way` is the bright part of it. */
export function linesTo<Tone extends string>(
  key: string,
  from: Place,
  to: Place,
  { quiet, tone }: { readonly quiet: Tone; readonly tone: Tone },
  {
    strength,
    way,
    light,
  }: { readonly strength: number; readonly way: number; readonly light: number },
): readonly Line<Tone>[] {
  const end: Place = [mix(from[0], to[0], way), mix(from[1], to[1], way)];
  return [
    { key, points: [from, to], width: 0.24, tone: quiet, strength: 0.6 * strength },
    {
      key: `${key} way`,
      points: [from, end],
      width: 0.6,
      tone,
      strength: way > 0 ? strength * light : 0,
    },
  ];
}

/** Large digits at the outer edge of a side, for example an address. `line` counts from 0 at the top. */
export const addressText = <Tone extends string>(
  key: string,
  { half, address }: PagesForm,
  side: Side,
  line: number,
  text: string | readonly Part<Tone>[],
  tone: Paint<Tone>,
  strength: number,
): Label<Tone> =>
  typeset<Tone>(key, [side * half, address.y + line * address.step], text, tone, "title", {
    anchor: side < 0 ? "start" : "end",
    size: address.size,
    strength,
  });

/** A few words on the same line, beside an address. */
export function noteBeside<Tone extends string>(
  key: string,
  { address }: PagesForm,
  side: Side,
  line: number,
  digits: Label<Tone>,
  text: string,
  tone: Tone,
  strength: number,
): Label<Tone> {
  const [left, right] = edgesOf(digits);
  return typeset<Tone>(
    key,
    [side < 0 ? right + address.space : left - address.space, address.y + line * address.step],
    text,
    tone,
    "note",
    { anchor: side < 0 ? "start" : "end", size: address.note, strength },
  );
}
