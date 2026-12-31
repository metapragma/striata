/**
 * From a path to the words of a file. The disk knows only numbers: a file says which block it has,
 * and the list of a folder says which file a name is. So each name of the path costs two reads.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `disk.ts` has the
 * rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw } from "./math/draw";
import { type Choice, FILM, FIRST, MEMORIES, PATHS, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PathParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the two questions: 1 is the first of `ANSWERS`. 0: none. */
  readonly next: number;
  readonly count: number;
  /** The last step: 1 is the first of `PATHS`. 0: the person has not chosen. */
  readonly path: number;
  /** The last step: 1 is the first of `MEMORIES`. 0: the person has not chosen. */
  readonly memory: number;
};

export interface PathModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The answers of the person. Null: none. */
  readonly said: {
    readonly next: (typeof ANSWERS.next)[number] | null;
    readonly count: (typeof ANSWERS.count)[number] | null;
  };
  /** The last step, after the first click: the number of the reads, and whether the memory was empty. */
  readonly tried: { readonly reads: number; readonly fromEmpty: boolean } | null;
}

export function model({ shot, next, count, path, memory }: PathParams): PathModel {
  const [ownPath, ownMemory] = [PATHS[path - 1], MEMORIES[memory - 1]];
  const picked: Partial<Choice> = {
    ...(ownPath === undefined ? {} : { path: ownPath }),
    ...(ownMemory === undefined ? {} : { memory: ownMemory }),
  };
  const choice = ownPath === undefined && ownMemory === undefined ? null : { ...FIRST, ...picked };
  const last = choice === null ? null : tried(choice);
  const now = last === null ? FILM.at(shot) : { before: last, after: last, k: 0 };
  return {
    drawing: draw(WIDE, now, picked),
    tall: draw(TALL, now, picked),
    said: { next: ANSWERS.next[next - 1] ?? null, count: ANSWERS.count[count - 1] ?? null },
    tried:
      choice === null
        ? null
        : { reads: last?.count ?? 0, fromEmpty: choice.memory.has.length === 0 },
  };
}
