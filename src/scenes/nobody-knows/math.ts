/**
 * Three machines have promised, and the desk that decides is lost. What they have
 * written agrees with three pasts of the desk, and no action is right in all of them.
 * So they must wait.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `commit.ts` has the lines of the machines and the rule for a safe action, `film.ts`
 * the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { linesAfter } from "./math/commit";
import { draw, type MomentArea } from "./math/draw";
import { type Action, actionFor, clicked, FILM, LAST_MOMENT, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type NobodyParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: what can the machines do? 1: abort, 2: commit, 3: wait. 0: none. */
  readonly act: number;
  /** The moment on the time line that the person clicks: so many events are before it. 0: none. */
  readonly moment: number;
};

/** The numbers and the names for the captions. */
export interface NobodyModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly act: Action | null;
  /** What the machines can do at the moment that the person clicked. */
  readonly own: Action | null;
}

const FREE = shotOf("click");

const areasFor = (moment: number): readonly MomentArea[] =>
  Array.from({ length: LAST_MOMENT }, (_, i) => i + 1).map((now) => ({
    now,
    key: `moment ${now}`,
    label: `The desk is lost after event ${now} of ${LAST_MOMENT}`,
    pressed: moment === now,
    tabStop: true,
    set: { moment: now },
  }));

export function model({ shot, act, moment }: NobodyParams): NobodyModel {
  const isFree = shot === FREE;
  const now = isFree ? clicked(moment) : FILM.at(shot);
  const areas = isFree ? areasFor(moment) : [];
  return {
    drawing: draw(WIDE, now, areas),
    tall: draw(TALL, now, areas),
    act: ([null, "abort", "commit", "wait"] as const)[act] ?? null,
    own: isFree && moment > 0 ? actionFor(linesAfter(moment)) : null,
  };
}
