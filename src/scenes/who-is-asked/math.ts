/**
 * The rows of one table are divided among four machines by one column. A question
 * about this column goes to the machines that the rule names. A question about
 * another column goes to all machines, or to a second list first.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `rules.ts` has the pilots, the two rules and the machines that are asked,
 * `film.ts` the shots, `pick.ts` the clicks of the person, `form.ts` the places of
 * the two forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { clamp, smoother } from "../../math/motion";
import { draw } from "./math/draw";
import { asks, between, FEW, MOST, NEWEST, OF_MOST, SHOTS, type Shot, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import { type Picked, questionOf } from "./math/pick";
import {
  AFTER_MOVE,
  ask,
  type Base,
  changedBy,
  MACHINES,
  machineOf,
  type Question,
  RULES,
} from "./math/rules";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WhoParams = Picked & {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: how many machines must look. 0: none. */
  readonly answer: number;
  /** The rule in the last step: its number in `RULES`. */
  readonly rule: number;
  /** 1: the last step has the second list. */
  readonly list: number;
};

/** The numbers and the names for the captions. */
export interface WhoModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The number of machines. */
  readonly machines: number;
  /** The question about some ids: how many machines are asked, and how many of them have a row. */
  readonly few: { readonly ranges: number; readonly hash: number; readonly withRow: number };
  readonly newest: readonly number[];
  readonly most: { readonly base: Base; readonly count: number };
  /** How many machines a move changes, without the second list and with it. */
  readonly changed: { readonly alone: number; readonly list: number };
  /** What the person answered. */
  readonly answer: "none" | "all" | "with a row" | "as before" | "other";
  /** The question of the person in the last step, and how many machines must answer it. */
  readonly own: { readonly question: Question; readonly asked: number } | null;
}

const asked = {
  ranges: ask("ranges", false, FEW),
  hash: ask("hash", false, FEW),
};
const FEW_COUNTS = {
  ranges: asked.ranges.all.length,
  hash: asked.hash.all.length,
  withRow: new Set(asked.hash.found.map((id) => machineOf("hash", id))).size,
};
const CHANGED = {
  alone: changedBy("ranges", false).length,
  list: changedBy("ranges", true).length,
};

const FREE = shotOf("free");

function shotAt(at: number): Shot {
  const place = clamp(at, 0, SHOTS.length - 1);
  const [before, after] = [SHOTS[Math.floor(place)], SHOTS[Math.ceil(place)]];
  if (before === undefined || after === undefined) {
    throw new Error("The scene has no shots.");
  }
  return between(before, after, smoother(place - Math.floor(place)));
}

function answered(answer: number): WhoModel["answer"] {
  switch (answer) {
    case 0:
      return "none";
    case FEW_COUNTS.hash:
      return "all";
    case FEW_COUNTS.withRow:
      return "with a row";
    case FEW_COUNTS.ranges:
      return "as before";
    default:
      return "other";
  }
}

export function model({ shot, answer, rule, list, ...picked }: WhoParams): WhoModel {
  const isFree = shot === FREE;
  const question = isFree ? questionOf(picked) : null;
  const [by, hasList] = [RULES[rule] ?? "ranges", list === 1];
  const now = isFree ? asks(by, hasList, question) : shotAt(shot);
  return {
    drawing: draw(WIDE, now, question),
    tall: draw(TALL, now, question),
    machines: MACHINES.length,
    few: FEW_COUNTS,
    newest: NEWEST,
    most: { base: MOST, count: OF_MOST.length },
    changed: CHANGED,
    answer: answered(answer),
    own:
      question === null
        ? null
        : { question, asked: ask(by, hasList, question, AFTER_MOVE).all.length },
  };
}
