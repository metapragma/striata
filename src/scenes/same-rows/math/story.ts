/**
 * What the picture shows at a moment, without any place: which rows and pairs are
 * bright, which are there, and the numbers. Both forms of the picture show the
 * same story.
 */
import { lightAt } from "../../../math/cut/lights";
import { smooth, staggered, within } from "../../../math/motion";
import {
  type Filter,
  type Flight,
  fliesOnFriday,
  fliesWith,
  isFriday,
  isOslo,
  type Order,
  PILOTS,
  type Result,
  resultOf,
} from "./tables";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SameParams = {
  /** The answer to the question: its place in `GUESSES`, from 1. 0: no answer. */
  readonly guess: number;
  /** From 0 to 1: the pairs come. */
  readonly pairs: number;
  /** From 0 to 1: the join takes away the pairs with different ids. */
  readonly joined: number;
  /** From 0 to 1: only Oslo stays. The filter takes away pilots before the pairs come, or pairs after it. */
  readonly osloFirst: number;
  readonly osloLast: number;
  /** From 0 to 1: only Friday stays, in the same two ways. */
  readonly fridayFirst: number;
  readonly fridayLast: number;
  /** From 0 to 1: the join is a left join. It has one more place for each pilot. */
  readonly left: number;
  /** 0: the numbers are for the filter "Oslo". 1: for the filter "Friday". */
  readonly friday: number;
  /** From 0 to 1: the number of the rows shows, for the filter last and for the filter first. */
  readonly late: number;
  readonly early: number;
  /** The number of what is bright: see `LIGHTS`. Between two numbers, the light changes. */
  readonly light: number;
  /** 1: the flights are places for a click. */
  readonly open: number;
  /** The flight that the person moves to another day, from 1. 0: none. Only while the picture is open. */
  readonly change: number;
};

/** What is bright: pilots, flights, the two halves of a pair, and the places without a flight. */
interface Light {
  readonly pilot: (i: number) => boolean;
  readonly flight: (j: number) => boolean;
  /** The half with the pilot, and the half with the flight. */
  readonly name: (i: number, j: number) => boolean;
  readonly code: (i: number, j: number) => boolean;
  readonly none: (i: number) => boolean;
}

const FLIES = fliesWith(0);
const ROWS = [...PILOTS.keys()];
const COLUMNS = [...FLIES.keys()];
const yes = (): boolean => true;
const no = (): boolean => false;
/** A pilot and a flight with the same id. */
export const isEqual = (i: number, j: number): boolean => PILOTS[i]?.id === FLIES[j]?.id;
const OSLO = PILOTS.map(isOslo);
const fromOslo = (i: number): boolean => OSLO[i] ?? false;
/** The first pilot without a flight on a Friday: the example. */
export const LEFT_OUT = PILOTS.findIndex((pilot) => !fliesOnFriday(pilot, FLIES));

const all: Light = { pilot: yes, flight: yes, name: yes, code: yes, none: yes };
const quiet: Light = { pilot: no, flight: no, name: no, code: no, none: no };
const isBoth = (i: number, j: number): boolean => isEqual(i, j) && fromOslo(i);

/** In the order of the steps: a change of the light goes only to a neighbour, because it shows all lights on its way. */
export const LIGHTS = {
  all,
  equal: { ...all, name: isEqual, code: isEqual },
  oslo: { ...quiet, pilot: fromOslo, name: fromOslo, code: fromOslo },
  both: { ...quiet, name: isBoth, code: isBoth },
  reads: { ...quiet, pilot: fromOslo, name: fromOslo },
  again: all,
  leftOut: { ...quiet, pilot: (i) => i === LEFT_OUT, none: (i) => i === LEFT_OUT },
  end: all,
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

/** A pair: its second half, with the flight, has its own light. */
export interface Pair extends Shown {
  readonly code: number;
}

export interface Story {
  /** The flights, each with its day of this moment. */
  readonly flies: readonly Flight[];
  readonly pilots: readonly Shown[];
  readonly flights: readonly Shown[];
  /** The pairs of pilot `i`, one for each flight. */
  readonly pairs: readonly (readonly Pair[])[];
  /** For each pilot, the place without a flight of a left join. */
  readonly none: readonly Shown[];
  /** How far this column is there. */
  readonly left: number;
  /** The filter that the numbers are for, and its two results. */
  readonly filter: Filter;
  readonly results: readonly (Result & { readonly order: Order; readonly strength: number })[];
  /** The picture has places for a click. */
  readonly free: boolean;
}

/** How many pilots get their pairs at the same time. */
const TOGETHER = 1.6;

export function storyOf(params: SameParams): Story {
  const free = params.open >= 1;
  const flies = fliesWith(free ? params.change : 0);
  const light = lightAt(LIGHT_LIST, params.light);
  const fails = {
    oslo: ROWS.map((i) => (fromOslo(i) ? 0 : 1)),
    friday: flies.map((flight) => (isFriday(flight) ? 0 : 1)),
  };
  const pilots = ROWS.map(
    (i): Shown => ({
      light: light((l) => l.pilot(i)),
      gone: smooth(params.osloFirst) * (fails.oslo[i] ?? 0),
      strength: 1,
    }),
  );
  const flights = COLUMNS.map(
    (j): Shown => ({
      light: light((l) => l.flight(j)),
      gone: smooth(params.fridayFirst) * (fails.friday[j] ?? 0),
      strength: 1,
    }),
  );
  const met = (i: number): number =>
    smooth(staggered(within(params.pairs, 0, 1), i, ROWS.length, TOGETHER));
  const there = (row: Shown | undefined): number => 1 - (row?.gone ?? 0);
  const [joined, osloLast, fridayLast] = [
    smooth(params.joined),
    smooth(params.osloLast),
    smooth(params.fridayLast),
  ];
  const pairs = ROWS.map((i) =>
    COLUMNS.map(
      (j): Pair => ({
        light: light((l) => l.name(i, j)),
        code: light((l) => l.code(i, j)),
        gone: Math.max(
          isEqual(i, j) ? 0 : joined,
          osloLast * (fails.oslo[i] ?? 0),
          fridayLast * (fails.friday[j] ?? 0),
        ),
        strength: met(i) * there(pilots[i]) * there(flights[j]),
      }),
    ),
  );
  const none = ROWS.map((i): Shown => {
    // The join sees only the flights that a filter did not take away before. Without a
    // filter, each pilot has a flight. So no filter comes after a row of this column.
    const seen = COLUMNS.filter((j) => (flights[j]?.gone ?? 0) < 0.5);
    const alone = seen.every((j) => !isEqual(i, j));
    return {
      light: light((l) => l.none(i)),
      gone: alone ? 1 - joined : 1,
      strength: smooth(params.left) * met(i) * there(pilots[i]),
    };
  });
  const filter: Filter = params.friday > 0.5 ? "Friday" : "Oslo";
  const result = (order: Order, shown: number) => ({
    ...resultOf(filter, order, flies),
    order,
    strength: smooth(shown),
  });
  return {
    flies,
    pilots,
    flights,
    pairs,
    none,
    left: smooth(params.left),
    filter,
    results: [result("last", params.late), result("first", params.early)],
    free,
  };
}
