/**
 * What the picture shows at a moment, without any place: which rows are bright,
 * which cell has a cover, and which word stands in each cell. Both forms of the
 * picture show the same story.
 */
import { lightAt } from "../../../math/cut/lights";
import { type Cut, cutAt } from "../../../math/cut/rows";
import { CHEN, PILOTS, type Pilot, ROWS_OF, TABLE } from "../../../math/cut/table";
import { smooth, smoother, within } from "../../../math/motion";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type OnceParams = {
  /** The number of what is bright: see `LIGHTS`. Between two numbers, the light changes. */
  readonly light: number;
  /** The number of the cell with a cover: see `COVERS`. Halfway between two numbers there is no cover. */
  readonly cover: number;
  /** From 0 to 1: the line between the two rows of the first pilot. */
  readonly link: number;
  /** From 0 to 1: a copy of the cell in the second row goes to the covered cell. */
  readonly told: number;
  /** From 0 to 1: the first row gets the new base. From 1 to 2: the second row gets it, too. */
  readonly change: number;
  /** From 0 to 1: the pilot without a flight comes. From 1 to 2: this row goes away. */
  readonly chen: number;
  /** The cut, from 0 to 3: see `cutAt`. */
  readonly split: number;
  /** From 0 to 1: the lines between equal ids. */
  readonly lines: number;
  /** From 0 to 1: the pilot without a flight gets a row in the table of the pilots. */
  readonly seat: number;
  /** From 0 to 1: the first pilot moves back. */
  readonly back: number;
  /** The pilot that the person moves, from 1. 0: none. */
  readonly pick: number;
};

/** The pilots in the order of their ids, with the one who has no flight. */
export const ALL_PILOTS: readonly Pilot[] = [...PILOTS, CHEN].sort((a, b) => a.id - b.id);

const BASES = [...new Set(TABLE.map(({ base }) => base))];
/** The base to which a pilot moves. */
export function newBaseOf({ base }: Pilot): string {
  return BASES.at(BASES.indexOf(base) - 1) ?? base;
}

const rowsOf = ({ id }: Pilot): readonly number[] =>
  ROWS_OF[PILOTS.findIndex((pilot) => pilot.id === id)] ?? [];
/** How many flights a pilot has. In the one table, this is the number of the rows of this pilot. */
export const flightsOf = (pilot: Pilot): number => rowsOf(pilot).length;

/** What is bright: rows of pilots, rows of flights, the pilot without a flight, and lines. All numbers are rows of the table. */
interface Light {
  readonly pilots: readonly number[];
  readonly flights: readonly number[];
  readonly chen: boolean;
  readonly lines: readonly number[];
}

const NOTHING: Light = { pilots: [], flights: [], chen: false, lines: [] };
const ALL = [...TABLE.keys()];
const [ADA = [], , DARA = []] = ROWS_OF;
/** The rows of the pilots that stand in the table more than one time. */
const TWICE = ROWS_OF.filter((rows) => rows.length > 1).flat();

export const LIGHTS = {
  all: { ...NOTHING, pilots: ALL, flights: ALL },
  first: { ...NOTHING, pilots: ADA.slice(0, 1) },
  next: { ...NOTHING, pilots: ADA },
  alone: { ...NOTHING, pilots: DARA },
  move: { ...NOTHING, pilots: ADA },
  chen: { ...NOTHING, chen: true },
  rows: { ...NOTHING, flights: ALL, chen: true },
  away: { ...NOTHING, chen: true },
  twice: { ...NOTHING, pilots: TWICE },
  pilots: { ...NOTHING, pilots: ALL },
  parts: { ...NOTHING, pilots: ALL, flights: ALL, chen: true },
  own: { ...NOTHING, pilots: ALL },
  leads: { ...NOTHING, pilots: ALL, flights: ALL, chen: true },
  seat: { ...NOTHING, chen: true },
  back: { ...NOTHING, pilots: ADA, flights: ADA, lines: ADA },
  once: { ...NOTHING, pilots: ALL, chen: true },
  end: { ...NOTHING, pilots: ALL, flights: ALL, chen: true },
} as const satisfies Record<string, Light>;

export type LightName = keyof typeof LIGHTS;
const LIGHT_LIST: readonly Light[] = Object.values(LIGHTS);

/** The number of a light, for the timeline. */
export const lightOf = (name: LightName): number => Object.keys(LIGHTS).indexOf(name);

/** The numbers of the two covers, for the timeline. */
export const COVERS = { first: 1, alone: 2 } as const;
/** For each number of a cover, the row of the table with the covered base. */
const COVERED: Readonly<Record<number, number>> = {
  [COVERS.first]: ADA[0] ?? 0,
  [COVERS.alone]: DARA[0] ?? 0,
};

/** A word that changes to another word. In the middle of the change, no word is there. */
export interface Word {
  readonly text: string;
  readonly strength: number;
}

export function turn(before: string, after: string, k: number): Word {
  return k < 0.5
    ? { text: before, strength: 1 - smooth(within(k, 0, 0.45)) }
    : { text: after, strength: smooth(within(k, 0.55, 1)) };
}

export interface Story {
  readonly cut: Cut;
  /** The light of the pilot and of the flight in each row of the table, from 0 to 1. */
  readonly pilots: readonly number[];
  readonly flights: readonly number[];
  /** The light of each line. */
  readonly lights: readonly number[];
  /** How far the lines have come from the flights to the pilots. */
  readonly lines: number;
  readonly chen: {
    readonly light: number;
    /** The strength of the row below the table. */
    readonly below: number;
    /** How far this pilot has a row in the table of the pilots. */
    readonly seat: number;
  };
  /** The cells with a cover: the row, and the strength of the cover. */
  readonly covers: readonly { readonly row: number; readonly strength: number }[];
  /** The copy that goes from one row to the covered cell of another row. */
  readonly copy: { readonly from: number; readonly to: number; readonly way: number };
  readonly link: { readonly rows: readonly [number, number]; readonly way: number };
  /** The base in each row of the table, and the base of the pilot without a flight. */
  readonly bases: readonly Word[];
  readonly chenBase: Word;
  /** The picture has places for a click. The page shows them only in a step that offers this control. */
  readonly free: boolean;
}

export function storyOf(params: OnceParams, picked: Pilot | null): Story {
  const { split, lines, chen, seat } = params;
  const cut = cutAt(split);
  const between = lightAt(LIGHT_LIST, params.light);
  const own = picked === null ? null : rowsOf(picked);
  const lit = (kind: "pilots" | "flights" | "lines"): readonly number[] =>
    ALL.map((j) =>
      own === null ? between((light) => light[kind].includes(j)) : own.includes(j) ? 1 : 0,
    );

  const [first = 0, second = 0] = ADA;
  const ada = PILOTS[0] ?? CHEN;
  const baseOf = (row: number, pilot: Pilot): Word => {
    if (picked !== null) {
      return { text: picked.id === pilot.id ? newBaseOf(pilot) : pilot.base, strength: 1 };
    }
    if (pilot.id !== ada.id) {
      return { text: pilot.base, strength: 1 };
    }
    return params.back > 0
      ? turn(newBaseOf(ada), ada.base, params.back)
      : turn(
          ada.base,
          newBaseOf(ada),
          within(params.change, row === first ? 0 : 1, row === first ? 1 : 2),
        );
  };
  const coverOf = (number: number): number =>
    smooth(within(params.cover, number - 0.5, number)) *
    (1 - smooth(within(params.cover, number, number + 0.5)));

  return {
    cut,
    pilots: lit("pilots"),
    flights: lit("flights"),
    lights: lit("lines"),
    lines: smooth(lines),
    chen: {
      light: own === null ? between((light) => light.chen) : picked?.id === CHEN.id ? 1 : 0,
      below: smooth(within(chen, 0, 1)) * (1 - smooth(within(chen, 1, 2))),
      seat: smoother(seat),
    },
    covers: Object.values(COVERS).map((number) => {
      const row = COVERED[number] ?? 0;
      // A copy that has come to the covered cell takes the place of the cover.
      return { row, strength: row === first && params.told >= 1 ? 0 : coverOf(number) };
    }),
    copy: { from: second, to: first, way: smoother(params.told) },
    link: { rows: [first, second], way: smooth(params.link) },
    bases: TABLE.map((row, j) => baseOf(j, row)),
    chenBase: baseOf(-1, CHEN),
    free: seat >= 1 && cut.apart >= 1,
  };
}
