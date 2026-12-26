/**
 * A flat drawing: what the model of a flat scene gives to its two views. The
 * stage draws it with the parts in `src/stage/Drawing.tsx`.
 *
 * A place is a pair of numbers from the middle of the picture: x to the right
 * and y down, in hundredths of the picture height. The filled boxes, the lines,
 * the text and the click areas all use the same places.
 *
 * `Tone` is the list of the meanings that a color has in the scene, for
 * example "pilot" | "test". The scene gives each tone one token of the design.
 *
 * Pure: no graphics, no DOM.
 */
import { mix, unit } from "./motion";

export type Place = readonly [x: number, y: number];

/** A filled rectangle with its sides along the axes. */
export interface Box<Tone extends string> {
  /** The middle of the box. */
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
  /** A box with a greater level lies on a box with a smaller level. From 0 to 1. */
  readonly level: number;
  readonly tone: Tone;
  /** From 0 to 1. 0: the full color. 1: the color of the background. */
  readonly fade: number;
}

export interface Line<Tone extends string> {
  readonly key: string;
  /** The corners of the line, from its start to its end. A curve is a line with many corners. */
  readonly points: readonly Place[];
  readonly width: number;
  readonly tone: Tone;
  /** From 0 (not visible) to 1. */
  readonly strength: number;
}

export interface Dot<Tone extends string> {
  readonly key: string;
  readonly at: Place;
  readonly radius: number;
  readonly tone: Tone;
  readonly strength: number;
  /** True: only the outline of the dot. */
  readonly hollow: boolean;
}

/** A ground in the color of the background with a thin outline, for text that moves over other text. */
export interface Plate {
  readonly key: string;
  readonly corners: readonly Place[];
}

/** A part of a text, in one color. */
export interface Part<Tone extends string> {
  readonly text: string;
  readonly tone: Tone;
}

/** The kinds of text in a picture. `base.css` gives each kind its size. */
export type LabelStyle = "value" | "name" | "title" | "count" | "note" | "big";

export interface Label<Tone extends string> {
  readonly key: string;
  readonly at: Place;
  /** Which point of the text is at the place. */
  readonly anchor: "start" | "middle" | "end";
  readonly parts: readonly Part<Tone>[];
  readonly style: LabelStyle;
  /** Above 0, up to 1. */
  readonly strength: number;
  /** True: this text is pointed at. */
  readonly strong: boolean;
}

/** An area of the picture that the person can click, and the values that a click sets. */
export interface Area {
  readonly key: string;
  /** The corners of the area, in order around it. */
  readonly corners: readonly Place[];
  /** True: the area is a thin strip along a line. */
  readonly thin: boolean;
  /** What a click does, in words. A screen reader reads it. */
  readonly label: string;
  readonly pressed: boolean;
  /** False: the Tab key does not stop here. */
  readonly tabStop: boolean;
  /** The names of parameters with a `direct` control, and their new values. */
  readonly set: Readonly<Record<string, number>>;
}

/** The parts lie on each other in this order: boxes, lines, dots, labels, and then the moving parts. */
export interface Drawing<Tone extends string> {
  readonly boxes: readonly Box<Tone>[];
  readonly lines: readonly Line<Tone>[];
  readonly dots: readonly Dot<Tone>[];
  readonly labels: readonly Label<Tone>[];
  readonly areas: readonly Area[];
  /** Parts that are on their way over the other parts. */
  readonly moving?: {
    readonly plates: readonly Plate[];
    readonly lines: readonly Line<Tone>[];
    readonly labels: readonly Label<Tone>[];
  };
}

/** A text in one color, or in parts with their own colors. */
export function label<Tone extends string>(
  key: string,
  at: Place,
  text: string | readonly Part<Tone>[],
  tone: Tone,
  style: LabelStyle,
  more: Partial<Pick<Label<Tone>, "anchor" | "strength" | "strong">> = {},
): Label<Tone> {
  const parts = typeof text === "string" ? [{ text, tone }] : text;
  return { key, at, parts, style, anchor: "middle", strength: 1, strong: false, ...more };
}

export function between(a: Place, b: Place, k: number): Place {
  return [mix(a[0], b[0], k), mix(a[1], b[1], k)];
}

export function shifted(place: Place, dx: number, dy: number): Place {
  return [place[0] + dx, place[1] + dy];
}

/** The first part of a line: the share `k` of its points. A line that is being drawn. */
export function partial(points: readonly Place[], k: number): readonly Place[] {
  const end = unit(k) * (points.length - 1);
  const last = Math.floor(end);
  const [a, b] = [points[last], points[last + 1]];
  const head = points.slice(0, last + 1);
  return a === undefined || b === undefined ? head : [...head, between(a, b, end - last)];
}

/** The two strengths of a text that goes away at one place and comes back at another. */
export function handOver(k: number): { readonly before: number; readonly after: number } {
  return { before: 1 - unit(k * 3), after: unit(k * 3 - 2) };
}
