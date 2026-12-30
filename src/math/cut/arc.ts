/** The round line beside a table, between two of its rows that have an equal value. */
import type { Dot, Line, Place } from "../drawing";
import { mix } from "../motion";
import type { Form } from "./form";
import type { Tone } from "./rows";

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
}

export function drawArc(
  form: Form,
  { key, x, from, to, depth, way }: Arc,
): { readonly lines: readonly Line<Tone>[]; readonly dots: readonly Dot<Tone>[] } {
  const points = Array.from({ length: PARTS + 1 }, (_, i): Place => {
    const angle = (i / PARTS) * way * Math.PI;
    return [x + depth * Math.sin(angle), mix(from, to, (1 - Math.cos(angle)) / 2)];
  });
  const strength = way > 0 ? 1 : 0;
  const dot = { radius: form.dot[0], tone: "text", strength } as const;
  return {
    lines: [{ key, points, width: form.line[0], tone: "text", strength }],
    dots: [
      { ...dot, key: `${key}-from`, at: [x, from] },
      { ...dot, key: `${key}-to`, at: points.at(-1) ?? [x, from] },
    ],
  };
}
