/**
 * What the picture shows at a moment, without any place: which cells are bright,
 * which are there, and the values of the functions. Both forms of the picture
 * show the same story.
 */
import { lightAt } from "../../../math/cut/lights";
import { turn, type Word } from "../../../math/cut/words";
import { smooth, within } from "../../../math/motion";
import { COLUMNS, type ColumnName, FLIES, type Group, groupsBy, KEYS, type Key } from "./tables";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type GroupParams = {
  /** The answers to the two questions: the place in the list of the answers, from 1. 0: no answer. */
  readonly guess: number;
  readonly which: number;
  /** From 0 to 1: the rows of a group come together. */
  readonly together: number;
  /** From 0 to 1: the equal cells of the key melt into one cell. */
  readonly melt: number;
  /** From 0 to 1: a group gets as high as one row. */
  readonly low: number;
  /** 1: the code goes away. 2: the day, too. These columns have no single value for a group. */
  readonly refused: number;
  /** 1: the sum shows its parts. 2: the sum is one value. 3: the count is there, too. */
  readonly made: number;
  /** From 0 to 1: only the key and the functions stay. To 0.4, the last column goes away. This is the result. */
  readonly result: number;
  /** From 0 to 1: the large number shows. */
  readonly total: number;
  /** From 0 to 1: the only row of a group goes away. */
  readonly alone: number;
  /** From 0 to 1: the names of the columns become places for a click. */
  readonly open: number;
  /** The number of what is bright: see `LIGHTS`. Between two numbers, the light changes. */
  readonly light: number;
  /** The key that the person groups by: its place in `KEYS`. Only while the picture is open. */
  readonly by: number;
  /** The row that the person takes away, from 1. 0: none. Only while the picture is open. */
  readonly pick: number;
};

export type FunctionName = "count" | "sum";

/** What is bright. A group has the value of its key. */
interface Light {
  readonly key: (value: Group["value"]) => boolean;
  readonly cell: (row: number, column: ColumnName) => boolean;
  readonly made: (value: Group["value"], name: FunctionName) => boolean;
}

const yes = (): boolean => true;
const no = (): boolean => false;

const GROUPS = groupsBy(KEYS[0]);
/** The first group with more than one row, and the first group with one row: the two examples. */
export const MANY = GROUPS.find(({ rows }) => rows.length > 1) as Group;
export const ONE = GROUPS.find(({ rows }) => rows.length === 1) as Group;
const [many, one] = [MANY.value, ONE.value];
const isOf = (group: Group, i: number): boolean => group.rows.includes(i);

/** In the order of the steps, because the light goes through all numbers between two of them. */
export const LIGHTS = {
  all: { key: yes, cell: yes, made: yes },
  codes: { key: no, cell: (i, c) => c === "code" && isOf(MANY, i), made: no },
  oneCode: { key: no, cell: (i, c) => c === "code" && isOf(ONE, i), made: no },
  code: { key: no, cell: (_, c) => c === "code", made: no },
  day: { key: no, cell: (_, c) => c === "day", made: no },
  hours: {
    key: no,
    cell: (i, c) => c === "hours" && isOf(MANY, i),
    made: (v, name) => v === many && name === "sum",
  },
  count: {
    key: no,
    cell: (i) => isOf(MANY, i),
    made: (v, name) => v === many && name === "count",
  },
  result: { key: yes, cell: no, made: yes },
  one: { key: (v) => v === one, cell: (i) => isOf(ONE, i), made: (v) => v === one },
  back: { key: yes, cell: yes, made: yes },
  // The result: the key and the functions. With another key, other cells are bright.
  end: { key: yes, cell: no, made: yes },
} as const satisfies Record<string, Light>;

export type LightName = keyof typeof LIGHTS;
const LIGHT_LIST: readonly Light[] = Object.values(LIGHTS);

/** The number of a light, for the timeline. */
export const lightOf = (name: LightName): number => Object.keys(LIGHTS).indexOf(name);

/** A cell: how bright it is, how far it is taken away, and how far it is there. */
export interface Shown {
  readonly light: number;
  readonly gone: number;
  readonly strength: number;
}

export interface GroupStory extends Group {
  readonly key: Shown;
  readonly made: Readonly<Record<FunctionName, Omit<Shown, "gone"> & { readonly word: Word }>>;
}

export interface Story {
  readonly by: Key;
  readonly groups: readonly GroupStory[];
  /** For each row, its cells. The cells of the key melt, and the group shows them. */
  readonly cells: readonly Readonly<Record<ColumnName, Shown>>[];
  readonly together: number;
  readonly melt: number;
  readonly low: number;
  readonly result: number;
  /** The number of the groups that have a row: these are the rows of the result. */
  readonly count: number;
  readonly total: number;
  readonly open: number;
  readonly heads: Readonly<Record<ColumnName | FunctionName, number>>;
  /** The strength of the name of the table. */
  readonly name: number;
  /** The picture has places for a click. */
  readonly free: boolean;
}

/** Which part of a function is there: it comes, it shows its parts, and then its value. */
const MADE = { sum: { comes: 0, turns: 1 }, count: { comes: 2, turns: 3 } } as const;

/** The value of a function of some rows, in words: its parts, and the one value. */
export function madeOf(name: FunctionName, rows: readonly number[]): readonly [string, string] {
  const parts = rows.map((i) => (name === "sum" ? (FLIES[i]?.hours ?? 0) : 1));
  return [parts.join(" + "), `${parts.reduce((sum, part) => sum + part, 0)}`];
}

export function storyOf(params: GroupParams): Story {
  const free = params.open >= 1;
  const by = KEYS[free ? params.by : 0] ?? KEYS[0];
  const pick = free ? params.pick : 0;
  const light = lightAt(LIGHT_LIST, params.light);
  const goneOf = (i: number): number =>
    pick === i + 1 ? 1 : ONE.rows.includes(i) ? smooth(params.alone) : 0;
  const leaves = 1 - smooth(within(params.result, 0, 0.4));
  /** How far a column is still there, if SQL does not take it. */
  const own = {
    id: 1,
    code: 1 - smooth(within(params.refused, 0, 1)),
    day: 1 - smooth(within(params.refused, 1, 2)),
    hours: 1,
  } as const satisfies Record<ColumnName, number>;

  const cells = FLIES.map((_, i) => {
    const shown = COLUMNS.map((column): [ColumnName, Shown] => [
      column,
      {
        light: light((l) => l.cell(i, column)),
        gone: goneOf(i),
        strength: leaves * own[column],
      },
    ]);
    return Object.fromEntries(shown) as Record<ColumnName, Shown>;
  });

  const groups = groupsBy(by).map(({ value, rows }): GroupStory => {
    const stay = rows.filter((i) => goneOf(i) < 0.5);
    // A group goes away with its last row.
    const gone = Math.min(...rows.map(goneOf));
    const madeBy = (name: FunctionName) => {
      const { comes, turns } = MADE[name];
      const [parts, whole] = madeOf(name, stay.length > 0 ? stay : rows);
      return {
        light: light((l) => l.made(value, name)),
        strength: smooth(within(params.made, comes, comes + 1)) * (1 - gone),
        word:
          name === "sum"
            ? turn(parts, whole, within(params.made, turns, turns + 1))
            : turn(whole, whole, 1),
      };
    };
    return {
      value,
      rows,
      key: { light: light((l) => l.key(value)), gone, strength: 1 },
      made: { count: madeBy("count"), sum: madeBy("sum") },
    };
  });

  return {
    by,
    groups,
    cells,
    together: params.together,
    melt: params.melt,
    low: params.low,
    result: params.result,
    count: groups.filter(({ key }) => key.gone < 0.5).length,
    total: smooth(params.total),
    open: smooth(params.open),
    heads: {
      id: 1,
      code: leaves * own.code,
      day: leaves * own.day,
      hours: leaves,
      sum: smooth(within(params.made, 0, 1)),
      count: smooth(within(params.made, 2, 3)),
    },
    name: 1 - smooth(within(params.together, 0, 0.2)),
    free,
  };
}
