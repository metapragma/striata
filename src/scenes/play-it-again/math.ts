/**
 * After a crash, the repair writes all changes of the log again, in their order, also the changes
 * of a person who gave up. Then it takes back only the changes of the people without a last line.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `log.ts` has the
 * log and the two ways to repair, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture. The parts of the picture are in `src/math/recovery/`.
 */
import type { Drawing } from "../../math/drawing";
import { lit } from "../../math/film";
import type { Tone } from "../../math/recovery/parts";
import { draw, type Hands } from "./math/draw";
import { ended, FILM, linesBefore, NOTE_IDS, type Shot } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { FIRST, OF_PEOPLE, openIn, pricesIn, resultOf, STORY, type Way } from "./math/log";

export type { Tone } from "../../math/recovery/parts";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type PlayParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place of a price in `ANSWERS`. The first one is 1. 0: none. */
  readonly answer: number;
  /** The crash of the person comes after this line. 0: after the last line. */
  readonly crash: number;
  /** The price of the page on the disk. A price that the page never had does not count. */
  readonly price: number;
};

/** The prices that a person can choose from: which one is left after the short way? */
export const ANSWERS = [60, 70, 80] as const;

export interface PlayModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The answer of the person, or null. */
  readonly guess: number | null;
  /** The price after each way, for the crash of the story or of the person. */
  readonly results: Readonly<Record<Way, number>>;
  /** True: the person has set a crash place or a price. */
  readonly moved: boolean;
}

/** What the person has set. A crash place and a price that cannot be are never in the picture. */
function handsOf({ crash, price }: PlayParams): Hands {
  const moved = crash >= 1 && crash <= OF_PEOPLE;
  const line = moved ? Math.round(crash) : OF_PEOPLE;
  const prices = pricesIn(STORY.slice(0, line));
  return { crash: line, moved, price: prices.includes(price) ? price : (prices[1] ?? FIRST) };
}

/** True: the person has set a crash place or a price. */
const hasMoved = ({ crash, price }: PlayParams): boolean => crash !== 0 || price !== 0;

/** The shot with the crash of the person: each way has come to its end. */
const withHands = (shot: Shot, crash: number): Shot => ({
  ...shot,
  ways: ended(crash),
  lights: linesBefore(crash),
  notes: lit(NOTE_IDS, [openIn(STORY.slice(0, crash))[0] ?? "nobody"]),
});

export function model(params: PlayParams): PlayModel {
  const shot = FILM.at(params.shot);
  const hands = shot.free === 1 ? handsOf(params) : null;
  const now = hands !== null && hasMoved(params) ? withHands(shot, hands.crash) : shot;
  const log = STORY.slice(0, hands?.crash ?? Math.floor(shot.lines));
  const start = hands?.price ?? FIRST;
  return {
    drawing: draw(WIDE, now, hands),
    tall: draw(TALL, now, hands),
    guess: ANSWERS[params.answer - 1] ?? null,
    results: { short: resultOf(log, "short", start), all: resultOf(log, "all", start) },
    moved: hasMoved(params),
  };
}
