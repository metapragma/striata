/** The places and the sizes of the two forms of the picture. */
import { CAPTION, LABEL_STYLES, type Place } from "../../../math/drawing";
import { LISTS, PARTNERS } from "./queue";

type Size = readonly [width: number, height: number];

/** The part for the user: a card for each module, the buttons, and the switch for the wrong take. */
export interface UserForm {
  /** The upper left corners of the two cards. */
  readonly cards: readonly [Place, Place];
  readonly card: Size;
  /** From the corner of a card to the baselines of its two texts, and their sizes. */
  readonly name: { readonly at: Place; readonly size: number };
  readonly read: { readonly at: Place; readonly size: number };
  /** The upper left corner of each button, in the order of the film. */
  readonly buttons: readonly Place[];
  readonly button: Size;
  readonly word: number;
  /** The switch: the text before it, or null, and its two parts. */
  readonly choice: {
    readonly text: Place | null;
    readonly parts: readonly [Place, Place];
    readonly size: Size;
    readonly word: number;
  };
}

/** The hidden states of one module. */
export interface StatesForm {
  /** The middle of each state. */
  readonly at: readonly Place[];
  readonly size: Size;
  readonly word: number;
  /** From the middle of a state to the end of its lines, and to the middle of its read. */
  readonly port: Place;
  readonly read: Place;
}

export interface Form {
  /** The way from the middle to the left and right end of all parts. The picture is a little wider. */
  readonly half: number;
  readonly user: UserForm;
  /** The same part before the hidden states show: larger, and in the middle. */
  readonly alone: UserForm;
  /** The state of each module now, before all states show: the middle of the two tiles. */
  readonly large: {
    readonly at: readonly [Place, Place];
    readonly size: Size;
    readonly word: number;
  };
  readonly one: StatesForm;
  readonly two: StatesForm;
  /** The size of a read beside a state. */
  readonly small: number;
  readonly line: { readonly quiet: number; readonly bright: number; readonly dot: number };
  readonly note: { readonly y: number; readonly size: number; readonly line: number | null };
}

/** The middles of the states with two lists along a way. There is more space between two groups. */
const along = (start: number, step: number, gap: number): readonly number[] =>
  PARTNERS.map((partner, i) => start + i * step + partner * gap);
/** Each state with one list is in the middle of its partners. */
const middles = (places: readonly number[]): readonly number[] =>
  LISTS.map((_, one) => {
    const own = places.filter((_, two) => PARTNERS[two] === one);
    return own.reduce((sum, place) => sum + place, 0) / own.length;
  });

const NOTE = LABEL_STYLES.note.size;
const LEFT = CAPTION[0];
const ACROSS = along(-31, 9.6, 3);
const DOWN = along(-20.6, 5, 1.1);

const WIDE_USER: UserForm = {
  cards: [
    [LEFT, -23.5],
    [LEFT, 13.5],
  ],
  card: [35, 17],
  name: { at: [3, 6.6], size: 5 },
  read: { at: [3, 13.8], size: 6 },
  buttons: [
    [LEFT, -4.4],
    [LEFT + 18, -4.4],
    [LEFT, 4.1],
    [LEFT + 18, 4.1],
  ],
  button: [17, 7.4],
  word: 4.6,
  choice: {
    text: [LEFT, 37],
    parts: [
      [LEFT + 9.5, 33.4],
      [LEFT + 22.7, 33.4],
    ],
    size: [12.3, 7.2],
    word: 4,
  },
};

const WIDE_ALONE: UserForm = {
  cards: [
    [-27.5, -26],
    [-27.5, 18],
  ],
  card: [55, 20],
  name: { at: [4, 8], size: 6 },
  read: { at: [4, 16.4], size: 7.4 },
  buttons: [
    [-27.5, -4],
    [0.75, -4],
    [-27.5, 6.2],
    [0.75, 6.2],
  ],
  button: [26.75, 8.8],
  word: 5.4,
  choice: WIDE_USER.choice,
};

export const WIDE: Form = {
  half: -LEFT,
  user: WIDE_USER,
  alone: WIDE_ALONE,
  large: {
    at: [
      [22, -15],
      [22, 22],
    ],
    size: [40, 17],
    word: 11,
  },
  one: {
    at: middles(ACROSS).map((x): Place => [x, -15]),
    size: [11, 11],
    word: 5.6,
    port: [0, 5.5],
    read: [0, -8],
  },
  two: {
    at: ACROSS.map((x): Place => [x, 22]),
    size: [8.9, 11],
    word: 5,
    port: [0, -5.5],
    read: [0, 8.4],
  },
  small: 3.4,
  line: { quiet: 0.45, bright: 0.8, dot: 0.95 },
  note: { y: 47.6, size: NOTE, line: null },
};

const TALL_USER: UserForm = {
  cards: [
    [-38, -50],
    [0.75, -50],
  ],
  card: [37.25, 14.4],
  name: { at: [2.4, 5.6], size: 4.4 },
  read: { at: [2.4, 11.8], size: 5 },
  buttons: [
    [-38, -33.6],
    [-25.3, -33.6],
    [-12.6, -33.6],
    [0.1, -33.6],
  ],
  button: [12, 6.8],
  word: 4,
  choice: {
    text: null,
    parts: [
      [14.2, -33.6],
      [26.4, -33.6],
    ],
    size: [11.6, 6.8],
    word: 3.7,
  },
};

export const TALL: Form = {
  half: 38,
  user: TALL_USER,
  alone: TALL_USER,
  large: {
    at: [
      [-19.4, -14],
      [19.4, -14],
    ],
    size: [37.2, 15],
    word: 8.6,
  },
  one: {
    at: middles(DOWN).map((y): Place => [-22.5, y]),
    size: [13, 6.4],
    word: 4,
    port: [6.5, 0],
    read: [-11.3, 0],
  },
  two: {
    at: DOWN.map((y): Place => [22, y]),
    size: [13, 4.5],
    word: 3.7,
    port: [-6.5, 0],
    read: [11.3, 0],
  },
  small: 3.1,
  line: { quiet: 0.35, bright: 0.65, dot: 0.8 },
  note: { y: 40.4, size: 3.3, line: 4.3 },
};
