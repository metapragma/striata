/**
 * Two sorted lists, and one walk through both. The row with the smaller id can match
 * nothing that comes later, so its side moves on. At equal ids, the walk keeps all
 * rows of one side.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `tables.ts` has the data, `walk.ts` the walk and the three operators, `form.ts` the
 * places of the two forms, `stand.ts` the parts of a shot, `steps/` the shots of each
 * step, and `film.ts` the list of all shots.
 */
import type { Area, Drawing } from "../../math/drawing";
import { drawMoment, type RowOf, rowsBy } from "../../math/shots/draw";
import { areasOf } from "../../math/shots/parts";
import type { Tone } from "../../math/shots/shot";
import { type Chosen, FILMS, shotOf } from "./math/film";
import { type Form, TALL, WIDE } from "./math/form";
import { PAIRS } from "./math/stand";
import {
  END_RULE,
  END_SET,
  lostBy,
  RULE_WORDS,
  rulesOf,
  setsOf,
  written,
} from "./math/steps/choose";
import { ASKED, GROUP, SIMPLE } from "./math/steps/walk";
import { FLIES, IDS, KEYS, SPEAKS } from "./math/tables";
import { type Pair, RULE_IDS, type RuleId, SET_IDS, type SetId } from "./math/walk";

export type { Tone } from "../../math/shots/shot";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type WalkParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: 1: left, 2: right, 3: both. 0: none. */
  readonly guess: number;
  /** What moves on at two equal ids: the number of the rule, from 1. 0: the person did not choose. */
  readonly rule: number;
  /** What the walk writes: the number of the operator, from 1. 0: the person did not choose. */
  readonly set: number;
};

export interface WalkModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** All pairs of rows with equal ids. */
  readonly pairs: number;
  /** The pairs that the walk loses if it holds only one flight. */
  readonly lost: number;
  /** The two ids of the question. */
  readonly asked: { readonly left: number; readonly right: number };
  /** The id that each table has more than one time, and how many rows have it. */
  readonly group: { readonly id: number; readonly left: number; readonly right: number };
  /** The first id of each table that the other table does not have. */
  readonly alone: {
    readonly left: number;
    readonly right: number;
    /** The larger id that the walk compares with the first one. */
    readonly met: number;
  };
  /** What the person answered. */
  readonly guess: "none" | "right" | "wrong";
  readonly rule: { readonly chosen: boolean; readonly words: string; readonly lost: number };
  readonly set: { readonly chosen: boolean; readonly id: SetId; readonly ids: number };
}

const rowOf = rowsBy([
  ...SPEAKS.map((row, i): [string, RowOf] => [
    KEYS.left[i] ?? "",
    { side: "left", words: { ...row } },
  ]),
  ...FLIES.map((row, j): [string, RowOf] => [
    KEYS.right[j] ?? "",
    { side: "right", words: { ...row } },
  ]),
]);

const idsAt = ([i, j]: Pair) => ({ left: IDS.left[i] ?? 0, right: IDS.right[j] ?? 0 });
const alone = {
  left: IDS.left.find((id) => !IDS.right.includes(id)) ?? 0,
  right: IDS.right.find((id) => !IDS.left.includes(id)) ?? 0,
};
const FACTS = {
  pairs: PAIRS.length,
  lost: PAIRS.length - SIMPLE.pairs.length,
  asked: idsAt(SIMPLE.stops[ASKED]?.at ?? [0, 0]),
  alone: {
    ...alone,
    met: idsAt(SIMPLE.stops.find(({ at: [i] }) => IDS.left[i] === alone.left)?.at ?? [0, 0]).right,
  },
  group: GROUP,
};
export const ANSWERS = ["Left", "Right", "Both"] as const;
/** The left side has the smaller id. */
const ANSWER = FACTS.asked.left < FACTS.asked.right ? 1 : 2;

const [RULE_SHOT, SET_SHOT] = [shotOf("rule"), shotOf("set")];
const areasAt = (form: Form, { shot, rule, set }: WalkParams): readonly Area[] =>
  shot === RULE_SHOT
    ? areasOf("rule", rulesOf(form), rule, "At equal ids")
    : shot === SET_SHOT
      ? areasOf("set", setsOf(form), set, "Write")
      : [];

export function model(params: WalkParams): WalkModel {
  const { shot, guess } = params;
  const rule: RuleId = RULE_IDS[params.rule - 1] ?? END_RULE;
  const set: SetId = SET_IDS[params.set - 1] ?? END_SET;
  const chosen: Chosen = { rule, set };
  const draw = (name: "wide" | "tall", form: Form): Drawing<Tone> => ({
    ...drawMoment(form.look, FILMS[name](chosen).at(shot), rowOf),
    areas: areasAt(form, params),
  });
  return {
    drawing: draw("wide", WIDE),
    tall: draw("tall", TALL),
    ...FACTS,
    guess: guess === 0 ? "none" : guess === ANSWER ? "right" : "wrong",
    rule: { chosen: params.rule !== 0, words: RULE_WORDS[rule], lost: lostBy(rule) },
    set: { chosen: params.set !== 0, id: set, ids: written(set).length },
  };
}
