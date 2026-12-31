/** The two programs, their tables, and the memory. */

export const PROGRAMS = ["clock", "mail"] as const;
export type Program = (typeof PROGRAMS)[number];
export const otherOf = (program: Program): Program => (program === "clock" ? "mail" : "clock");

/** How many places a page has, and a frame. */
export const PAGE = 100;
/** Each word stands at this place of its page. */
export const PLACE = 30;
export const FRAMES = 10;
/** The word in each page of a program. */
export const WORDS: Readonly<Record<Program, readonly string[]>> = {
  clock: ["alarm", "noon", "hand", "bell"],
  mail: ["Kim", "hello", "cake", "bye"],
};
export const PAGES = WORDS.clock.length;
/** The address that both programs read in the film. */
export const ASKED = PAGE + PLACE;

/** For each page, the frame that has it. The clock lies in one piece, so its rows go up by one. */
export type Table = readonly (number | null)[];
export const TABLES: Readonly<Record<Program, Table>> = {
  clock: [4, 5, 6, 7, null, null],
  mail: [2, 9, 3, 8, null, null],
};
/** The pages that the picture shows for each program. Only those with words have a frame. */
export const SHOWN = TABLES.clock.length;
/** The first place of the clock. */
export const SHIFT = (TABLES.clock[0] ?? 0) * PAGE;
/** The system keeps the first frame for itself. */
export const SYSTEM = 0;

/** The page of a program that lies in this frame. */
export function pageIn(frame: number): { readonly program: Program; readonly page: number } | null {
  for (const program of PROGRAMS) {
    const page = TABLES[program].indexOf(frame);
    if (page >= 0) {
      return { program, page };
    }
  }
  return null;
}
/** The word in a frame. */
export function wordIn(frame: number): string | null {
  const held = pageIn(frame);
  return held === null ? null : (WORDS[held.program][held.page] ?? null);
}

/** The frames that nobody has before the mail comes, in pieces of neighbours. */
export const HOLES: readonly (readonly number[])[] = Array.from(
  { length: FRAMES },
  (_, frame) => frame,
)
  .filter((frame) => frame !== SYSTEM && !TABLES.clock.includes(frame))
  .reduce<number[][]>((holes, frame) => {
    const last = holes.at(-1);
    if (last?.at(-1) === frame - 1) {
      last.push(frame);
    } else {
      holes.push([frame]);
    }
    return holes;
  }, []);
/** The largest one of them. */
export const LARGEST: readonly number[] = HOLES.reduce((one, other) =>
  other.length > one.length ? other : one,
);

/** What a program asks for: a page, and the place in it. */
export interface Way {
  readonly page: number;
  readonly place: number;
  /** null: the table has no row for this page. */
  readonly frame: number | null;
}
export function wayOf(table: Table, address: number): Way {
  const page = Math.floor(address / PAGE);
  return { page, place: address % PAGE, frame: table[page] ?? null };
}
/** The place in the memory, or null. */
export const placeOf = ({ frame, place }: Way): number | null =>
  frame === null ? null : frame * PAGE + place;

/** What the person has selected: a page of a program, and for this page another frame. 0: the frame of the table. */
export interface Own {
  /** False: the person has not selected this. It is the read of the film. */
  readonly picked: boolean;
  readonly program: Program;
  readonly page: number;
  readonly frame: number;
}
/** The table of a program after the change of the person. */
export function tableAfter(own: Own | null, program: Program): Table {
  const table = TABLES[program];
  return own === null || own.program !== program || own.frame === 0
    ? table
    : table.map((frame, page) => (page === own.page ? own.frame : frame));
}
