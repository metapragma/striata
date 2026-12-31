/**
 * A flat drawing: what the model of a flat scene gives to its two views. The
 * stage draws it with the parts in `src/stage/Drawing.tsx`.
 *
 * A place is a pair of numbers from the middle of the picture: x to the right
 * and y down, in hundredths of the picture height. The filled boxes, the
 * surfaces, the lines, the text and the click areas all use the same places.
 *
 * `Tone` is the list of the meanings that a color has in the scene, for
 * example "pilot" | "test". The scene gives each tone one token of the design.
 *
 * Pure: no graphics, no DOM.
 */
import { BASELINE, type Font, letterOf } from "./letters";
import { mix } from "./motion";

export type Place = readonly [x: number, y: number];

/**
 * A color on its way from one meaning to another. At `k` 0 it is the color of
 * `from`, at 1 the color of `to`.
 */
export interface Blend<Tone extends string> {
  readonly from: Tone;
  readonly to: Tone;
  readonly k: number;
}

/** The color of a line, of a dot or of a text: one tone, or a color between two tones. */
export type Paint<Tone extends string> = Tone | Blend<Tone>;

/** A filled rectangle with its sides along the axes. For many small cells. */
export interface Box<Tone extends string> {
  /** The middle of the box. */
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
  readonly tone: Tone;
}

/**
 * A soft surface: a row, a card, a half of a large card, or a strip that flows.
 * It has no line around it. `outline.ts` makes the outlines.
 */
export interface Surface<Tone extends string> {
  readonly key: string;
  /** The places around the surface, in order. */
  readonly outline: readonly Place[];
  readonly tone: Tone;
  /**
   * From 0 to 1. 1: the full tone, for an object that the scene talks about now.
   * 0: the quiet form of the tone. Only the tones of the two partners have one.
   * Another tone keeps its color, and at 0 it is flat, for example an empty place.
   */
  readonly light: number;
  /** From 0 (not visible) to 1. */
  readonly strength: number;
  /**
   * The outline of the whole surface, if `outline` is only a part of it. The
   * light lies on the whole surface, so it does not move while the part grows.
   */
  readonly whole?: readonly Place[];
  /**
   * The surface has no end that a person can see. From the first x to the right, it becomes
   * weaker, and at the second x it is gone. For example, a row with a length that nobody knows.
   */
  readonly fades?: readonly [from: number, to: number];
}

export interface Line<Tone extends string> {
  readonly key: string;
  /**
   * The corners of the line, from its start to its end. A curve is a line with
   * many corners. A closed line repeats its first two corners at its end.
   */
  readonly points: readonly Place[];
  readonly width: number;
  readonly tone: Paint<Tone>;
  /** From 0 (not visible) to 1. */
  readonly strength: number;
}

export interface Dot<Tone extends string> {
  readonly key: string;
  readonly at: Place;
  readonly radius: number;
  readonly tone: Paint<Tone>;
  readonly strength: number;
}

/** A ground in the color of the background with a thin outline, for text that moves over other text. */
export interface Plate {
  readonly key: string;
  readonly corners: readonly Place[];
}

/** A part of a text, in one color. */
export interface Part<Tone extends string> {
  readonly text: string;
  readonly tone: Paint<Tone>;
  /**
   * The dot of the first letter i has this color. So a name shows the color of its
   * object. Only for a style in the picture font: `data` and `note` do not show it.
   */
  readonly dot?: Paint<Tone>;
}

/**
 * The kinds of text in a picture: the font, the size in hundredths of the
 * picture height, and the space that each letter gets more, for the size 1.
 * Large letters stand a little closer. Use few sizes in one picture.
 */
export const LABEL_STYLES = {
  /** Small data in a row, and the names of columns. */
  data: { font: "text", size: 3.11, spacing: 0 },
  /** A short sentence in the picture. */
  note: { font: "text", size: 3.56, spacing: 0 },
  /** A word or a number in a row. */
  value: { font: "picture", size: 5.11, spacing: 0 },
  /** The name of an object, for example of a table. */
  name: { font: "picture", size: 6.89, spacing: -0.02 },
  /** A number that the eye must find in a row, for example an id. */
  count: { font: "picture", size: 7.33, spacing: -0.02 },
  /** The caption in the picture, and a word that is as large. */
  title: { font: "picture", size: 11.56, spacing: -0.02 },
  /** The one comparison that a step is about. */
  big: { font: "picture", size: 19.56, spacing: -0.02 },
  /** The one number that a scene ends in. */
  giant: { font: "picture", size: 45.78, spacing: -0.02 },
} as const satisfies Record<string, { font: Font; size: number; spacing: number }>;

export type LabelStyle = keyof typeof LABEL_STYLES;

/**
 * The place of the caption in a wide picture: the left end of its letters, on
 * their baseline. A name or a note at the left starts at the same x.
 */
export const CAPTION: Place = [-81.78, -36.11];

export interface Label<Tone extends string> {
  readonly key: string;
  /** The middle of the height of the text. `onBaseline` places a text by its baseline. */
  readonly at: Place;
  /** Which point of the text is at the place. */
  readonly anchor: "start" | "middle" | "end";
  readonly parts: readonly Part<Tone>[];
  readonly style: LabelStyle;
  /** In hundredths of the picture height. `label` takes the size of the style if there is no other. */
  readonly size: number;
  /**
   * For each letter: how far it goes down for each step to the right. Empty: the
   * text is level. The upright lines of the letters stay upright. `alongWay`
   * makes this list for a text on a strip.
   */
  readonly lean: readonly number[];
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
  /** What a click does, in words. A screen reader reads it. */
  readonly label: string;
  /**
   * True: the picture shows the choice of this area now. A second click gives control back to the
   * steps. An area that answers a question has no such value: it is not a switch.
   */
  readonly pressed?: boolean;
  /** True: a click gives these values back to the steps, and sets nothing. The picture starts again. */
  readonly startsAgain?: boolean;
  /** False: the Tab key does not stop here. */
  readonly tabStop: boolean;
  /** The names of parameters with a `direct` control, or of the answer that the scene asks for, and their new values. */
  readonly set: Readonly<Record<string, number>>;
}

/** The parts lie on each other in this order: boxes, surfaces, lines, dots, labels, and then the moving parts. */
export interface Drawing<Tone extends string> {
  readonly boxes: readonly Box<Tone>[];
  readonly surfaces: readonly Surface<Tone>[];
  readonly lines: readonly Line<Tone>[];
  readonly dots: readonly Dot<Tone>[];
  readonly labels: readonly Label<Tone>[];
  readonly areas: readonly Area[];
  /** Parts that are on their way over the other parts: plates, surfaces, lines, dots, labels. */
  readonly moving?: {
    readonly plates: readonly Plate[];
    readonly surfaces: readonly Surface<Tone>[];
    readonly lines: readonly Line<Tone>[];
    readonly dots?: readonly Dot<Tone>[];
    readonly labels: readonly Label<Tone>[];
  };
}

/** A text in one color, or in parts with their own colors. */
export function label<Tone extends string>(
  key: string,
  at: Place,
  text: string | readonly Part<Tone>[],
  tone: Paint<Tone>,
  style: LabelStyle,
  more: Partial<Pick<Label<Tone>, "anchor" | "size" | "strength" | "strong">> = {},
): Label<Tone> {
  return {
    key,
    at,
    parts: typeof text === "string" ? [{ text, tone }] : text,
    style,
    size: LABEL_STYLES[style].size,
    lean: [],
    anchor: "middle",
    strength: 1,
    strong: false,
    ...more,
  };
}

/** The same text, with its baseline at its place. Texts of different sizes can then stand on one line. */
export function onBaseline<Tone extends string>(text: Label<Tone>): Label<Tone> {
  const { font } = LABEL_STYLES[text.style];
  return { ...text, at: shifted(text.at, 0, -BASELINE[font] * text.size) };
}

/** Which part of the width of a text is at the left of its place. */
const LEFT_OF_PLACE = { start: 0, middle: 0.5, end: 1 } as const;

/**
 * Where each letter of a text starts, and at the end of the list where the text
 * ends. These are the places of the letters with their empty space.
 */
function startsOf(text: Label<string>): readonly number[] {
  const { font, spacing } = LABEL_STYLES[text.style];
  const ends: number[] = [0];
  for (const sign of wordsOf(text)) {
    ends.push((ends.at(-1) ?? 0) + (letterOf(font, sign).width + spacing) * text.size);
  }
  const left = text.at[0] - LEFT_OF_PLACE[text.anchor] * (ends.at(-1) ?? 0);
  return ends.map((end) => left + end);
}

/** The left end and the right end of a text, with the empty space beside its letters. */
function endsOf(text: Label<string>): readonly [start: number, end: number] {
  const { font, spacing } = LABEL_STYLES[text.style];
  let width = 0;
  for (const sign of wordsOf(text)) {
    width += (letterOf(font, sign).width + spacing) * text.size;
  }
  const start = text.at[0] - LEFT_OF_PLACE[text.anchor] * width;
  return [start, start + width];
}

/** The words of a text, without its parts. */
export function wordsOf(text: Label<string>): string {
  return text.parts.map((part) => part.text).join("");
}

/** The left end of the first letter of a text, and the right end of its last letter. */
export function edgesOf(text: Label<string>): readonly [left: number, right: number] {
  const { font, spacing } = LABEL_STYLES[text.style];
  const [words, [start, end]] = [wordsOf(text), endsOf(text)];
  const [first, last] = [letterOf(font, words.at(0) ?? " "), letterOf(font, words.at(-1) ?? " ")];
  return [start + first.left * text.size, end - (last.right + spacing) * text.size];
}

/**
 * The same text, with the edge of its letters at its place, not the edge of the
 * empty space beside them. Texts of different sizes can then start on one
 * upright line. With `anchor: "middle"`, the middle of the letters is there.
 */
export function flush<Tone extends string>(text: Label<Tone>): Label<Tone> {
  const now = mix(...edgesOf(text), LEFT_OF_PLACE[text.anchor]);
  return { ...text, at: shifted(text.at, text.at[0] - now, 0) };
}

/** A `label` with its baseline and the edge of its letters at its place. */
export function typeset<Tone extends string>(...text: Parameters<typeof label<Tone>>): Label<Tone> {
  return onBaseline(flush(label(...text)));
}

/** Where a text is in a form of the picture: its baseline, its end that is there, and its size. */
export interface TextAt {
  readonly at: Place;
  readonly anchor: "start" | "middle" | "end";
  readonly size: number;
  readonly style: LabelStyle;
}
export const textAt = (
  x: number,
  y: number,
  size: number,
  anchor: TextAt["anchor"] = "start",
  style: LabelStyle = "name",
): TextAt => ({ at: [x, y], size, anchor, style });

/** The text at this place. `down`: the place is in a row, and the row is so far down. */
export const written = <Tone extends string>(
  key: string,
  { at, anchor, size, style }: TextAt,
  words: Parameters<typeof typeset<Tone>>[2],
  tone: Paint<Tone>,
  strength: number,
  down = 0,
): Label<Tone> =>
  typeset<Tone>(key, shifted(at, 0, down), words, tone, style, { anchor, size, strength });

/** A thin line below the letters of a level text, as below a link: a person can click the text. */
export function lineBelow<Tone extends string>(
  text: Label<Tone>,
  tone: Paint<Tone>,
  strength: number,
): Line<Tone> {
  const [left, right] = edgesOf(text);
  const y = text.at[1] + (BASELINE[LABEL_STYLES[text.style].font] + 0.3) * text.size;
  return {
    key: `mark ${text.key}`,
    points: [
      [left, y],
      [right, y],
    ],
    width: 0.2,
    tone,
    strength,
  };
}

/**
 * The same text on a way: at each x, the way is at the height `way(x)`. The text
 * has its place as if the way were flat and at the height 0. Each letter goes up
 * or down with the way and leans with it.
 */
export function alongWay<Tone extends string>(
  text: Label<Tone>,
  way: (x: number) => number,
): Label<Tone> {
  const starts = startsOf(text);
  const [left = 0] = starts;
  return {
    ...text,
    at: shifted(text.at, 0, way(left)),
    lean: starts.slice(1).map((end, i) => {
      const start = starts[i] ?? left;
      return (way(end) - way(start)) / (end - start);
    }),
  };
}

/** The tone of the words on a surface: dark if the surface is bright, and light if it is quiet. */
export function inkOn(light: number): "dark" | "text" {
  return light > 0.5 ? "dark" : "text";
}

/** Only the parts that show. */
export function visible<Item extends { readonly strength: number }>(
  items: readonly Item[],
): readonly Item[] {
  return items.filter((item) => item.strength > 0);
}

export function between(a: Place, b: Place, k: number): Place {
  return [mix(a[0], b[0], k), mix(a[1], b[1], k)];
}

export function shifted(place: Place, dx: number, dy: number): Place {
  return [place[0] + dx, place[1] + dy];
}
