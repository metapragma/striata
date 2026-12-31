/**
 * Parts for a picture with cards, for example machines: a box from its corner, a text at
 * a place in a box, and a line from a question to the card that must answer.
 *
 * Pure: no graphics, no DOM.
 */
import {
  type Dot,
  type Label,
  type LabelStyle,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
} from "./drawing";
import { mix, smooth } from "./motion";
import { roundedBox } from "./outline";

const LINE_PARTS = 32;

/** A box with round corners, from its upper left corner. */
export function boxAt<Tone extends string>(
  key: string,
  [left, top]: Place,
  [width, height]: readonly [width: number, height: number],
  radius: number,
  tone: Tone,
  { light = 1, strength = 1 }: { readonly light?: number; readonly strength?: number } = {},
): Surface<Tone> {
  return {
    key,
    outline: roundedBox(
      [left + width / 2, top + height / 2],
      [width, height],
      [radius, radius, radius, radius],
    ),
    tone,
    light,
    strength,
  };
}

/** The four corners of a box from its upper left corner, for a click area. */
export const cornersOf = (
  [left, top]: Place,
  [width, height]: readonly [width: number, height: number],
): readonly Place[] => [
  [left, top],
  [left + width, top],
  [left + width, top + height],
  [left, top + height],
];

/** Equal boxes side by side: the upper left corner of the first one, the size of each one, and the space between them. */
export interface BoxRow {
  readonly left: number;
  readonly top: number;
  readonly size: readonly [width: number, height: number];
  readonly gap: number;
}
/** The upper left corner and the size of a box in a row. The first box is 1. */
export const boxInRow = ({ left, top, size, gap }: BoxRow, i: number) =>
  [[left + (i - 1) * (size[0] + gap), top] as const, size] as const;
/** The corners of a click area for this box. The areas of two boxes meet in the middle between them. */
export function areaInRow(row: BoxRow, i: number): readonly Place[] {
  const [[left, top], [width, height]] = boxInRow(row, i);
  const { gap } = row;
  return cornersOf([left - gap / 2, top - gap / 2], [width + gap, height + gap]);
}

/** The place of a text in a box: from its left end or from its right end, and from its top to the baseline. */
export interface Spot {
  readonly x: number;
  readonly down: number;
  readonly anchor: "start" | "end";
  readonly style: LabelStyle;
  readonly size: number;
}
export const spot = (
  x: number,
  down: number,
  style: LabelStyle,
  size: number,
  anchor: Spot["anchor"] = "start",
): Spot => ({ x, down, anchor, style, size });

/** A text at a spot of the box with this upper left corner and this width. */
export const textIn = <Tone extends string>(
  key: string,
  [left, top]: Place,
  width: number,
  { x, down, anchor, style, size }: Spot,
  words: string,
  tone: Paint<Tone>,
  strength = 1,
): Label<Tone> =>
  typeset<Tone>(
    key,
    [anchor === "start" ? left + x : left + width - x, top + down],
    words,
    tone,
    style,
    { anchor, size, strength },
  );

/** Which part of a line is there, and how well it shows. Both from 0 to 1. */
export interface Reach {
  readonly part: number;
  readonly strength: number;
}
export const AWAY: Reach = { part: 0, strength: 0 };
export const THERE: Reach = { part: 1, strength: 1 };

/** A line on its way between two states. A line that goes does not run back: it becomes weak. */
export const reachBetween = (before: Reach, after: Reach, k: number): Reach => ({
  part: before.part > after.part ? before.part : mix(before.part, after.part, k),
  strength: mix(before.strength, after.strength, k),
});

/**
 * A line from a question to the thing that must answer, with a dot at each end.
 * `dip`: how far the line goes down between its ends. `leaves`: the line goes away from
 * its two ends up and down, or to the sides.
 */
export function wire<Tone extends string>(
  key: string,
  from: Place,
  to: Place,
  { part, strength }: Reach,
  tone: Paint<Tone>,
  {
    dip = 0,
    leaves = "down",
  }: { readonly dip?: number; readonly leaves?: "down" | "sideways" } = {},
): { readonly line: Line<Tone>; readonly dots: readonly Dot<Tone>[] } {
  const points = Array.from({ length: LINE_PARTS + 1 }, (_, i): Place => {
    const k = (i / LINE_PARTS) * part;
    const [across, down] = leaves === "down" ? [smooth(k), k] : [k, smooth(k)];
    return [mix(from[0], to[0], across), mix(from[1], to[1], down) + dip * 4 * k * (1 - k)];
  });
  const dot = (name: string, at: Place, shown: number): Dot<Tone> => ({
    key: `${key} ${name}`,
    at,
    radius: 0.75,
    tone,
    strength: shown,
  });
  return {
    line: { key, points, width: 0.5, tone, strength },
    dots: [dot("start", from, strength), dot("end", to, part >= 1 ? strength : 0)],
  };
}
