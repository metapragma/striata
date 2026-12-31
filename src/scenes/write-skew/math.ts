/**
 * Write skew. A rule is about two rows. Two people check it at the same time, and each one
 * changes another row. Each change alone keeps the rule, and both together can break it.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `night.ts` has
 * the rule and what the two people do, `film.ts` the shots, `form.ts` the places of the two
 * forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, type Choice, draw } from "./math/draw";
import { FILM, type Question, shotOf, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { CHECKS, FIRST, keeps, type Night, nightOf, STARTS, sumOf } from "./math/night";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type DoorParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the three questions: 1 is the first answer. 0: none. */
  readonly both: number;
  readonly stops: number;
  readonly again: number;
  /** The last step: 1 is the first of `STARTS`. 0: the person has not chosen. */
  readonly start: number;
  /** The last step: 1 is the first of `CHECKS`. 0: the person has not chosen. */
  readonly check: number;
};

export interface DoorModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The numbers of the story: at the start, after Ada, and at the end without and with a good check. */
  readonly story: {
    readonly north: number;
    readonly south: number;
    readonly all: number;
    readonly middle: number;
    /** The guards at the north door after the write of Ada. */
    readonly less: number;
    readonly low: number;
    readonly good: number;
  };
  /** The words of the answers of the person. */
  readonly said: Readonly<Record<Question, string | null>>;
  /** The last step. */
  readonly own: {
    readonly touched: boolean;
    readonly start: number;
    readonly end: number;
    readonly good: boolean;
    readonly night: Night;
  };
}

/** The words of an answer. Null: the person has not answered. */
const answerTo = (question: Question, answer: number): string | null =>
  ANSWERS[question][answer - 1] ?? null;

const [BAD, GOOD] = [nightOf(FIRST, "own"), nightOf(FIRST, "read")];
const STORY = {
  ...FIRST,
  all: sumOf(FIRST),
  middle: sumOf(BAD.middle),
  less: BAD.middle.north,
  low: sumOf(BAD.end),
  good: sumOf(GOOD.end),
};

export function model({ shot, both, stops, again, start, check }: DoorParams): DoorModel {
  const picked = { start: start > 0, check: check > 0 };
  const touched = picked.start || picked.check;
  const way = CHECKS[check - 1] ?? "own";
  // The fourth step is about the night with the wider check.
  const isWider = shot >= shotOf("back") && shot < shotOf("last night");
  const night = touched ? nightOf(STARTS[start - 1] ?? FIRST, way) : isWider ? GOOD : BAD;
  const choice: Choice = { night, check: way, picked };
  const good = keeps(night.end);
  const now = touched ? tried(night, good) : FILM.at(shot);
  return {
    drawing: draw(WIDE, now, choice),
    tall: draw(TALL, now, choice),
    story: STORY,
    said: {
      both: answerTo("both", both),
      stops: answerTo("stops", stops),
      again: answerTo("again", again),
    },
    own: { touched, start: sumOf(night.start), end: sumOf(night.end), good, night },
  };
}
