/**
 * A changed page and the note about its old price go from the memory to the disk.
 * The power can fail between the two. If the page goes first, there is a disk that
 * nobody can repair. If the note goes first, there is none.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `story.ts` has the disks and what a repair makes of them, `film.ts` the shots,
 * `form.ts` the places of the two forms, and `draw.ts` the picture. The repair and
 * the parts of the picture are in `src/math/recovery/`.
 */
import type { Drawing } from "../../math/drawing";
import { clamp, mixAll } from "../../math/motion";
import type { Tone } from "../../math/recovery/parts";
import { draw, type Pressed } from "./math/draw";
import { disks, SHOTS, type Shot, shotAfter } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { BAD_DISK, NEW, OLD } from "./math/story";

export type { Tone } from "../../math/recovery/parts";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type LogFirstParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: what must go first. 1: the page, 2: the note, 3: no difference. 0: none. */
  readonly first: number;
  /** The answer of the person: the disk that nobody can repair, from 1 to 4. 0: none. */
  readonly disk: number;
  /** 1: the person has sent the note, has sent the page, or has cut the power. */
  readonly sendNote: number;
  readonly sendPage: number;
  readonly cut: number;
};

export interface LogFirstModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly old: number;
  readonly now: number;
  /** What the person said about the first question. */
  readonly first: "page" | "note" | "no difference" | null;
  /** The disk that the person selected, from 1 to 4. 0: none. */
  readonly disk: number;
  /** True if the person found the disk that nobody can repair. */
  readonly found: boolean;
  /** What the person has done at the end of the scene. */
  readonly pressed: Pressed;
}

const FIRST: readonly LogFirstModel["first"][] = [null, "page", "note", "no difference"];

function shotAt(at: number): Shot {
  const place = clamp(at, 0, SHOTS.length - 1);
  const [before, after] = [SHOTS[Math.floor(place)], SHOTS[Math.ceil(place)]];
  if (before === undefined || after === undefined) {
    throw new Error("The scene has no shots.");
  }
  return mixAll(before, after, place - Math.floor(place));
}

export function model(params: LogFirstParams): LogFirstModel {
  const pressed: Pressed = {
    note: params.sendNote >= 1,
    page: params.sendPage >= 1,
    cut: params.cut >= 1,
  };
  const shown = shotAt(params.shot);
  const film =
    params.disk > 0
      ? { ...shown, disks: mixAll(shown.disks, disks(params.disk - 1), shown.chosen) }
      : shown;
  const isFree = film.free === 1;
  const now = isFree ? shotAfter(film, pressed, pressed.cut) : film;
  const hands = isFree ? pressed : null;
  return {
    drawing: draw(WIDE, now, hands),
    tall: draw(TALL, now, hands),
    old: OLD,
    now: NEW,
    first: FIRST[params.first] ?? null,
    disk: params.disk,
    found: params.disk === BAD_DISK + 1,
    pressed,
  };
}
