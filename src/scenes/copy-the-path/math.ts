/**
 * A tree of blocks on a disk. A change writes one new block on each level, from the file up to the root,
 * and nothing else. Then one write to the start names the new root. The old root still leads to the old tree.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `disk.ts` has the blocks,
 * `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { CHANGES, diskAfter, FILES, newestOf } from "./math/disk";
import { type Choice, draw } from "./math/draw";
import { FILM, STORY, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PathParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is the first answer. 0: none. */
  readonly value: number;
  // The choices of the person in the last step.
  /** The files that change after the one of the story: 1 is the first file. 0: none. */
  readonly second: number;
  readonly third: number;
  /** The root whose tree is bright: 1 is the oldest one. 0: the newest one. */
  readonly look: number;
};

export interface PathModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly value: number;
  /** True: no file has changed after the story, and the newest tree is bright. */
  readonly isFirst: boolean;
  /** The new blocks of the last change, in the order of writing. */
  readonly written: readonly number[];
  /** An older root whose tree is bright, and the file that it has in its old form. Null: the newest tree is bright. */
  readonly older: { readonly root: number; readonly file: string } | null;
}

const STORY_DISK = diskAfter([STORY]);

export function model({ shot, value, second, third, look }: PathParams): PathModel {
  const film = FILM.at(shot);
  const isFree = film.shot.free === 1;
  const changes = [second, third].filter((i) => i > 0);
  const files = [STORY, ...changes.flatMap((i) => FILES[i - 1] ?? [])];
  const disk = isFree ? diskAfter(files) : STORY_DISK;
  const newest = newestOf(disk);
  const chosen = disk.roots[look - 1] ?? newest;
  const choice: Choice = { disk, chosen, changes };
  const moment = isFree ? tried(disk, chosen, changes.length === CHANGES) : film;
  const last = disk.roots.at(-2) ?? 0;
  const file = files[disk.roots.indexOf(chosen)];
  return {
    drawing: draw(WIDE, moment, choice),
    tall: draw(TALL, moment, choice),
    value,
    isFirst: changes.length === 0 && chosen === newest,
    written: disk.blocks.map(({ number }) => number).filter((number) => number > last),
    older: file === undefined ? null : { root: chosen, file },
  };
}
