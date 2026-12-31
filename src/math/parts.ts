/**
 * Parts that flat scenes share: a piece of a row, a text in the middle of its
 * height, a jump, a piece of work with its name, and words in a pill.
 *
 * Pure: no graphics, no DOM.
 */
import {
  type Area,
  edgesOf,
  LABEL_STYLES,
  type Label,
  type Line,
  type Paint,
  type Place,
  shifted,
  typeset,
} from "./drawing";
import type { Layer } from "./layers";
import { mix, smooth, within } from "./motion";
import { roundedBox } from "./outline";

/** Half of the height of the digits and of the large letters, for the size 1: a text with this baseline is in the middle. */
export const HALF = 0.327;
/** The same for a word in small letters in the text font: half of the height of the small and the large letters together. */
export const HALF_WORD = 0.35;

/** The words on the clock of a scene: 2 is 9:02. */
export const clockAt = (time: number): string => `9:0${time}`;

/** A piece of a row, from its left end to its right end. */
export const piece = (
  left: number,
  right: number,
  y: number,
  height: number,
  radius: number,
): readonly Place[] =>
  roundedBox([(left + right) / 2, y], [right - left, height], [radius, radius, radius, radius]);

/** A text in the picture font. The middle of its digits is at a place. */
export const inMiddle = <Tone extends string>(
  key: string,
  at: Place,
  words: string,
  tone: Paint<Tone>,
  size: number,
  more: Partial<Pick<Label<Tone>, "anchor" | "strength">> = {},
): Label<Tone> =>
  typeset<Tone>(key, shifted(at, 0, HALF * size), words, tone, "value", { size, ...more });

/** The first part of a jump from a place to another one at the same height. A short jump is lower. */
export function arcOf([x, y]: Place, end: number, high: number, done: number): readonly Place[] {
  const parts = 32;
  const height = Math.min(high, 0.75 * (end - x));
  return Array.from({ length: parts + 1 }, (_, i): Place => {
    // Half of an ellipse, so a long way has a flat top.
    const turn = Math.PI * (i / parts) * done;
    return [mix(x, end, (1 - Math.cos(turn)) / 2), y - height * Math.sin(turn)];
  });
}

/** The words of a piece of work: in the piece if it is long enough, and beside it while it is short. */
export function wordsOfWork<Tone extends string>(
  key: string,
  words: string,
  [left, right]: readonly [left: number, right: number],
  y: number,
  size: number,
  tones: { readonly inside: Tone; readonly beside: Tone | null },
): readonly Label<Tone>[] {
  const text = inMiddle<Tone>(`${key} words`, [(left + right) / 2, y], words, tones.inside, size);
  const [first, last] = edgesOf(text);
  const fits = smooth(within(right - left, last - first + 0.4, last - first + 2));
  const inside = { ...text, strength: fits };
  return tones.beside === null
    ? [inside]
    : [
        inside,
        inMiddle<Tone>(`${key} beside`, [right + 1, y], words, tones.beside, size, {
          anchor: "start",
          // The words come in with the piece.
          strength: smooth(within(1 - fits, 0.5, 1)) * smooth(within(right - left, 0, 1)),
        }),
      ];
}

/** The place of a clock: the height of its middle, and the space around a time that is a button. */
export interface ClockForm {
  readonly clock: number;
  readonly button: readonly [room: number, height: number];
}

/** The first times of a clock, one for each minute, each with the outline of its button. */
export function clockOf<Tone extends string>(
  { clock, button: [room, height] }: ClockForm,
  count: number,
  x: (time: number) => number,
  toneOf: (time: number) => Tone,
  strength = 1,
): readonly {
  readonly time: number;
  readonly text: Label<Tone>;
  readonly outline: readonly Place[];
}[] {
  return Array.from({ length: count }, (_, i) => {
    const time = i + 1;
    const text = typeset<Tone>(
      `time ${time}`,
      [x(time), clock + HALF * LABEL_STYLES.note.size],
      clockAt(time),
      toneOf(time),
      "note",
      { strength },
    );
    const [left, right] = edgesOf(text);
    return { time, text, outline: piece(left - room, right + room, clock, height, height / 2) };
  });
}

/** The place of a row of pills: from the left end, at the height of their middle. */
export interface PillForm {
  readonly at: Place;
  readonly height: number;
  /** The space between the words and the end of the pill. */
  readonly room: number;
  readonly gap: number;
  readonly size: number;
}

export interface Pill<Tone extends string> {
  readonly key: string;
  /** The place in the row. The first one is 0. */
  readonly i: number;
  readonly words: string;
  readonly text: Label<Tone>;
  readonly outline: readonly Place[];
  readonly strength: number;
  readonly on: boolean;
}

/** Words in pills, side by side. Each pill is as wide as its words. `isOn`: the choice of this pill shows now. */
export function pillsOf<Tone extends string>(
  { at, height, room, gap, size }: PillForm,
  key: string,
  texts: readonly string[],
  strength: number,
  tones: { readonly on: Tone; readonly off: Tone },
  isOn: (i: number) => boolean = () => false,
): readonly Pill<Tone>[] {
  let left = at[0];
  return texts.map((words, i) => {
    const text = typeset<Tone>(
      `${key} ${i}`,
      [left + room, at[1] + 0.3 * size],
      words,
      isOn(i) ? tones.on : tones.off,
      "value",
      { size, anchor: "start", strength },
    );
    const right = edgesOf(text)[1] + room;
    const outline = piece(left, right, at[1], height, height / 2);
    left = right + gap;
    return { key: `${key} ${i}`, i, words, text, outline, strength, on: isOn(i) };
  });
}

/** The pills of a choice: the ones that are on are filled, and each of the others has a thin edge. */
export const choiceLayer = <Tone extends string>(
  pills: readonly Pill<Tone>[],
  tones: { readonly filled: Tone; readonly edge: Tone },
): Layer<Tone> => ({
  surfaces: pills.flatMap(({ key, outline, on, strength }) =>
    on ? [{ key, outline, tone: tones.filled, light: 1, strength }] : [],
  ),
  lines: pills.flatMap(({ key, outline, on, strength }) =>
    on
      ? []
      : [
          {
            key: `${key} edge`,
            // The line repeats its first two places, so it is closed where it starts, too.
            points: [...outline, ...outline.slice(0, 2)],
            width: 0.22,
            tone: tones.edge,
            strength,
          },
        ],
  ),
  labels: pills.map(({ text }) => text),
});

/** The place for a click on a pill. */
export const areaOf = (
  { key, words, outline }: Pill<string>,
  set: Readonly<Record<string, number>>,
  pressed?: boolean,
): Area => ({
  key,
  corners: outline,
  label: words,
  tabStop: true,
  set,
  ...(pressed === undefined ? {} : { pressed }),
});

/** The left edge of a picture, and its note: the first baseline, and the way to the next line. */
export interface NoteForm {
  /** Half of the width of the picture. */
  readonly half: number;
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

/** Text at the bottom of the picture, from its left edge. If `line` is null, all parts are on one line. */
export function noteLines<Tone extends string>(
  key: string,
  { half, note: { y, size, line } }: NoteForm,
  parts: readonly string[],
  tone: Tone,
  strength: number,
): readonly Label<Tone>[] {
  return (line === null ? [parts.join(" ")] : parts).map((text, i) =>
    typeset<Tone>(`${key} ${i}`, [-half, y + i * (line ?? 0)], text, tone, "note", {
      anchor: "start",
      size,
      strength,
    }),
  );
}

/** The answer of a scene: one sentence in the picture font, in cream, at the place of the notes. */
export function answerLines<Tone extends string>(
  { half, note: { y, line }, answer }: NoteForm & { readonly answer: number },
  parts: readonly string[],
  tone: Tone,
  strength: number,
): readonly Label<Tone>[] {
  return (line === null ? [parts.join(" ")] : parts).map((words, i) =>
    typeset<Tone>(`answer ${i}`, [-half, y + i * (line ?? 0)], words, tone, "value", {
      anchor: "start",
      size: answer,
      strength,
    }),
  );
}

/**
 * An arrow as a line, from its left end: the shaft, and then the two sides of its head. The picture font has
 * no arrow.
 */
export function arrowLine<Tone extends string>(
  key: string,
  [left, y]: Place,
  width: number,
  tone: Paint<Tone>,
  strength: number,
): Line<Tone> {
  const tip: Place = [left + width, y];
  const side = (way: number): Place => [left + width * 0.66, y + way * width * 0.26];
  return {
    key,
    points: [[left, y], tip, side(-1), tip, side(1)],
    width: width * 0.085,
    tone,
    strength,
  };
}
