/** The turns of the person as numbers, for the controls. */
import type { Turns } from "./film";
import { PROGRAMS } from "./machine";

/** A type alias, not an interface: it must be assignable to a record of named numbers. */
export type Picked = {
  /** The CPU went from the pile of this program to the pile of that one. 1 is the first of `PROGRAMS`. 0: no turn yet. */
  readonly from: number;
  readonly to: number;
  /** The turns of each program that are over. */
  readonly music: number;
  readonly game: number;
  readonly mail: number;
};

export function turnsOf({ from, to, music, game, mail }: Picked): Turns | null {
  const [before, now] = [PROGRAMS[from - 1], PROGRAMS[to - 1]];
  return before === undefined || now === undefined
    ? null
    : { from: before, to: now, over: { Music: music, Game: game, Mail: mail } };
}

export const pickedOf = ({ from, to, over }: Turns): Picked => ({
  from: PROGRAMS.indexOf(from) + 1,
  to: PROGRAMS.indexOf(to) + 1,
  music: over.Music,
  game: over.Game,
  mail: over.Mail,
});
