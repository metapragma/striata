/**
 * One address, two places. An address says a page and a place in it, and not where this page lies.
 * The table of the program says that. So two programs can use the same address for two places, and
 * a program cannot come to a frame that is not in its table.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `programs.ts` has the
 * programs with their tables, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture. The parts of a picture with pages are in `src/math/pages/`.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Moment, WRONG } from "./math/draw";
import { FILM } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  ASKED,
  HOLES,
  LARGEST,
  type Own,
  otherOf,
  PAGE,
  PAGES,
  PLACE,
  PROGRAMS,
  type Program,
  placeOf,
  SHIFT,
  TABLES,
  tableAfter,
  WORDS,
  wayOf,
  wordIn,
} from "./math/programs";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type AddressParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1. 0: none. */
  readonly guess: number;
  /** 1: the person has selected something. 0: the picture shows the read of the film. */
  readonly picked: number;
  /** What the person has selected: the place of the program in `PROGRAMS`, and one of its pages. */
  readonly program: number;
  readonly page: number;
  /** The frame that the person has written into the row of this page. 0: the row is as it was. */
  readonly frame: number;
};

/** What the person sees after a click. */
export interface Result {
  readonly program: Program;
  readonly page: number;
  readonly frame: number | null;
  /** The word in this frame. null: the frame is free, or there is no frame. */
  readonly word: string | null;
  /** True: a row of the other program has this frame too. */
  readonly shared: boolean;
  /** This page and the other page of the program with the same frame, in order. null: there is none. */
  readonly twins: readonly [number, number] | null;
}

export interface AddressModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The address that both programs read, its page, and the place in this page. */
  readonly address: number;
  readonly page: number;
  readonly inPage: number;
  /** For each program: its word at this address, the frame, and the place in the memory. */
  readonly found: Readonly<
    Record<Program, { readonly word: string; readonly frame: number; readonly place: number }>
  >;
  readonly shift: number;
  /** How many places the mail needs, how many are free, and how many are free in one piece. */
  readonly needs: number;
  readonly free: number;
  readonly largest: number;
  readonly pageSize: number;
  /** The address that the mail reads without a row for it, and its page. */
  readonly wrong: number;
  readonly wrongPage: number;
  readonly guess: string | null;
  readonly result: Result;
  /** True: the person has selected nothing. */
  readonly untouched: boolean;
}

/** What the mail can get from the address without a row. The last answer is right. */
export const ANSWERS: readonly string[] = ["noon", "hello", "nothing: it is stopped"];

/** What is selected before the first click: the mail reads the address of the film. */
export const OWN = {
  program: PROGRAMS.indexOf("mail"),
  page: Math.floor(ASKED / PAGE),
  frame: 0,
} as const;

const foundBy = (program: Program) => {
  const way = wayOf(TABLES[program], ASKED);
  return {
    word: WORDS[program][way.page] ?? "",
    frame: way.frame ?? 0,
    place: placeOf(way) ?? 0,
  };
};
const sizes = HOLES.map((hole) => hole.length * PAGE);
const FIXED = {
  address: ASKED,
  page: OWN.page,
  inPage: PLACE,
  found: { clock: foundBy("clock"), mail: foundBy("mail") },
  shift: SHIFT,
  needs: PAGES * PAGE,
  free: sizes.reduce((all, size) => all + size, 0),
  largest: LARGEST.length * PAGE,
  pageSize: PAGE,
  wrong: WRONG,
  wrongPage: wayOf(TABLES.mail, WRONG).page,
};

export const shotOf = FILM.numberOf;

function resultOf(own: Own): Result {
  const table = tableAfter(own, own.program);
  const frame = table[own.page] ?? null;
  const twin = table.findIndex((one, page) => one === frame && page !== own.page);
  return {
    program: own.program,
    page: own.page,
    frame,
    word: frame === null ? null : wordIn(frame),
    shared: frame !== null && tableAfter(own, otherOf(own.program)).includes(frame),
    twins: frame === null || twin < 0 ? null : [Math.min(twin, own.page), Math.max(twin, own.page)],
  };
}

export function model(params: AddressParams): AddressModel {
  const { shot, guess, picked, program, page, frame } = params;
  const own: Own = { picked: picked > 0, program: PROGRAMS[program] ?? "mail", page, frame };
  const moment: Moment = { shot: FILM.at(shot), own };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    ...FIXED,
    guess: guess > 0 ? (ANSWERS[guess - 1] ?? null) : null,
    result: resultOf(own),
    untouched: !own.picked,
  };
}
