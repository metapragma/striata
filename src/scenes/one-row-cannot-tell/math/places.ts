/**
 * The places of the two forms of the picture: a wide one, and a tall one for a
 * phone. All numbers are in hundredths of the picture height.
 *
 * The pilots stand below each other, one line for each. The flights are a table
 * beside them. Then each flight goes to the line of its pilot.
 */
import { CAPTION, type LabelStyle, type Place } from "../../../math/drawing";
import { mix, smooth, smoother, within } from "../../../math/motion";
import type { Radii } from "../../../math/outline";
import type { Column } from "../../../math/table";
import type { Tile } from "../../../math/tile";
import { FLIES, PILOTS, pilotOf } from "./tables";

/** A kind of tile: its size, its corners and its words. */
type Kind<Name extends string> = Omit<Tile<Name>, "at">;

/** A text: its place, and its size. */
export interface Text {
  readonly at: Place;
  readonly size: number;
}

export interface Form {
  readonly pilot: Kind<"id" | "name">;
  readonly flight: Kind<"id" | "code" | "day">;
  /** The words at the place of a pilot without a flight. */
  readonly none: Column<"none">;
  /** The upper left corner of the first pilot, and the space between two rows. */
  readonly corner: Place;
  readonly gap: number;
  /** The left end of the flights while they are a table, and their space to a pilot after that. */
  readonly far: number;
  readonly aside: number;
  /** The names of the tables: how far they are above the first row, and their size. */
  readonly head: { readonly up: number; readonly size: number };
  /** The two answers, each with its question above its names. */
  readonly answers: readonly [wrong: Place, right: Place];
  readonly question: number;
  readonly names: { readonly down: number; readonly size: number };
}

const column = <Name extends string>(
  name: Name,
  x: number,
  down: number,
  style: LabelStyle,
  size: number,
): Column<Name> => ({ name, x, anchor: "start", style, size, down, headUp: 0 });

const radii: Radii = [4, 0.6, 0.6, 4];
const last: Radii = [0.6, 4, 4, 0.6];

export const WIDE: Form = {
  pilot: {
    size: [44, 9],
    radii,
    columns: [column("id", 3.4, 1.9, "count", 6), column("name", 17, 1.8, "value", 5)],
  },
  flight: {
    size: [50, 9],
    radii: last,
    columns: [
      column("id", 3.4, 1.9, "count", 6),
      column("code", 17, 1.8, "value", 5),
      column("day", 35, 1.6, "data", 3.2),
    ],
  },
  none: column("none", 3.4, 1.8, "value", 5),
  corner: [CAPTION[0], -24],
  gap: 0.6,
  far: -2,
  aside: 3,
  head: { up: 2.4, size: 5.4 },
  answers: [
    [CAPTION[0], 37.6],
    [4, 37.6],
  ],
  question: 3.6,
  names: { down: 8.4, size: 8 },
};

export const TALL: Form = {
  pilot: {
    size: [23, 8],
    radii: [2.4, 0.4, 0.4, 2.4],
    columns: [column("id", 1.6, 1.4, "count", 4.2), column("name", 9.6, 1.3, "value", 3.7)],
  },
  flight: {
    size: [26, 8],
    radii: [0.4, 2.4, 2.4, 0.4],
    columns: [
      column("id", 1.6, 1.4, "count", 4.2),
      column("code", 9.2, 1.3, "value", 3.5),
      column("day", 18.6, 1.2, "data", 2.6),
    ],
  },
  none: column("none", 1.6, 1.3, "value", 3.5),
  corner: [-38.6, -42],
  gap: 0.5,
  far: 12.6,
  aside: 1.4,
  head: { up: 1.6, size: 4.2 },
  answers: [
    [-38.6, 19],
    [-38.6, 36],
  ],
  question: 3.2,
  names: { down: 7.4, size: 6.8 },
};

export interface Layout {
  readonly pilots: readonly Tile<"id" | "name">[];
  readonly flights: readonly Tile<"id" | "code" | "day">[];
  /** A place for each pilot without a flight, and how far these places are there. */
  readonly none: readonly { readonly pilot: number; readonly tile: Tile<"none"> }[];
  readonly shown: number;
  /** The left end and the upper edge of the two tables. */
  readonly tables: readonly [pilots: Place, flights: Place];
}

/** How many flights of the same pilot stand before this one in its line. */
const beforeOf = (j: number): number =>
  FLIES.slice(0, j).filter(({ id }) => id === FLIES[j]?.id).length;

export function layoutOf(form: Form, together: number): Layout {
  const { pilot, flight, none, corner, gap, far, aside } = form;
  const [left, top] = corner;
  const pitch = pilot.size[1] + gap;
  const right = left + pilot.size[0] + aside;
  // First a flight goes to the side, beside the other flight of its pilot, and then up to its line.
  const out = smoother(within(together, 0, 0.44));
  const up = smoother(within(together, 0.35, 0.85));
  return {
    pilots: PILOTS.map((_, i) => ({ ...pilot, at: [left, top + i * pitch] })),
    flights: FLIES.map((row, j) => ({
      ...flight,
      at: [
        mix(far, right + beforeOf(j) * (flight.size[0] + gap), out),
        top + mix(j, pilotOf(row), up) * pitch,
      ],
    })),
    none: [...PILOTS.keys()]
      .filter((i) => FLIES.every((row) => pilotOf(row) !== i))
      .map((i) => ({
        pilot: i,
        tile: { ...flight, at: [right, top + i * pitch], columns: [none] },
      })),
    // The place comes when all flights are at their lines, so nothing goes over it.
    shown: smooth(within(together, 0.85, 1)),
    tables: [corner, [mix(far, right, out), top]],
  };
}
