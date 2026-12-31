/**
 * The names in a folder lead to files, and an open program does too. To remove a name
 * is to cut one line. A file goes when its last line goes.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `story.ts` has the names, the files and what holds a file, `film.ts` the shots,
 * `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Tone } from "./math/draw";
import { type Cut, heldAfter, shotAfter, shotAt } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { linesTo, PLAN } from "./math/story";

export type { Tone } from "./math/draw";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type NameParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: does file 7 go, too? 1: yes, 2: no. 0: none. */
  readonly goes: number;
  /** The answer of the person: what still holds file 7? 1: nothing, 2: the shortcut, 3: the program. 0: none. */
  readonly holds: number;
  /** 1: the person has removed the shortcut, the name of Ada or the name of Ben, or has ended the program. */
  readonly noQuick: number;
  readonly noPlan: number;
  readonly noTrip: number;
  readonly ended: number;
};

export interface NameModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** What the person said about file 7, after Ada has removed her name. */
  readonly goes: "yes" | "no" | null;
  /** What the person said that holds file 7, after no name is left. */
  readonly holds: "nothing" | "shortcut" | "program" | null;
  /** What the person has cut at the end of the scene. */
  readonly cut: Cut;
  /** The number of lines to file 7 at the end of the scene. */
  readonly lines: number;
}

const GOES: readonly NameModel["goes"][] = [null, "yes", "no"];
const HOLDS: readonly NameModel["holds"][] = [null, "nothing", "shortcut", "program"];

export function model(params: NameParams): NameModel {
  const cut: Cut = {
    quick: params.noQuick >= 1,
    plan: params.noPlan >= 1,
    trip: params.noTrip >= 1,
    program: params.ended >= 1,
  };
  const film = shotAt(params.shot);
  const shot = film.free === 1 ? shotAfter(cut) : film;
  return {
    drawing: draw(WIDE, shot),
    tall: draw(TALL, shot),
    goes: GOES[params.goes] ?? null,
    holds: HOLDS[params.holds] ?? null,
    cut,
    lines: linesTo(PLAN, heldAfter(cut)),
  };
}
