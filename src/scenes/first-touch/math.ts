/**
 * A page and its frame are two things. A program can have a page that no frame has yet. The first
 * touch stops the program, the system finds a frame and fills it, and then the same instruction
 * runs again. The copy of a page at the first write is the same thing one more time.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `world.ts` has the
 * memory and the tables, and what a touch does to them. `film.ts` has the shots, `form.ts` the
 * places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import {
  COPY,
  FILM,
  FROM_FILE,
  LAST,
  type Moment,
  note,
  type Reading,
  TOUCHES,
  WHEN_FULL,
  WRITE,
} from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";
import {
  addressOf,
  freeIn,
  isInFrame,
  type Kind,
  PAGES,
  PROGRAMS,
  type Program,
  SHOWN,
  START,
  touch,
} from "./math/world";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type TouchParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1. 0: none. */
  readonly guess: number;
  /** The page that the person has clicked, from 1: first the pages of the clock, then those of its copy. 0: none. */
  readonly pick: number;
};

/** What happens when the program of the picked page writes there. */
export interface Result {
  readonly program: Program;
  readonly page: number;
  readonly kind: Kind;
  readonly frame: number | null;
  /** The frame of this page before the write. null: it had none. */
  readonly was: number | null;
}

export interface TouchModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** How many pages the clock has, and how many frames are free at the start. */
  readonly pages: number;
  readonly free: number;
  /** How many frames are free after the other programs end. */
  readonly freeLater: number;
  /** The touches of the film: the address and its page, and what a caption says about them. */
  readonly write: Told & { readonly again: string; readonly frame: number | null };
  readonly file: Told;
  readonly full: Told;
  readonly copy: Told & { readonly word: string; readonly old: string };
  readonly guess: string | null;
  readonly result: Result | null;
}
interface Told {
  readonly address: string;
  readonly page: number;
}

/** Can the clock start with four pages and two free frames? The last answer is right. */
export const ANSWERS: readonly string[] = ["no", "with 2 frames", "with no frame"];

/** What the person writes with a click. */
export const WORD = "hi";
/** The number of the last page that a person can pick. */
export const PICKS = PROGRAMS.length * SHOWN;

export const shotOf = FILM.numberOf;

const told = (page: number): Told => ({ address: addressOf(page), page });
const FIXED = {
  pages: PAGES,
  free: freeIn(START).length,
  freeLater: freeIn(TOUCHES.back.left).length,
  write: { ...told(WRITE.page), again: WRITE.again, frame: TOUCHES.first.frame },
  file: told(FROM_FILE),
  full: told(WHEN_FULL),
  copy: { ...told(COPY.page), word: COPY.word, old: WRITE.again },
} as const;

function picked(pick: number): { readonly program: Program; readonly page: number } | null {
  const program = PROGRAMS[Math.floor((pick - 1) / SHOWN)];
  return pick < 1 || program === undefined ? null : { program, page: (pick - 1) % SHOWN };
}

/** The picture after the click of the person: the same moment, but with this write. */
function withPick(moment: Moment, pick: number): { moment: Moment; result: Result | null } {
  const choice = picked(pick);
  if (choice === null || moment.after.look.own === 0) {
    return { moment, result: null };
  }
  const { program, page } = choice;
  const { kind, frame, done } = touch(LAST, program, page, WORD);
  const row = LAST.tables[program][page];
  const reading: Reading = {
    id: "own",
    program,
    page,
    word: WORD,
    way: 1,
    stopped: kind === "ends" ? 1 : 0,
    ended: kind === "ends",
  };
  const look = { ...moment.after.look, notes: note(kind === "alone" ? "alone" : "try") };
  const shot = { look, world: done, reading };
  return {
    moment: { ...moment, look, before: shot, after: shot },
    result: { program, page, kind, frame, was: isInFrame(row) ? row.frame : null },
  };
}

export function model({ shot, guess, pick }: TouchParams): TouchModel {
  const { moment, result } = withPick(FILM.at(shot), pick);
  return {
    drawing: draw(WIDE, moment, pick),
    tall: draw(TALL, moment, pick),
    ...FIXED,
    guess: guess > 0 ? (ANSWERS[guess - 1] ?? null) : null,
    result,
  };
}
