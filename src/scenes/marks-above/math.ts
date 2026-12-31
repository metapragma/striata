/**
 * Locks on boxes in boxes. Before a person locks a row, they leave a mark on the shop and on the table
 * around it. So a person who wants the whole table sees at the table that somebody works inside.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `locks.ts` has the
 * boxes and the rules, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, draw, type Hands, WORKS } from "./math/draw";
import { FILM, tried } from "./math/film";
import { PEOPLE, TALL, WIDE } from "./math/form";
import { BOXES, type Box, isRow, stopOf, type Table, wayTo } from "./math/locks";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type MarksParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer to the question: 1 is "Yes", 2 is "No". 0: none. */
  readonly says: number;
  /** The last step. What each person does: 1 reads, 2 changes. 0: as at the start of the step. */
  readonly ada: number;
  readonly ben: number;
  /** The box that Ben wants: its place in `BOXES`, from 1 on. 0: none. */
  readonly box: number;
};

/** What happens in the last step. */
export interface Own {
  readonly box: Box;
  /** The box where Ben waits. Null: he does not wait. */
  readonly stop: Box | null;
  readonly works: Hands["works"];
  /** The table with the hat is on his way, or in what he wants. */
  readonly sameTable: boolean;
}

export interface MarksModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly said: (typeof ANSWERS)[number] | null;
  /** Null: Ben wants nothing yet. */
  readonly own: Own | null;
}

const HAT: Box = "hat";
const HOME: Table = "prices";
const START: Hands["works"] = { Ada: "changes", Ben: "reads" };

export function model({ shot, says, ada, ben, box }: MarksParams): MarksModel {
  const works = { Ada: WORKS[ada - 1] ?? START.Ada, Ben: WORKS[ben - 1] ?? START.Ben };
  const wanted = BOXES[box - 1] ?? null;
  const picked = PEOPLE.filter((person) => (person === "Ada" ? ada : ben) > 0);
  const hands: Hands = { works, picked, box: wanted };
  const isOwn = shot === FILM.names.length - 1;
  const wish = wanted === null ? null : { box: wanted, work: works.Ben };
  const picture = isOwn ? tried(works.Ada, wish) : FILM.at(shot);
  return {
    // A picture is made only when the page needs it.
    get drawing() {
      return draw(WIDE, picture, hands);
    },
    get tall() {
      return draw(TALL, picture, hands);
    },
    said: ANSWERS[says - 1] ?? null,
    own:
      wish === null
        ? null
        : {
            box: wish.box,
            stop: stopOf(wish, { box: HAT, work: works.Ada }),
            works,
            sameTable: wish.box === "shop" || wayTo(wish.box).includes(HOME),
          },
  };
}

export { ANSWERS, BOXES, isRow, WORKS };
