/**
 * The parts of a picture about a crash: a place such as the memory or the disk, a
 * page with its number, and a line of the log. The scenes about recovery share
 * them, so the same thing looks the same in each scene.
 *
 * Pure: no graphics, no DOM.
 */
import {
  type Area,
  type Drawing,
  inkOn,
  LABEL_STYLES,
  type Label,
  type LabelStyle,
  type Paint,
  type Place,
  type Surface,
  shifted,
  typeset,
} from "../drawing";
import { mix, smooth, within } from "../motion";
import { roundedBox } from "../outline";

/** What a color means in the scenes about recovery. */
export type Tone =
  "page" | "log" | "answer" | "text" | "dark" | "muted" | "room" | "hole" | "button";

export type Text = Label<Tone>;

/** Some parts of a picture that belong together. */
export interface Piece {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Text[];
}

export const NOTHING: Piece = { surfaces: [], labels: [] };

export function together(pieces: readonly Piece[]): Piece {
  return {
    surfaces: pieces.flatMap(({ surfaces }) => surfaces),
    labels: pieces.flatMap(({ labels }) => labels),
  };
}

/** Half of the height of the letters, for the size 1: a text with this baseline is in the middle. */
const HALF = { picture: 0.327, text: 0.34 } as const;

/** A text with the middle of its tall letters at a place. */
export function centered(
  key: string,
  at: Place,
  words: string,
  tone: Paint<Tone>,
  style: LabelStyle,
  more: Partial<Pick<Text, "anchor" | "size" | "strength">> = {},
): Text {
  const size = more.size ?? LABEL_STYLES[style].size;
  const down = HALF[LABEL_STYLES[style].font] * size;
  return typeset<Tone>(key, shifted(at, 0, down), words, tone, style, { ...more, size });
}

/** A box with four equal round corners. */
export function boxAt(at: Place, width: number, height: number, radius: number): readonly Place[] {
  return roundedBox(at, [width, height], [radius, radius, radius, radius]);
}

/** A color between two meanings, without a change at both ends. */
export function blend<Of extends string>(from: Of, to: Of, k: number): Paint<Of> {
  return k <= 0 ? from : k >= 1 ? to : { from, to, k };
}

/** The form of a page: a card with a small name and a large number. */
export interface PageForm {
  readonly width: number;
  readonly height: number;
  /** 0: the page has no name. */
  readonly nameSize: number;
  /** From the middle of the card to the middle of the name, and to the middle of the number. */
  readonly nameUp: number;
  readonly numberDown: number;
  readonly numberSize: number;
}

/** How a part shows: its light from 0 (quiet) to 1 (bright), and its strength. */
export interface Look {
  readonly light: number;
  readonly strength: number;
}

const PAGE_RADIUS = 2.6;
/** A name in a smaller size than this is not readable, so it does not show. */
const SMALLEST_NAME = 2.4;
const namedAt = (size: number): number => smooth(within(size, SMALLEST_NAME, 1.2 * SMALLEST_NAME));

/** A number that changes to another number: `k` goes from 0 to 1. In the middle of the change, no number is there. */
export interface Turning {
  readonly from: number;
  readonly to: number;
  readonly k: number;
}

const still = (number: number): Turning => ({ from: number, to: number, k: 1 });

/** The number that shows now, and its strength. */
export function numberNow(value: number | Turning): readonly [number: number, strength: number] {
  const { from, to, k } = typeof value === "number" ? still(value) : value;
  if (from === to) {
    return [to, 1];
  }
  return k >= 0.5 ? [to, smooth(within(k, 0.55, 1))] : [from, 1 - smooth(within(k, 0, 0.45))];
}

export function pageCard(
  key: string,
  at: Place,
  form: PageForm,
  name: string,
  value: number | Turning,
  { light, strength }: Look,
): Piece {
  const ink = inkOn(light);
  const [number, shows] = numberNow(value);
  return {
    surfaces: [
      {
        key,
        outline: boxAt(at, form.width, form.height, PAGE_RADIUS),
        tone: "page",
        light,
        strength,
      },
    ],
    labels: [
      centered(`${key} name`, shifted(at, 0, -form.nameUp), name, ink, "note", {
        size: form.nameSize,
        strength: strength * namedAt(form.nameSize),
      }),
      centered(`${key} number`, shifted(at, 0, form.numberDown), `${number}`, ink, "count", {
        size: form.numberSize,
        strength: strength * shows,
      }),
    ],
  };
}

/** The form of a line of the log: a long card with a small name at its left and its words at its right. */
export interface LineForm {
  readonly width: number;
  readonly height: number;
  /** 0: the line has no name. The name leaves softly when a line gets a form without one. */
  readonly nameSize: number;
  readonly size: number;
  /** From the end of the line to its words. */
  readonly pad: number;
}

/** Where a line of the log has its name and its words, from the middle of the line. */
const nameAt = ({ width, pad }: LineForm): number => pad - width / 2;
const wordsAt = ({ width, pad }: LineForm): number => width / 2 - pad;

/** A line with an empty name has its words in the middle. */
export function logLine(
  key: string,
  at: Place,
  form: LineForm,
  { name, words }: { readonly name: string; readonly words: string },
  { light, strength }: Look,
): Piece {
  const ink = inkOn(light);
  const isNamed = name !== "";
  return {
    surfaces: [
      {
        key,
        outline: boxAt(at, form.width, form.height, form.height / 2),
        tone: "log",
        light,
        strength,
      },
    ],
    labels: [
      ...(isNamed
        ? [
            centered(`${key} name`, shifted(at, nameAt(form), 0), name, ink, "note", {
              anchor: "start",
              size: form.nameSize,
              strength: strength * namedAt(form.nameSize),
            }),
          ]
        : []),
      centered(`${key} words`, shifted(at, isNamed ? wordsAt(form) : 0, 0), words, ink, "value", {
        anchor: isNamed ? "end" : "middle",
        size: form.size,
        strength,
      }),
    ],
  };
}

/** The place where a line of the log belongs, while it is not there. */
export function emptyLine(
  key: string,
  at: Place,
  form: LineForm,
  strength: number,
  words: {
    readonly text: string;
    readonly size: number;
    readonly tone?: Paint<Tone>;
  } | null = null,
): Piece {
  return {
    surfaces: [
      {
        key,
        outline: boxAt(at, form.width, form.height, form.height / 2),
        tone: "hole",
        light: 0,
        strength,
      },
    ],
    labels:
      words === null
        ? []
        : [
            centered(`${key} words`, at, words.text, words.tone ?? "muted", "note", {
              size: words.size,
              strength,
            }),
          ],
  };
}

const ROOM_RADIUS = 3;

/** The memory, or the disk. */
export function room(
  key: string,
  at: Place,
  [width, height]: readonly [width: number, height: number],
  strength: number,
): Surface<Tone> {
  return {
    key,
    outline: boxAt(at, width, height, ROOM_RADIUS),
    tone: "room",
    light: 0,
    strength,
  };
}

/** A place in the picture that the person can press, with its words. */
export function button(
  key: string,
  at: Place,
  [width, height]: readonly [width: number, height: number],
  words: string,
  size: number,
  strength: number,
): Piece {
  return {
    surfaces: [
      {
        key,
        outline: boxAt(at, width, height, height / 2),
        tone: "button",
        light: 1,
        strength,
      },
    ],
    labels: [centered(`${key} words`, at, words, "text", "value", { size, strength })],
  };
}

/** The area for a click on a box, or on a line or a button with round ends. */
export function areaAt(
  at: Place,
  [width, height]: readonly [width: number, height: number],
  ends: "box" | "round",
  area: Omit<Area, "corners" | "tabStop">,
): Area {
  const radius = ends === "round" ? height / 2 : PAGE_RADIUS;
  return { ...area, corners: boxAt(at, width, height, radius), tabStop: true };
}

/** A number on its way from one place to another one, in a small arc over the other parts. */
export function onArc(from: Place, to: Place, up: number, k: number): Place {
  return [mix(from[0], to[0], k), mix(from[1], to[1], k) - up * 4 * k * (1 - k)];
}

/** A drawing without the parts that it does not have. */
export function drawingOf(parts: Partial<Drawing<Tone>>): Drawing<Tone> {
  return { boxes: [], surfaces: [], lines: [], dots: [], labels: [], areas: [], ...parts };
}
