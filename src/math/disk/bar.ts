/**
 * The bar of the time: how long a device needs to read some pieces. It is true to
 * scale. The bar is one surface in the color of the jumps, and the blocks lie on it.
 *
 * Pure: no graphics, no DOM.
 */
import type { Place, Surface } from "../drawing";
import { mix } from "../motion";
import { cutOut, roundedBox } from "../outline";
import { type Device, jumping, type Pieces, readsOf, type Span, timeFor } from "./time";

export interface BarPlace {
  readonly left: number;
  /** The middle of its height. */
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
}

export interface BarState {
  readonly pieces: Pieces;
  readonly device: Device;
  /** The time that the full width stands for. */
  readonly scale: number;
  /** The time that is over. The rest of the bar does not show yet. */
  readonly elapsed: number;
  /** From 0 to 1: the blocks go to the end of the bar, so that all jumps lie together. */
  readonly sorted: number;
  readonly light: { readonly jumps: number; readonly blocks: number };
  readonly strength: number;
}

/** When the device reads each piece, on the way to the bar in which all blocks are at the end. */
function sortedReads({ pieces, device, sorted }: BarState): readonly Span[] {
  let before = jumping(pieces, device);
  return readsOf(pieces, device).map(({ from, to }) => {
    const start = mix(from, before, sorted);
    before += to - from;
    return { from: start, to: start + (to - from) };
  });
}

/** Pieces that touch each other become one. So no line shows between them. */
function together(spans: readonly Span[]): readonly Span[] {
  const all: Span[] = [];
  for (const span of spans) {
    const last = all.at(-1);
    if (last !== undefined && span.from - last.to <= 1e-9 * span.to) {
      all[all.length - 1] = { from: last.from, to: span.to };
    } else {
      all.push(span);
    }
  }
  return all;
}

export function timeBar<Tone extends string>(
  key: string,
  { left, y, width, height, radius }: BarPlace,
  state: BarState,
  tones: { readonly jumps: Tone; readonly blocks: Tone },
): readonly Surface<Tone>[] {
  const { pieces, device, scale, elapsed, light, strength } = state;
  const end = Math.min(elapsed, timeFor(pieces, device));
  const xAt = (time: number): number => left + (time / scale) * width;
  const whole: readonly Place[] = roundedBox(
    [(left + xAt(end)) / 2, y],
    [xAt(end) - left, height],
    [radius, 0, 0, radius],
  );
  const part = (name: string, { from, to }: Span, tone: Tone, own: number): Surface<Tone> => ({
    key: `${key} ${name}`,
    outline: cutOut(whole, xAt(from), xAt(to)),
    whole,
    tone,
    light: own,
    strength,
  });
  return [
    part("jumps", { from: 0, to: end }, tones.jumps, light.jumps),
    ...together(sortedReads(state))
      .filter(({ from }) => from < end)
      .map((span, i) => part(`blocks ${i}`, span, tones.blocks, light.blocks)),
  ].filter(({ outline }) => outline.length > 0);
}
