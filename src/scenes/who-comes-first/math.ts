/**
 * Three people change three prices, and their steps are mixed. At each price, one
 * person comes before another one: an arrow. There is an order "one person after the
 * other" that keeps all arrows exactly if the arrows make no ring.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `mix.ts` has the steps, the arrows and the order, `film.ts` the shots, `form.ts`
 * the places of the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { shotAt } from "../../math/shots";
import { draw } from "./math/draw";
import { AROUND, afterTurns, shotsAfter } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  type Arrow,
  arrowsOf,
  GOOD,
  type Mix,
  orderOf,
  PEOPLE,
  type Person,
  RING,
  turned,
  type Where,
} from "./math/mix";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FirstParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answers to the two questions: the number of a person from 1, or 4 for "nobody". 0: none. */
  readonly one: number;
  readonly two: number;
  /** 1: the person has turned the arrow of this price. */
  readonly shop: number;
  readonly web: number;
  readonly app: number;
};

/** What the captions say about a mix. */
export interface Said {
  readonly arrows: Readonly<Record<Where, Arrow>>;
  /** The people in the order that keeps all arrows. Null: the arrows make a ring. */
  readonly order: readonly Person[] | null;
}

/** An answer to a question. */
export interface Reply {
  readonly said: Person | "nobody" | null;
  /** Who comes before the person of the answer. Null: nobody. */
  readonly before: Person | null;
}

export interface FirstModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly good: Said;
  readonly ring: Said;
  /** The arrows around the ring. The first one starts where the last one ends. */
  readonly around: readonly Arrow[];
  readonly one: Reply;
  readonly two: Reply;
  /** The mix in which the person has turned some arrows. */
  readonly turned: Said;
  /** The person has turned an arrow. */
  readonly touched: boolean;
}

function saidOf(mix: Mix): Said {
  const arrows = arrowsOf(mix);
  const [shop, web, app] = arrows;
  if (shop === undefined || web === undefined || app === undefined) {
    throw new Error("Each price must have one arrow.");
  }
  return { arrows: { shop, web, app }, order: orderOf(arrows) };
}

const SAID = { good: saidOf(GOOD), ring: saidOf(RING) };
const AROUND_RING = AROUND.map((where) => SAID.ring.arrows[where]);

function replyOf(mix: Mix, answer: number): Reply {
  const person = PEOPLE[answer - 1];
  if (person === undefined) {
    return { said: answer === 0 ? null : "nobody", before: null };
  }
  return { said: person, before: arrowsOf(mix).find(({ to }) => to === person)?.from ?? null };
}

export function model({ shot, one, two, shop, web, app }: FirstParams): FirstModel {
  const turns = { shop: shop === 1, web: web === 1, app: app === 1 };
  const touched = turns.shop || turns.web || turns.app;
  const now = touched ? afterTurns(turns) : shotAt(shotsAfter(one, two), shot);
  return {
    drawing: draw(WIDE, now, turns),
    tall: draw(TALL, now, turns),
    ...SAID,
    around: AROUND_RING,
    one: replyOf(GOOD, one),
    two: replyOf(RING, two),
    turned: touched ? saidOf(turned(turns)) : SAID.ring,
    touched,
  };
}
