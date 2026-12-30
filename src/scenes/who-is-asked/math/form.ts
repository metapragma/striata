/**
 * The places of the picture, in its two forms. The ids stand on one line at the
 * top, the machines stand beside each other, and the bases stand at the bottom. So
 * a question about an id comes from above, and a question about a base from below.
 */
import { CAPTION, LABEL_STYLES, type LabelStyle, type Place } from "../../../math/drawing";

/** A text in a row or in a card: from the left end and from the middle of the height to its baseline. */
export interface Spot {
  readonly x: number;
  readonly down: number;
  readonly anchor: "start" | "end";
  readonly style: LabelStyle;
  readonly size: number;
}

export interface Form {
  /** From one id to the next one on the line. The first id is half of it from the left end. */
  readonly idPitch: number;
  /** The left end of the line of ids, and of the first machine. */
  readonly left: number;
  readonly idLine: { readonly y: number; readonly size: number; readonly height: number };
  readonly card: {
    /** From the left end of a machine to the left end of the next one. */
    readonly pitch: number;
    readonly width: number;
    readonly top: number;
    /** The lower end without the second list, and with it. */
    readonly ends: readonly [short: number, long: number];
    readonly radius: number;
    /** The baseline of the rule, from the top. */
    readonly head: Spot;
    /** The space at the left and at the right of a row. */
    readonly inset: number;
  };
  readonly row: {
    /** The upper end of the first row. */
    readonly top: number;
    readonly pitch: number;
    readonly height: number;
    readonly radius: number;
    readonly id: Spot;
    readonly name: Spot;
    readonly base: Spot;
  };
  readonly list: {
    readonly top: number;
    readonly height: number;
    readonly base: Spot;
    /** The first id, and the step to the next one in a line and to the next line. */
    readonly ids: Spot;
    readonly step: readonly [right: number, down: number];
    readonly inLine: number;
    /** True: the lines of ids are in the middle of the height. */
    readonly middle: boolean;
    /** From the left end: where the question comes in, and where the lines to the left and to the right go out. */
    readonly enter: number;
    readonly leave: readonly [left: number, right: number];
  };
  readonly bases: {
    readonly y: number;
    readonly size: number;
    readonly height: number;
    readonly width: number;
    /** The middle of the first base, and the step to the next one. */
    readonly first: number;
    readonly pitch: number;
  };
  /** The number of machines, and the word beside it: the baseline, and the sizes. */
  readonly count: { readonly at: Place; readonly number: number; readonly word: number };
  readonly note: { readonly at: Place; readonly size: number };
}

/** From the middle of a word or a number to its baseline, for the size 1. */
export const LOWER = 0.327;

const { data, value } = LABEL_STYLES;

const spot = (
  x: number,
  down: number,
  style: LabelStyle,
  size: number,
  anchor: Spot["anchor"] = "start",
): Spot => ({ x, down, anchor, style, size });

export const WIDE: Form = {
  idPitch: 10.4,
  left: -83.2,
  idLine: { y: -25, size: 5.2, height: 7.4 },
  card: {
    pitch: 41.6,
    width: 39.8,
    top: -12.4,
    ends: [23.4, 34.4],
    radius: 2.2,
    head: spot(2.8, 5.4, "value", value.size),
    inset: 1,
  },
  row: {
    top: -4.6,
    pitch: 6.8,
    height: 6.3,
    radius: 1.6,
    id: spot(1.8, LOWER * 5.2, "count", 5.2),
    name: spot(11.2, LOWER * 4.7, "value", 4.7),
    base: spot(35.8, LOWER * 4.7, "data", data.size, "end"),
  },
  list: {
    top: 23.7,
    height: 9.7,
    base: spot(1.8, LOWER * 4.5, "value", 4.5),
    ids: spot(18.2, LOWER * 4, "count", 4, "end"),
    step: [5.9, 4.4],
    inLine: 4,
    middle: true,
    enter: 7,
    leave: [2.4, 16.2],
  },
  bases: { y: 43.4, size: 5.6, height: 7.6, width: 17, first: -74.7, pitch: 18.4 },
  count: { at: [82.2, 46.4], number: 14, word: 6.6 },
  note: { at: [CAPTION[0], 44.6], size: LABEL_STYLES.note.size },
};

export const TALL: Form = {
  idPitch: 4.9,
  left: -39.2,
  idLine: { y: -45, size: 3.2, height: 7.4 },
  card: {
    pitch: 19.6,
    width: 18.8,
    top: -33,
    ends: [8.6, 24.4],
    radius: 1.8,
    head: spot(1.4, 4.6, "value", 3.1),
    inset: 0.7,
  },
  row: {
    top: -26.4,
    pitch: 8.6,
    height: 8.1,
    radius: 1.5,
    id: spot(1.1, LOWER * 5, "count", 5),
    name: spot(8, -0.5, "value", 3.8),
    base: spot(8, 2.8, "data", 2.7),
  },
  list: {
    top: 9.4,
    height: 14.2,
    base: spot(1.1, -3.1, "value", 3.8),
    ids: spot(4.5, 1.2, "count", 3.4, "end"),
    step: [5.3, 4],
    inLine: 3,
    middle: false,
    enter: 5.4,
    leave: [2.2, 9],
  },
  bases: { y: 36.4, size: 4.8, height: 7, width: 16, first: -29.4, pitch: 19.6 },
  count: { at: [38.4, 48], number: 11, word: 5.6 },
  note: { at: [-38.4, 47], size: 3 },
};

export const middleOfId = (form: Form, id: number): number =>
  form.left + form.idPitch * (id / 5 - 0.5);
export const leftOfCard = ({ left, card }: Form, machine: number): number =>
  left + (card.pitch - card.width) / 2 + machine * card.pitch;
