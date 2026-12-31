/**
 * Five orders with nine lines, first as two tables. Then each order is a document that holds its own lines. All of an
 * order is in one place, but a question about a product must open each document, or it needs a list. Documents by
 * product turn this round, and then the name of a customer has copies. At the end, the person selects the
 * documents and the question.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `orders.ts` has the lines and the
 * documents that must open, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { FILM, OWN, ownShot, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { ALL, openedFor, questionOf, storeOf } from "./math/orders";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type DocumentParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** How many documents must open for a bag? The place in `GUESSES`, from 1. 0: no answer yet. */
  readonly guess: number;
  /** The last step: how the documents are stored. The place in `STORES`. */
  readonly store: number;
  /** The last step: the question. The place in `QUESTIONS`. */
  readonly ask: number;
};

/** The answers for the question about the bag. */
export const GUESSES: readonly string[] = ["1", "3", "5"];

/** The two pictures, and the values for the captions. */
export interface DocumentModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: string | null;
  /** What the person has now. */
  readonly own: {
    /** True: the documents and the question are the ones of the film. */
    readonly isStart: boolean;
    readonly opened: number;
    /** How many documents there are. */
    readonly stored: number;
    /** "whole": one document has all of the answer. "list": the list names the documents. "all": each one must open. */
    readonly way: "whole" | "list" | "all";
  };
}

const LAST = shotOf("own");

export function model({ shot, guess, store, ask }: DocumentParams): DocumentModel {
  const isLast = shot === LAST;
  const own = { store, ask };
  const picture = isLast ? ownShot(own) : FILM.at(shot);
  const documents = storeOf(store);
  const question = questionOf(ask);
  return {
    drawing: draw(WIDE, picture, isLast ? own : null),
    tall: draw(TALL, picture, isLast ? own : null),
    guess: GUESSES[Math.round(guess) - 1] ?? null,
    own: {
      isStart: store === OWN.store && ask === OWN.ask,
      opened: openedFor(documents, question).length,
      stored: ALL[documents.by].length,
      way: question.side === documents.by ? "whole" : documents.hasList ? "list" : "all",
    },
  };
}
