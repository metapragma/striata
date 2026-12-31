/**
 * Two orders of the same lines of code. A run with names in place of numbers gives each register an
 * expression. If both orders end with the same expressions, they give the same values for all numbers
 * at the start. If the expressions are not the same, the values can be equal or not.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `code.ts` has the
 * lines, their orders and the runs, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import {
  alwaysEqual,
  FIRST,
  ORDERS,
  type Order,
  REGISTERS,
  type Register,
  resultOf,
  runOf,
  sameValue,
} from "./math/code";
import { draw } from "./math/draw";
import { FILM, momentOf, TWO } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type GraphParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: do all registers end the same? 1: yes, 2: no. 0: no answer. */
  readonly guess: number;
  /** The number of the order that the person has made, in the list of all orders. */
  readonly order: number;
};

/** What the check finds: the same graph, another graph with equal values, or other values. */
export type Verdict = "same" | "equal" | "other";

export interface GraphModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly guess: "yes" | "no" | null;
  readonly order: Order;
  readonly verdict: Verdict;
  /** The registers that do not always end with the same number. */
  readonly wrong: readonly Register[];
}

const GUESSES = [null, "yes", "no"] as const;

export const shotOf = FILM.numberOf;

const first = runOf(FIRST);
/** The register r1 at the end, for the numbers of the second test. */
const r1In = (order: Order): number => resultOf(runOf(order).ends.r1.term, TWO);

export function verdictFor(order: Order): Pick<GraphModel, "verdict" | "wrong"> {
  const { ends } = runOf(order);
  const wrong = REGISTERS.filter((name) => !alwaysEqual(ends[name].term, first.ends[name].term));
  const isSame = REGISTERS.every((name) => sameValue(ends[name], first.ends[name]));
  return { wrong, verdict: isSame ? "same" : wrong.length === 0 ? "equal" : "other" };
}

/** The reason for the verdict. Only a wrong order needs numbers: one test is enough to show it. */
function noteFor(order: Order, verdict: Verdict): readonly string[] {
  switch (verdict) {
    case "same":
      return order === ORDERS[0]
        ? ["It goes up by one place,", "and the new order runs again."]
        : ["Each line reads the same values", "in both orders."];
    case "equal":
      return ["The order of a sum does not matter,", "but the check cannot see this."];
    case "other": {
      const { a, b, c } = TWO;
      return [
        `With ${a}, ${b} and ${c}, r1 is ${r1In(FIRST)} on the left,`,
        `and ${r1In(order)} on the right.`,
      ];
    }
  }
}

export function model(params: GraphParams): GraphModel {
  const order = ORDERS[params.order] ?? FIRST;
  const shot = momentOf(FILM.at(params.shot), order);
  const { verdict, wrong } = verdictFor(order);
  const note = noteFor(order, verdict);
  return {
    drawing: draw(WIDE, shot, order, note),
    tall: draw(TALL, shot, order, note),
    guess: GUESSES[params.guess] ?? null,
    order,
    verdict,
    wrong,
  };
}
