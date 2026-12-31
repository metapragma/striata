/**
 * Twelve requests come to one disk. At first, the gaps between them are even, and nobody waits. Then the
 * gaps are uneven, and some requests wait, although the disk is free for half of the time: a free time
 * before a rush is gone when the rush comes. The busier the disk is, the more one rush runs into the next
 * one. At the end, the person changes the load and the gaps.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `queue.ts` has the
 * requests and the disk, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { FILM, OWN_LOADS, ownShot, START, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { ARRIVALS, GAPS, type Gaps, runOf, waitingOf, workFor } from "./math/queue";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type IdleParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The time of the disk, in milliseconds. */
  readonly now: number;
  /** Does a request wait? 1: no, 2: yes. 0: no answer yet. */
  readonly waits: number;
  /** How much longer is the waiting? The number of the answer, or 0. */
  readonly longer: number;
  /** The last step: how busy the disk is, in percent, and the gaps. */
  readonly load: number;
  readonly gaps: number;
};

export const LONGER = ["About 2 times", "About 3 times", "More than 5 times"] as const;

/** The numbers and the names for the captions. */
export interface IdleModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly waits: "no" | "yes" | null;
  readonly longer: (typeof LONGER)[number] | null;
  /** What the person has now. */
  readonly own: {
    readonly gaps: Gaps;
    readonly load: number;
    /** The waiting of all requests, and of the one that waits for the longest time. */
    readonly waiting: number;
    readonly longest: number;
    /** The waiting, compared with the same gaps at the lowest load. 1 if nobody waits there. */
    readonly times: number;
  };
}

const OWN = shotOf("own");

export function model(params: IdleParams): IdleModel {
  const { shot, now, waits, longer } = params;
  const gaps = GAPS[params.gaps] ?? START.gaps;
  const { min, step } = OWN_LOADS;
  // A link can give a load between two steps of the slider.
  const load = min + step * Math.round((params.load - min) / step);
  const picture = shot === OWN ? ownShot(gaps, load) : FILM.at(shot);
  const pieces = runOf(ARRIVALS[gaps], workFor(load));
  const waiting = waitingOf(pieces);
  const least = waitingOf(runOf(ARRIVALS[gaps], workFor(OWN_LOADS.min)));
  return {
    drawing: draw(WIDE, picture, now),
    tall: draw(TALL, picture, now),
    waits: waits === 1 ? "no" : waits === 2 ? "yes" : null,
    longer: LONGER[longer - 1] ?? null,
    own: {
      gaps,
      load,
      waiting,
      longest: Math.max(...pieces.map(({ comes, starts }) => starts - comes)),
      times: least === 0 ? 1 : waiting / least,
    },
  };
}
