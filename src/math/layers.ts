/**
 * The parts of a picture that lie on each other. A scene draws each thing as a layer, and joins the
 * layers in their order. A later layer lies over an earlier one.
 *
 * Pure: no graphics, no DOM.
 */
import { cornersOf } from "./cards";
import type { Label, Line, Paint, Place, Surface } from "./drawing";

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

/** A line around a box, from the upper left corner of the box. */
export function lineAround<Tone extends string>(
  key: string,
  at: Place,
  size: readonly [width: number, height: number],
  width: number,
  tone: Paint<Tone>,
  strength: number,
): Line<Tone> {
  const corners = cornersOf(at, size);
  // The line repeats its first two corners, so the first corner is closed too.
  return { key, points: [...corners, ...corners.slice(0, 2)], width, tone, strength };
}
