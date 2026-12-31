/**
 * The parts of a picture that lie on each other. A scene draws each thing as a layer, and joins the
 * layers in their order. A later layer lies over an earlier one.
 *
 * Pure: no graphics, no DOM.
 */
import type { Label, Line, Paint, Place, Surface } from "./drawing";
import { roundedBox } from "./outline";

export interface Layer<Tone extends string> {
  readonly surfaces: readonly Surface<Tone>[];
  readonly lines: readonly Line<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

/** All layers as one. A layer can leave out a list that it does not need. */
export const joined = <Tone extends string>(
  parts: readonly Partial<Layer<Tone>>[],
): Layer<Tone> => ({
  surfaces: parts.flatMap(({ surfaces }) => surfaces ?? []),
  lines: parts.flatMap(({ lines }) => lines ?? []),
  labels: parts.flatMap(({ labels }) => labels ?? []),
});

/** A line around a box, from the upper left corner of the box. `radius`: how round its corners are. */
export function lineAround<Tone extends string>(
  key: string,
  [left, top]: Place,
  [across, down]: readonly [width: number, height: number],
  width: number,
  tone: Paint<Tone>,
  strength: number,
  radius = 0,
): Line<Tone> {
  const middle: Place = [left + across / 2, top + down / 2];
  const corners = roundedBox(middle, [across, down], [radius, radius, radius, radius]);
  // The line repeats its first two places, so it is closed where it starts, too.
  return { key, points: [...corners, ...corners.slice(0, 2)], width, tone, strength };
}
