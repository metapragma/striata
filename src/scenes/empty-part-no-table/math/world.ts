/**
 * The world of the scene: the pages that a program uses, each with its frame, and the table that says
 * so. A page has two digits. The first one is the number of its part of the table, and the second one
 * is the place of its entry in this part.
 */

export const DIGITS = 10;
/** A program can have so many pages, from 00 to 99. */
export const PAGES = DIGITS * DIGITS;
/** The addresses of one page, from 00 to 99. */
const IN_PAGE = 100;

export const partOf = (page: number): number => Math.floor(page / DIGITS);
export const digitOf = (page: number): number => page % DIGITS;
export const nameOf = (page: number): string => `${partOf(page)}${digitOf(page)}`;

export interface World {
  /** The frame of each page that the program uses. */
  readonly frames: ReadonlyMap<number, number>;
  /** The frame of each part of the table that is kept. */
  readonly parts: ReadonlyMap<number, number>;
}

/** The frames in which a part of the table lies, if the system keeps it. */
const PART_FRAMES = [52, 11, 67, 83, 22, 49, 95, 38, 70, 74] as const;

export function worldOf(frames: ReadonlyMap<number, number>): World {
  const used = PART_FRAMES.map((frame, part) => [part, frame] as const).filter(([part]) =>
    [...frames.keys()].some((page) => partOf(page) === part),
  );
  return { frames, parts: new Map(used) };
}

/** The clock uses six pages: four at the start of its addresses, and two at the end. */
const CLOCK_FRAMES = [
  [0, 41],
  [1, 17],
  [2, 63],
  [3, 28],
  [98, 90],
  [99, 35],
] as const;
export const CLOCK = worldOf(new Map(CLOCK_FRAMES));

/** Ten pages, one in each part. */
export const APART = worldOf(
  new Map([
    [5, 56],
    [14, 12],
    [23, 30],
    [37, 25],
    [42, 68],
    [58, 81],
    [61, 19],
    [76, 44],
    [80, 97],
    [95, 33],
  ]),
);

/** The clock gets one more page, in this frame. If it uses the page already, nothing changes. */
const NEXT_FRAME = 56;
export const withPage = ({ frames }: World, page: number): World =>
  worldOf(frames.has(page) ? frames : new Map([...frames, [page, NEXT_FRAME]]));

/** The entries that the system keeps: for the directory, and for each part that is not empty. */
export const entriesOf = ({ parts }: World): number => DIGITS + parts.size * DIGITS;

/** What the processor finds for an address. */
export interface Found {
  readonly address: number;
  readonly page: number;
  readonly part: number;
  readonly digit: number;
  /** The frame with the part of the table. null: the directory says none, and the way ends there. */
  readonly partFrame: number | null;
  /** The frame of the page. null: the program does not use this page. */
  readonly frame: number | null;
  /** The place in the memory. null: there is none, and the processor calls the system. */
  readonly place: number | null;
  /** How many entries the processor reads on this way. */
  readonly looks: number;
}

export function find({ frames, parts }: World, address: number): Found {
  const page = Math.floor(address / IN_PAGE);
  const [part, digit] = [partOf(page), digitOf(page)];
  const partFrame = parts.get(part) ?? null;
  const frame = partFrame === null ? null : (frames.get(page) ?? null);
  return {
    address,
    page,
    part,
    digit,
    partFrame,
    frame,
    place: frame === null ? null : frame * IN_PAGE + (address % IN_PAGE),
    looks: partFrame === null ? 1 : 2,
  };
}
