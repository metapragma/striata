/**
 * What the picture shows at a moment, without any place: which cells are bright,
 * which cells have melted, and which word stands in each cell. Both forms of the
 * picture show the same story.
 *
 * First, a new row comes to the table. Then two rows stand alone, and the columns
 * in which they must be equal melt.
 */
import { lightAt } from "../../../math/cut/lights";
import { type AnyColumn, TABLE } from "../../../math/cut/table";
import { turn, type Word } from "../../../math/cut/words";
import { clamp, smooth, smoother, within } from "../../../math/motion";
import {
  COLUMNS,
  FIRST,
  GUEST,
  mustBeEqual,
  type Result,
  ROWS,
  resultOf,
  secondFor,
  type Values,
} from "./rules";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WhenParams = {
  /** The number of what is bright: see `LIGHTS`. Between two numbers, the light changes. */
  readonly light: number;
  /** From 0 to 1: a new row comes and stands below the table. From 1 to 2: it goes to the table. */
  readonly guest: number;
  /** From 0 to 1: the new row gets the id of the first pilot. */
  readonly renumber: number;
  /** The lines between equal names, and between equal ids. From 1 to 2: the line to the new row. */
  readonly names: number;
  readonly ids: number;
  /** From 0 to 1: two rows of the table stay, and get large. */
  readonly zoom: number;
  /** The number of the second row: see `SECONDS`. Between two numbers, its words change. */
  readonly pair: number;
  /** From 0 to 1, for each column: the two rows become equal there, and the two cells melt. */
  readonly code: number;
  readonly day: number;
  readonly id: number;
  /** The name and the base together. */
  readonly rest: number;
  /** The cut. From 0 to 1: the flights get the id, too. From 1 to 2: the two parts go to their sides. */
  readonly cut: number;
  /** From 0 to 1: the lines between equal ids of the two parts. */
  readonly lines: number;
  /** From 0 to 1: the word below the two rows. */
  readonly answer: number;
  /** 1: the person says that the two rows are equal in this column. */
  readonly pickName: number;
  readonly pickBase: number;
  readonly pickId: number;
  readonly pickCode: number;
  readonly pickDay: number;
};

/** The control of each column. */
export const PICKS = {
  name: "pickName",
  base: "pickBase",
  id: "pickId",
  code: "pickCode",
  day: "pickDay",
} as const satisfies Record<AnyColumn, keyof WhenParams>;

/** The columns that the person has clicked. */
export const pickedOf = (params: WhenParams): readonly AnyColumn[] =>
  COLUMNS.filter((column) => params[PICKS[column]] >= 1);

/** The new row stands below the rows of the table. */
export const NEW = TABLE.length;

/** The rows of the table that stay when two rows stand alone. */
const FIRST_ROW = 0;
const SECOND_ROW = 3;
/** The rows of the first pilot. */
const ADA = [0, 1] as const;

/** The second rows, one after the other. Each of them is a row of the table. */
export const SECONDS: readonly Values[] = [
  ROWS[SECOND_ROW] ?? FIRST,
  ROWS[ADA[1]] ?? FIRST,
  secondFor([]),
];

/** What is bright: cells, by their row and their column. `start` has the columns that decide. */
interface Light {
  readonly start: readonly AnyColumn[];
  readonly lit: (row: number, column: AnyColumn) => boolean;
}

const inColumns = (start: readonly AnyColumn[], ...columns: readonly AnyColumn[]): Light => ({
  start,
  lit: (_, column) => columns.includes(column),
});
const inRows = (rows: readonly number[], light: Light): Light => ({
  ...light,
  lit: (row, column) => rows.includes(row) && light.lit(row, column),
});
const all = (...start: readonly AnyColumn[]): Light => ({ start, lit: () => true });
const none: Light = { start: [], lit: () => false };

export const LIGHTS = {
  table: all(),
  ada: inRows(ADA, inColumns(["name"], "name", "base")),
  names: inColumns(["name"], "name", "base"),
  ids: inColumns(["id"], "id", "base"),
  luck: inColumns(["name", "id"], "name", "id", "base"),
  comes: inRows([NEW], all()),
  sameName: inRows([...ADA, NEW], inColumns(["name"], "name", "base")),
  again: inRows([NEW], all()),
  sameId: inRows([...ADA, NEW], inColumns(["id"], "id", "base")),
  rule: inColumns(["id"], "id", "base"),
  ruleAll: inColumns(["id"], "id", "base", "name"),
  two: none,
  code: inColumns(["code"], "code"),
  codeDay: inColumns(["code", "day"], "code", "day"),
  pilot: inColumns(["code", "day"], "code", "day", "id"),
  everything: all("code", "day"),
  apart: none,
  id: inColumns(["id"], "id"),
  some: inColumns(["id"], "id", "name", "base"),
  others: inColumns(["id"], "code", "day"),
  copy: inColumns(["id"], "id", "name", "base"),
  parts: all(),
  pilotKey: inColumns(["id"], "id", "name", "base"),
  flightKey: inColumns(["code", "day"], "code", "day"),
  end: all(),
  quiet: none,
} as const satisfies Record<string, Light>;

export type LightName = keyof typeof LIGHTS;
const LIGHT_LIST: readonly Light[] = Object.values(LIGHTS);

/** The number of a light, for the timeline. */
export const lightOf = (name: LightName): number => Object.keys(LIGHTS).indexOf(name);

export type PerColumn<T> = Readonly<Record<AnyColumn, T>>;
const perColumn = <T>(of: (column: AnyColumn) => T): PerColumn<T> => ({
  name: of("name"),
  base: of("base"),
  id: of("id"),
  code: of("code"),
  day: of("day"),
});

export interface StoryRow {
  /** The place in the table. */
  readonly index: number;
  /** The place if two rows stand alone. The other rows go away then. */
  readonly slot: number | null;
  readonly words: PerColumn<Word>;
  readonly light: PerColumn<number>;
}

export interface Story {
  readonly rows: readonly StoryRow[];
  /** The new row: its strength, and how far it is a part of the table. */
  readonly guest: { readonly strength: number; readonly joined: number };
  /** The lines between equal names and between equal ids: the pair of rows, and how far the line has come. */
  readonly links: readonly {
    readonly column: "name" | "id";
    readonly rows: readonly [number, number];
    readonly way: number;
  }[];
  readonly zoom: number;
  readonly melt: PerColumn<number>;
  readonly own: number;
  readonly apart: number;
  readonly lines: number;
  /** The light of the name of each column. */
  readonly heads: PerColumn<number>;
  readonly answer: { readonly result: Result; readonly strength: number };
  /** The picture has places for a click. The page shows them only in a step that offers these controls. */
  readonly free: boolean;
}

/** The part of the way in which a word that must be equal changes. After that, the cells melt. */
const TURNED = 0.45;

export function storyOf(params: WhenParams): Story {
  const picked = pickedOf(params);
  const isPicked = picked.length > 0;
  const pair = clamp(params.pair, 0, SECONDS.length - 1);
  const [before = FIRST, second = FIRST] = isPicked
    ? [secondFor(picked), secondFor(picked)]
    : [SECONDS[Math.floor(pair)], SECONDS[Math.ceil(pair)]];
  const must = mustBeEqual(picked);

  const equal = perColumn((column): number => {
    if (isPicked) {
      return must.includes(column) ? 1 : 0;
    }
    return column === "name" || column === "base" ? params.rest : params[column];
  });
  const isSame = (column: AnyColumn): boolean => second[column] === FIRST[column];
  const between = lightAt(LIGHT_LIST, params.light);
  const lightOfRow = (row: number): PerColumn<number> =>
    perColumn((column) =>
      isPicked ? (must.includes(column) ? 1 : 0) : between((light) => light.lit(row, column)),
    );

  const still = (text: string): Word => ({ text, strength: 1 });
  /** The word of the second row. It changes to the word of the first row when it must be equal. */
  const wordOfSecond = (column: AnyColumn): Word => {
    const own = turn(before[column], second[column], pair - Math.floor(pair));
    const word = turn(second[column], FIRST[column], within(equal[column], 0, TURNED));
    return word.text === second[column]
      ? { text: own.text, strength: own.strength * word.strength }
      : word;
  };
  const wordsOf = (values: Values): PerColumn<Word> => perColumn((column) => still(values[column]));
  const isAlone = params.zoom > 0 || isPicked;
  const rows = ROWS.map((values, index): StoryRow => {
    const slot = index === FIRST_ROW ? 0 : index === SECOND_ROW ? 1 : null;
    return {
      index,
      slot,
      words: slot === 1 && isAlone ? perColumn(wordOfSecond) : wordsOf(values),
      light: lightOfRow(index),
    };
  });
  const guest: StoryRow = {
    index: NEW,
    slot: null,
    words: { ...wordsOf(GUEST), id: turn(GUEST.id, FIRST.id, params.renumber) },
    light: lightOfRow(NEW),
  };

  const link = (column: "name" | "id", progress: number) =>
    [
      { column, rows: [ADA[0], ADA[1]] as const, way: smooth(within(progress, 0, 1)) },
      { column, rows: [ADA[1], NEW] as const, way: smooth(within(progress, 1, 2)) },
    ] as const;

  const now = LIGHT_LIST[clamp(Math.round(params.light), 0, LIGHT_LIST.length - 1)];
  const start = isPicked ? picked : (now?.start ?? []);
  return {
    rows: [...rows, guest],
    guest: {
      strength: isPicked ? 0 : smooth(within(params.guest, 0, 1)),
      joined: smoother(within(params.guest, 1, 2)),
    },
    links: isPicked ? [] : [...link("name", params.names), ...link("id", params.ids)],
    zoom: isPicked ? 1 : params.zoom,
    melt: perColumn((column) =>
      smoother(isSame(column) ? equal[column] : within(equal[column], TURNED - 0.05, 1)),
    ),
    own: isPicked ? 0 : smoother(within(params.cut, 0, 1)),
    apart: isPicked ? 0 : smoother(within(params.cut, 1, 2)),
    lines: isPicked ? 0 : smooth(params.lines),
    heads: perColumn((column) =>
      isPicked
        ? picked.includes(column)
          ? 1
          : 0
        : between((light) => light.start.includes(column)),
    ),
    answer: { result: resultOf(start).result, strength: isPicked ? 1 : smooth(params.answer) },
    free: isPicked || (params.zoom >= 1 && params.cut <= 0),
  };
}
