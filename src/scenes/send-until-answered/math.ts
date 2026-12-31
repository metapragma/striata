/**
 * Ada pays Bo, and a message goes from her bank to his. No answer comes. This has more than one
 * reason, and Ada's bank sees the same each time. So the picture has one row for each reason, and
 * one decision counts in all rows. At the end, the person chooses how Bo's bank works and how often
 * the message comes again.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `bank.ts` has the
 * banks, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { MOST_COPIES, PAYS, TOGETHER, WAYS, type Way } from "./math/bank";
import { draw, type Own } from "./math/draw";
import { FILM, ownShot, START, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SendParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** Should Ada's bank send again? 1: yes, 2: no. 0: no answer yet. */
  readonly send: number;
  /** The last step: the way in which Bo's bank adds 10 and notes the number. */
  readonly way: number;
  /** The last step: so many copies came. */
  readonly copies: number;
};

/** The numbers and the names for the captions. */
export interface SendModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly pays: number;
  readonly together: number;
  readonly send: "yes" | "no" | null;
  /** What the person has now. */
  readonly own: {
    readonly way: Way;
    readonly copies: number;
  };
}

const FREE = shotOf("free");

export function model({ shot, send, way: wayNumber, copies: count }: SendParams): SendModel {
  const isFree = shot === FREE;
  const way = WAYS[wayNumber] ?? START.way;
  const copies = Math.min(Math.max(Math.round(count), 0), MOST_COPIES);
  const now = isFree ? ownShot(way, copies) : FILM.at(shot);
  const isLast = copies === MOST_COPIES;
  const own: Own = {
    copies,
    again: {
      key: "send again",
      label: isLast ? "Start with no copy" : "Send the message again",
      tabStop: true,
      set: { copies: isLast ? 0 : copies + 1 },
    },
  };
  return {
    drawing: draw(WIDE, now, isFree ? own : undefined),
    tall: draw(TALL, now, isFree ? own : undefined),
    pays: PAYS,
    together: TOGETHER,
    send: send === 1 ? "yes" : send === 2 ? "no" : null,
    own: { way, copies },
  };
}
