/**
 * Rows over a line of numbers. Each row stands at its number, from left to right, so the rows of one
 * line are in order. A line holds a page of a table, or a sorted run. In a merge, the rows of some
 * lines fall down to one line, from the smallest number to the largest one.
 *
 * Pure: no graphics, no DOM.
 */
import { boxAt } from "./cards";
import { edgesOf, type Label, type Paint, type Place, type Surface, typeset } from "./drawing";
import { afterOther } from "./film";
import { smooth, within } from "./motion";
import { inMiddle } from "./parts";

export interface LaneForm {
  /** The left end of number 1, and the width of each number. */
  readonly left: number;
  readonly step: number;
}

/** The space between a row and the end of its place on each side, as a part of the width of a number. */
const INSET = 0.05;
/** The corners of a row are a little round. */
const RADIUS = 0.6;
/** The part of the height of a row that a bar between two rows has. */
const BAR = 0.36;

export interface Look {
  readonly light?: number;
  readonly strength?: number;
}

/** The middle of the place of a number. */
export const xOf = ({ left, step }: LaneForm, number: number): number =>
  left + (number - 0.5) * step;

/** A row at its number. `y`: the middle of its line. */
export const rowAt = <Tone extends string>(
  key: string,
  form: LaneForm,
  number: number,
  y: number,
  height: number,
  tone: Tone,
  look: Look = {},
): Surface<Tone> =>
  boxAt<Tone>(
    key,
    [xOf(form, number) - (0.5 - INSET) * form.step, y - height / 2],
    [(1 - 2 * INSET) * form.step, height],
    RADIUS,
    tone,
    look,
  );

/** The number of a row, on it. */
export const numberAt = <Tone extends string>(
  key: string,
  form: LaneForm,
  number: number,
  y: number,
  size: number,
  tone: Paint<Tone>,
  strength = 1,
): Label<Tone> =>
  inMiddle<Tone>(key, [xOf(form, number), y], `${number}`, tone, size, { strength });

/** The bar behind the rows that belong together, from the first row to the last one. */
export const barAt = <Tone extends string>(
  key: string,
  form: LaneForm,
  [from, to]: readonly [from: number, to: number],
  y: number,
  height: number,
  tone: Tone,
  look: Look = {},
): Surface<Tone> =>
  boxAt<Tone>(
    key,
    [xOf(form, from), y - (BAR * height) / 2],
    [xOf(form, to) - xOf(form, from), BAR * height],
    RADIUS / 2,
    tone,
    look,
  );

/** The space between the band and the place of its number, on each side. */
const AROUND = 0.3;
/** An upright band behind the rows, at one number. */
export const bandBehind = <Tone extends string>(
  form: LaneForm,
  number: number,
  [top, bottom]: readonly [top: number, bottom: number],
  tone: Tone,
  strength: number,
): Surface<Tone> =>
  boxAt<Tone>(
    "band",
    [xOf(form, number) - form.step / 2 - AROUND, top],
    [form.step + 2 * AROUND, Math.max(0, bottom - top)],
    RADIUS,
    tone,
    { strength },
  );

/** A large number, and the small words after it. */
export function countAt<Tone extends string>(
  key: string,
  at: Place,
  [n, words]: readonly [n: number, words: string],
  sizes: { readonly large: number; readonly small: number },
  tones: { readonly large: Paint<Tone>; readonly small: Paint<Tone> },
  strength: number,
): readonly Label<Tone>[] {
  const more = { anchor: "start", strength } as const;
  const large = typeset<Tone>(key, at, `${n}`, tones.large, "title", {
    ...more,
    size: sizes.large,
  });
  const after: Place = [edgesOf(large)[1] + 0.5 * sizes.small, at[1]];
  return [
    large,
    typeset<Tone>(`${key} unit`, after, words, tones.small, "note", {
      ...more,
      size: sizes.small,
    }),
  ];
}

/** A short text, and how much of it is there. */
export type Note = readonly [id: string, words: string, strength: number];
/** Short texts that stand at one place, one after the other. A text is gone before the next one comes. */
export const notesAt = <Tone extends string>(
  notes: readonly Note[],
  at: Place,
  size: number,
  tone: Paint<Tone>,
): readonly Label<Tone>[] =>
  notes
    .filter(([, , strength]) => strength > 0)
    .map(([id, words, strength]) =>
      typeset<Tone>(`note ${id}`, at, words, tone, "note", {
        anchor: "start",
        size,
        strength: afterOther(strength),
      }),
    );

/** A color that comes over a part. `k`: how much of it is there. */
export interface Layer<Tone extends string> {
  readonly name: string;
  readonly tone: Tone;
  readonly k: number;
}

/** A part in its own color, and over it the same part in other colors. When a layer is there, the part below it goes. */
export function inLayers<Tone extends string>(
  key: string,
  part: (key: string, tone: Tone, look: Look) => Surface<Tone>,
  own: { readonly tone: Tone; readonly light: number; readonly strength: number },
  layers: readonly Layer<Tone>[],
): readonly Surface<Tone>[] {
  const { tone, light, strength } = own;
  const covered = Math.max(0, ...layers.map(({ k }) => within(k, 0.8, 1)));
  return [
    part(key, tone, { light, strength: strength * (1 - covered) }),
    ...layers.map((layer) =>
      part(`${key} ${layer.name}`, layer.tone, { strength: strength * layer.k }),
    ),
  ];
}

/**
 * A merge as a motion. `out` says how many rows are out. The time of one row has three parts: the
 * band goes to its number, the row falls, and then the next row or the next page comes to the front.
 */
const BAND: readonly [number, number] = [0, 0.3];
const FALL: readonly [number, number] = [0.25, 0.7];
const NEXT: readonly [number, number] = [0.75, 1];
/** At this part of the time of a row, the row is out and nothing has come to its place yet. */
export const EMPTY = 0.72;

/** The row that the band is on, by its place in the result: 1 is the first one. */
export const bandOf = (out: number): number =>
  Math.max(1, Math.floor(out) + smooth(within(out - Math.floor(out), ...BAND)));
/** How far a row is on its way down. `i`: its place in the result. The first row is 0. */
export const fallOf = (out: number, i: number): number => smooth(within(out - i, ...FALL));
/** How much of the thing that comes after this row is there. */
export const nextOf = (out: number, i: number): number => smooth(within(out - i, ...NEXT));
