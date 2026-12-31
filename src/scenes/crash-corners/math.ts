/**
 * Three writes add a block to a file, and a crash can come after any number of them. So a
 * crash can leave eight disks. An order of the writes is a way through these disks, and
 * each way has a wrong one.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `story.ts`
 * has the writes, the disks and what is wrong on them, `film.ts` the shots, `form.ts` the
 * places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type Tone } from "./math/draw";
import { shotAt, shotAtStop } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { DISKS, type Disk, type Write } from "./math/story";

export type { Tone } from "./math/draw";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type CrashParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: what does Ada read? 1: one line, 2: two of her lines, 3: a wrong line. 0: none. */
  readonly reads: number;
  /** The answer of the person: which way is good? 1: file first, 2: block first, 3: map first, 4: none. 0: no answer. */
  readonly way: number;
  /** The disk that the person has clicked at the end, from 1 to 8. 0: none. */
  readonly stop: number;
};

export interface CrashModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly reads: "one line" | "both lines" | "wrong line" | null;
  readonly way: Write | "none" | null;
  readonly stop: Disk | null;
}

const READS: readonly CrashModel["reads"][] = [null, "one line", "both lines", "wrong line"];
const WAYS: readonly CrashModel["way"][] = [null, "file", "block", "map", "none"];

export function model(params: CrashParams): CrashModel {
  const film = shotAt(params.shot);
  const stop = film.free === 1 ? (DISKS[params.stop - 1] ?? null) : null;
  const shot = stop === null ? film : shotAtStop(film, stop);
  return {
    drawing: draw(WIDE, shot, stop),
    tall: draw(TALL, shot, stop),
    reads: READS[params.reads] ?? null,
    way: WAYS[params.way] ?? null,
    stop,
  };
}
