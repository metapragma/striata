/**
 * What the picture shows at a moment, without any place: which rows are bright,
 * which pairs are there, and which numbers. Both forms of the picture show the
 * same story.
 */
import { lightAt } from "../../../math/cut/lights";
import { smooth, smoother, staggered, within } from "../../../math/motion";
import { BOXES, FLIES, type IdBox, isEqual, REPEATED, SPEAKS } from "./tables";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type CountParams = {
  /** The answer to the question: its place in `GUESSES`, from 1. 0: no answer. */
  readonly guess: number;
  /** 0: two tables. 1: the tables stand at two sides of a grid. 2: one box for each id. */
  readonly place: number;
  /** How many flights have met all rows of the other table. */
  readonly paired: number;
  /** The number of what is bright: see `LIGHTS`. Between two numbers, the light changes. */
  readonly light: number;
  /** From 0 to 1: the pairs with different ids go away. */
  readonly kept: number;
  /** How many boxes show their numbers, in the order in which the words speak about them. */
  readonly sums: number;
  /** From 0 to 1: each id keeps only its first row in `speaks`, and its box gets one row high. */
  readonly once: number;
  /** The row that the person takes away: first the rows of `speaks`, then the rows of `flies`, from 1. 0: none. */
  readonly pick: number;
};

const ROWS = [...SPEAKS.keys()];
const COLUMNS = [...FLIES.keys()];
/** At this value of `place`, each box is at its own place. Then its ground comes. */
export const ARRIVED = 1.9;
/** All rows that a person can take away. */
export const PICKS = ROWS.length + COLUMNS.length;

/** What is bright: rows of `speaks`, rows of `flies`, and pairs. */
interface Light {
  readonly row: (i: number) => boolean;
  readonly column: (j: number) => boolean;
  readonly pair: (i: number, j: number) => boolean;
  /** The numbers of all boxes are bright, also in a box without a pair. */
  readonly sums?: true;
}

const yes = (): boolean => true;
const no = (): boolean => false;
/** The pair of the example: its row, and its flight with another id. */
export const ODD = { row: 0, column: 2 } as const;
const box = (id: number): Light => ({
  row: (i) => SPEAKS[i]?.id === id,
  column: (j) => FLIES[j]?.id === id,
  pair: (i, j) => SPEAKS[i]?.id === id && FLIES[j]?.id === id,
});
/** The ids that are in only one of the two tables. */
const [NO_FLIGHT, NO_LANGUAGE] = [
  BOXES.find(({ columns }) => columns.length === 0),
  BOXES.find(({ rows }) => rows.length === 0),
];

const all: Light = { row: yes, column: yes, pair: yes };
const joined: Light = { row: yes, column: yes, pair: isEqual };

/** In the order of the steps: a change of the light goes only to a neighbour, because it shows all lights on its way. */
export const LIGHTS = {
  tables: all,
  meets: { row: yes, column: (j) => j === 0, pair: (_, j) => j === 0 },
  all,
  odd: {
    row: (i) => i === ODD.row,
    column: (j) => j === ODD.column,
    pair: (i, j) => i === ODD.row && j === ODD.column,
  },
  keep: all,
  kept: joined,
  first: box(BOXES[0]?.id ?? 0),
  noFlight: box(NO_FLIGHT?.id ?? 0),
  noLanguage: box(NO_LANGUAGE?.id ?? 0),
  result: { row: no, column: no, pair: isEqual, sums: true },
  rule: joined,
  copies: {
    row: no,
    column: (j) => j === 0,
    pair: (i, j) => j === 0 && isEqual(i, j),
  },
  repeated: box(BOXES[0]?.id ?? 0),
  flights: { ...box(BOXES[0]?.id ?? 0), row: no, pair: no },
  once: { row: yes, column: no, pair: no },
  end: joined,
} as const satisfies Record<string, Light>;

export type LightName = keyof typeof LIGHTS;
const LIGHT_LIST: readonly Light[] = Object.values(LIGHTS);

/** The number of a light, for the timeline. */
export const lightOf = (name: LightName): number => Object.keys(LIGHTS).indexOf(name);

/** A row or a pair: how bright it is, and how far it is taken away. */
export interface Shown {
  readonly light: number;
  readonly gone: number;
  readonly strength: number;
}

export interface BoxStory {
  /** How many rows of each table the box has now, and how many pairs. */
  readonly left: number;
  readonly top: number;
  /** How many rows high the box is. */
  readonly high: number;
  readonly strength: number;
  readonly light: number;
}

export interface Story {
  readonly place: number;
  readonly rows: readonly Shown[];
  readonly columns: readonly Shown[];
  /** The pairs of row `i`, one for each flight. */
  readonly pairs: readonly (readonly Shown[])[];
  readonly boxes: readonly BoxStory[];
  /** The two large numbers: all pairs, and then the rows of the join. */
  readonly all: { readonly count: number; readonly strength: number };
  readonly answer: { readonly count: number; readonly strength: number };
  /** The strength of the ground below each box. */
  readonly grounds: number;
  /** The strength of the names of the tables and of their columns. */
  readonly names: number;
  /** The picture has places for a click. The page shows them only in a step that offers this control. */
  readonly free: boolean;
}

/** How many pairs of a flight come at the same time. */
const TOGETHER = 2.5;

/** The box of the example comes first. Then the boxes without a row on one side, and then the others. */
const turnOf = ({ rows, columns }: IdBox, b: number): number =>
  b === 0 ? 0 : rows.length === 0 || columns.length === 0 ? 1 : 2;
const TURNS = [...BOXES.keys()].sort((a, b) => {
  const [one, other] = [BOXES[a], BOXES[b]] as [IdBox, IdBox];
  return turnOf(one, a) - turnOf(other, b) || a - b;
});

export function storyOf(params: CountParams): Story {
  const picked = [...SPEAKS, ...FLIES][params.pick - 1];
  const once = picked ? 0 : params.once;
  // A row that is taken away changes only the box of its id.
  const light = picked ? lightAt([box(picked.id)], 0) : lightAt(LIGHT_LIST, params.light);
  const goneRow = (i: number): number =>
    params.pick === i + 1 ? 1 : REPEATED.includes(i) ? smooth(within(once, 0, 0.6)) : 0;
  // First a row goes away, then its empty place, and then the box gets lower.
  const placeOf = (i: number): number =>
    REPEATED.includes(i) ? 1 - smooth(within(once, 0.55, 0.75)) : 1;
  const highOf = (i: number): number =>
    REPEATED.includes(i) ? 1 - smooth(within(once, 0.7, 1)) : 1;
  const goneColumn = (j: number): number => (params.pick === ROWS.length + j + 1 ? 1 : 0);
  const kept = smooth(params.kept);

  const rows = ROWS.map(
    (i): Shown => ({ light: light((l) => l.row(i)), gone: goneRow(i), strength: placeOf(i) }),
  );
  const columns = COLUMNS.map(
    (j): Shown => ({ light: light((l) => l.column(j)), gone: goneColumn(j), strength: 1 }),
  );
  const pairs = ROWS.map((i) =>
    COLUMNS.map((j): Shown => {
      const met = staggered(within(params.paired, j, j + 1), i, ROWS.length, TOGETHER);
      // The empty places go before the boxes move.
      const left = isEqual(i, j) ? 1 : 1 - smooth(within(params.place, 1, 1.15));
      return {
        light: light((l) => l.pair(i, j)),
        gone: isEqual(i, j) ? Math.max(goneRow(i), goneColumn(j)) : kept,
        strength: smooth(met) * left * placeOf(i),
      };
    }),
  );
  const stays = (list: readonly Shown[], index: number): boolean => (list[index]?.gone ?? 0) < 0.5;
  const boxes = BOXES.map((own, b): BoxStory => {
    const [left, top] = [
      own.rows.filter((i) => stays(rows, i)).length,
      own.columns.filter((j) => stays(columns, j)).length,
    ];
    return {
      left,
      top,
      high: own.rows.reduce((sum, i) => sum + highOf(i), 0),
      strength: smooth(within(params.sums, TURNS.indexOf(b), TURNS.indexOf(b) + 1)),
      light: Math.max(
        light(({ sums }) => sums === true),
        ...own.rows.map((i) => rows[i]?.light ?? 0),
        ...own.columns.map((j) => columns[j]?.light ?? 0),
        ...own.rows.flatMap((i) => own.columns.map((j) => pairs[i]?.[j]?.light ?? 0)),
      ),
    };
  });
  const met = smooth(within(params.paired, COLUMNS.length - 1, COLUMNS.length));
  return {
    place: params.place,
    rows,
    columns,
    pairs,
    boxes,
    all: {
      count: ROWS.length * COLUMNS.length,
      strength: met * (1 - smooth(within(params.kept, 0, 0.5))),
    },
    answer: {
      count: boxes.reduce((sum, { left, top }) => sum + left * top, 0),
      strength: smoother(within(params.kept, 0.5, 1)),
    },
    grounds: smooth(within(params.place, ARRIVED, 2)),
    names: 1 - smooth(within(params.place, 0, 0.15)),
    free: params.place >= 2,
  };
}
