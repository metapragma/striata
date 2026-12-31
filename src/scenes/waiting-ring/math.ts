/**
 * A deadlock. A person needs the locks of two things. The person has the first one and waits
 * for the second one, until its holder is done. If the waiting makes a ring, nobody is done.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `locks.ts` has the locks and the waiting, `film.ts` the shots, `form.ts` the places of the
 * two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { ANSWERS, type Choice, draw } from "./math/draw";
import { FILM, type Question, RING_START, tried } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { goesUp, NEEDS, type Person, RING, RULED, turned, waitOf } from "./math/locks";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WaitParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the three questions: 1 is the first answer. 0: none. */
  readonly who: number;
  readonly dan: number;
  readonly again: number;
  /** The last step. 1: this person takes the higher number first. */
  readonly ada: number;
  readonly ben: number;
  readonly cem: number;
};

export interface WaitModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The words of the answers of the person. */
  readonly said: Readonly<Record<Question, string | null>>;
  /** For an answer to "Who can go on?": the holder of the thing for which this person waits. */
  readonly why: { readonly person: Person; readonly holder: Person; readonly thing: string } | null;
  /** The last step. */
  readonly own: {
    readonly touched: boolean;
    readonly stuck: boolean;
  };
}

/** The words of an answer. Null: the person has not answered. */
const answerTo = (question: Question, answer: number): string | null =>
  ANSWERS[question][answer - 1] ?? null;

function whyNot(said: string | null): WaitModel["why"] {
  const person = RING.find((one) => one === said);
  const wait = person === undefined ? null : waitOf(person, NEEDS, RING_START);
  return person === undefined || wait === null
    ? null
    : { person, holder: wait.holder, thing: wait.thing.toLowerCase() };
}

export function model({ shot, who, dan, again, ada, ben, cem }: WaitParams): WaitModel {
  const choice: Choice = {
    Ada: ada > 0 ? turned(RULED.Ada) : RULED.Ada,
    Ben: ben > 0 ? turned(RULED.Ben) : RULED.Ben,
    Cem: cem > 0 ? turned(RULED.Cem) : RULED.Cem,
  };
  const touched = !RING.every((person) => goesUp(choice[person]));
  const end = tried(choice);
  const now = touched ? end : FILM.at(shot);
  return {
    drawing: draw(WIDE, now, choice),
    tall: draw(TALL, now, choice),
    said: {
      who: answerTo("who", who),
      dan: answerTo("dan", dan),
      again: answerTo("again", again),
    },
    why: whyNot(answerTo("who", who)),
    own: { touched, stuck: end.ring === 1 },
  };
}
