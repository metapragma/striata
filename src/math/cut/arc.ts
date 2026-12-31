/** The round line beside a table, between two of its rows that have an equal value. */
import type { Dot, Line, Place } from "../drawing";
import { mix } from "../motion";
import type { LineForm } from "./form";
import { blend, type Tone } from "./rows";

/** The parts of the round line. */
const PARTS = 32;

export interface Arc {
  readonly key: string;
  /** The side of the table at which the line is. */
  readonly x: number;
  /** The middle of the two rows. */
  readonly from: number;
  readonly to: number;
  /** How far the line goes to the side: to the right, or below 0 to the left. */
  readonly depth: number;
  /** How far the line has come, from 0 to 1. */
  readonly way: number;
  /** 0: the line is quiet. 1: it is bright. */
  readonly light?: number;
}

export function drawArc(
  form: Pick<LineForm, "line" | "dot">,
  { key, x, from, to, depth, way, light = 1 }: Arc,
): { readonly lines: readonly Line<Tone>[]; readonly dots: readonly Dot<Tone>[] } {
  const points = Array.from({ length: PARTS + 1 }, (_, i): Place => {
    const angle = (i / PARTS) * way * Math.PI;
    return [x + depth * Math.sin(angle), mix(from, to, (1 - Math.cos(angle)) / 2)];
  });
  const strength = way > 0 ? 1 : 0;
  const tone = blend("muted", "text", light);
  const dot = { radius: mix(form.dot[1], form.dot[0], light), tone, strength };
  return {
    lines: [{ key, points, width: mix(form.line[1], form.line[0], light), tone, strength }],
    dots: [
      { ...dot, key: `${key}-from`, at: [x, from] },
      { ...dot, key: `${key}-to`, at: points.at(-1) ?? [x, from] },
    ],
  };
}
