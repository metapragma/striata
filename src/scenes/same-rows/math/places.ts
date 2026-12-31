/**
 * The places of the two forms of the picture: a wide one, and a tall one for a
 * phone. All numbers are in hundredths of the picture height.
 *
 * The pilots stand at the left side, and the flights at the upper side. A pair is
 * where a pilot and a flight meet. The last column is for a pilot without a flight.
 * Nothing moves: equal results are the same places.
 */
import { CAPTION, type LabelStyle, type Place } from "../../../math/drawing";
import type { Radii } from "../../../math/outline";
import type { Column } from "../../../math/table";
import type { Tile } from "../../../math/tile";
import { fliesWith, PILOTS } from "./tables";

/** A kind of tile: its size, its corners and its words. */
type Kind<Name extends string> = Omit<Tile<Name>, "at">;

/** A text: its place, and its size. */
interface Text {
  readonly at: Place;
  readonly size: number;
}

export interface Form {
  readonly pilot: Kind<"name" | "base" | "id">;
  readonly flight: Kind<"id" | "code" | "day">;
  /** The head of the column for a pilot without a flight. */
  readonly none: Kind<"no" | "flight">;
  /** A pair has two halves: the word from the left side, and the word from the upper side. */
  readonly pair: readonly [name: Kind<"name">, code: Kind<"code">];
  /** The second half for a pilot without a flight. Its word is long for its place. */
  readonly nothing: Kind<"code">;
  /** From the first half to the second one. */
  readonly half: Place;
  /** The upper left corner of the grid, and the space between two tiles. */
  readonly corner: Place;
  readonly gap: number;
  /** The left end of the two results. */
  readonly results: readonly [late: number, early: number];
  /** The parts of a result, from its left end: the order, the number of the rows, and the pairs. */
  readonly order: Text;
  readonly rows: Text;
  readonly made: Text;
}

const column = <Name extends string>(
  name: Name,
  x: number,
  down: number,
  style: LabelStyle,
  size: number,
  anchor: "start" | "end" = "start",
): Column<Name> => ({ name, x, anchor, style, size, down, headUp: 0 });

const round = (r: number): Radii => [r, r, r, r];

export const WIDE: Form = {
  pilot: {
    size: [36, 9.2],
    radii: [4, 0, 0, 4],
    columns: [
      column("name", 2.6, 1.8, "value", 3.95),
      column("base", 14, 1.8, "data", 3.1),
      column("id", 34.4, 1.8, "count", 5.6, "end"),
    ],
  },
  flight: {
    size: [15.4, 11],
    radii: [4, 4, 0, 0],
    columns: [
      column("id", 1.7, 0.4, "count", 5.6),
      column("code", 1.7, 4.4, "value", 3.6),
      column("day", 14.6, 0.1, "data", 2.7, "end"),
    ],
  },
  none: {
    size: [15.4, 11],
    radii: [4, 4, 0, 0],
    columns: [column("no", 2.6, 0, "value", 3.6), column("flight", 2.6, 4.1, "value", 3.6)],
  },
  pair: [
    { size: [8.6, 9.2], radii: round(0.6), columns: [column("name", 1.1, 1.1, "data", 2.75)] },
    { size: [6.8, 9.2], radii: round(0.6), columns: [column("code", 0.8, 1.1, "data", 2.75)] },
  ],
  nothing: {
    size: [6.8, 9.2],
    radii: round(0.6),
    columns: [column("code", 0.5, 1.1, "data", 2.5)],
  },
  half: [8.6, 0],
  corner: [CAPTION[0], -26],
  gap: 0.6,
  results: [CAPTION[0], -8],
  order: { at: [14.5, 37.4], size: 6 },
  rows: { at: [0, 46], size: 21 },
  made: { at: [14.5, 45.6], size: 4.4 },
};

export const TALL: Form = {
  pilot: {
    size: [17.4, 10.2],
    radii: [2.6, 0, 0, 2.6],
    columns: [
      column("name", 1.2, -0.3, "value", 3.3),
      column("base", 1.2, 3.2, "data", 2.4),
      column("id", 16.6, 1.3, "count", 4, "end"),
    ],
  },
  flight: {
    size: [8, 11],
    radii: [2.4, 2.4, 0, 0],
    columns: [
      column("id", 1, -0.8, "count", 4.2),
      column("code", 1, 2, "data", 2.4),
      column("day", 1, 4.5, "data", 2.4),
    ],
  },
  none: {
    size: [8, 11],
    radii: [2.4, 2.4, 0, 0],
    columns: [column("no", 1, 0.6, "value", 2.8), column("flight", 1, 3.8, "value", 2.8)],
  },
  pair: [
    { size: [8, 5.1], radii: round(0.4), columns: [column("name", 0.7, 0.85, "data", 2.35)] },
    { size: [8, 5.1], radii: round(0.4), columns: [column("code", 0.7, 0.85, "data", 2.35)] },
  ],
  nothing: {
    size: [8, 5.1],
    radii: round(0.4),
    columns: [column("code", 0.7, 0.85, "data", 2.35)],
  },
  half: [0, 5.1],
  corner: [-38.9, -47],
  gap: 0.55,
  results: [-37.6, 1.4],
  order: { at: [0, 17], size: 5.4 },
  rows: { at: [0, 36.5], size: 24 },
  made: { at: [0, 43.5], size: 3.4 },
};

/** The places of all tiles. The last column of the pairs is for a pilot without a flight. */
export interface Layout {
  readonly pilots: readonly Tile<"name" | "base" | "id">[];
  readonly flights: readonly Tile<"id" | "code" | "day">[];
  readonly none: Tile<"no" | "flight">;
  readonly pairs: readonly (readonly (readonly [Tile<"name">, Tile<"code">])[])[];
}

const FLIGHTS = fliesWith(0).length;

export function layoutOf(form: Form): Layout {
  const { pilot, flight, none, pair, nothing, half, corner, gap } = form;
  const [left, top] = [corner[0] + pilot.size[0] + gap, corner[1] + flight.size[1] + gap];
  const across = (j: number): number => left + j * (flight.size[0] + gap);
  const down = (i: number): number => top + i * (pilot.size[1] + gap);
  const [name, code] = pair;
  return {
    pilots: PILOTS.map((_, i) => ({ ...pilot, at: [corner[0], down(i)] })),
    flights: Array.from({ length: FLIGHTS }, (_, j) => ({ ...flight, at: [across(j), corner[1]] })),
    none: { ...none, at: [across(FLIGHTS), corner[1]] },
    pairs: PILOTS.map((_, i) =>
      Array.from({ length: FLIGHTS + 1 }, (_, j) => [
        { ...name, at: [across(j), down(i)] },
        { ...(j < FLIGHTS ? code : nothing), at: [across(j) + half[0], down(i) + half[1]] },
      ]),
    ),
  };
}
