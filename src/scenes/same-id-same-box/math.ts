/**
 * One function of the id puts the rows of two tables into boxes. Equal ids are
 * always in the same box, so each box can be joined alone.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `tables.ts` has the data, `rules.ts` the rules that give a row its box,
 * `form.ts` the places of the two forms, `stand.ts` the parts of a shot, `steps/`
 * the shots of each step, and `film.ts` the list of all shots.
 */
import type { Area, Drawing } from "../../math/drawing";
import { drawMoment, type RowOf } from "../../math/shots/draw";
import type { Tone } from "../../math/shots/shot";
import { FILMS, SHOT_NAMES } from "./math/film";
import { type Form, TALL, WIDE } from "./math/form";
import { BOXES, EVERY_BOX, RULE_IDS, RULES, type RuleId } from "./math/rules";
import { DEALT, lostIn, type Rules, SAME, standBy } from "./math/stand";
import { busyMachine, COPY_ROW } from "./math/steps/busy";
import { LOADS } from "./math/steps/memory";
import { TOTAL_ROWS, TOTALS_OF_BUSY } from "./math/steps/totals";
import { choicesOf, END_RULES, SIDES, TWO_RULES } from "./math/steps/try";
import { BUSY, FLIGHT_KEYS, FLIGHTS, keysWith, MEMORY, PILOT_KEYS, PILOTS } from "./math/tables";

export type { Tone } from "../../math/shots/shot";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type BoxParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: 1 to 3: a box, 4: different boxes. 0: none. */
  readonly guess: number;
  /** The rule that the person gives a table: its number, from 1. 0: none. */
  readonly pilotRule: number;
  readonly flightRule: number;
};

export interface BoxModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly memory: number;
  readonly loads: number;
  readonly boxes: number;
  /** The pilot with the most flights: name, id, count of flights, and box. */
  readonly busy: {
    readonly name: string;
    readonly id: number;
    readonly flights: number;
    readonly box: number;
    /** The machine that has the most work. */
    readonly machine: number;
    /** How many totals this pilot sends, if each machine first adds up its own rows. */
    readonly totals: number;
  };
  /** The ids that share the box of this pilot. */
  readonly shared: readonly number[];
  /** What the person answered. */
  readonly guess: "none" | "right" | "wrong";
  /** How many flights each box gets if the flights are dealt out in turn, and how many lines leave then. */
  readonly fair: number;
  readonly dealt: number;
  /** How many lines leave their box at the end: with two different rules, and with one rule for both tables. */
  readonly apart: number;
  readonly together: number;
  /** The rules of the last step, and how many lines leave their box. */
  readonly rules: {
    readonly chosen: boolean;
    readonly kind: "same" | "different" | "in turn";
    readonly leaving: number;
  };
}

const ROWS: ReadonlyMap<string, RowOf> = new Map([
  ...TOTAL_ROWS,
  COPY_ROW,
  ...PILOTS.map((pilot, i): [string, RowOf] => [
    PILOT_KEYS[i] ?? "",
    { side: "left", words: { ...pilot } },
  ]),
  ...FLIGHTS.map((flight, j): [string, RowOf] => [
    FLIGHT_KEYS[j] ?? "",
    { side: "right", words: { ...flight } },
  ]),
]);

function rowOf(key: string): RowOf {
  const row = ROWS.get(key);
  if (row === undefined) {
    throw new Error(`The scene has no row "${key}".`);
  }
  return row;
}

const BUSY_BOX = RULES.rest(BUSY);
export const ANSWERS = [...EVERY_BOX.map(String), "Several"] as const;

const FACTS = {
  memory: MEMORY,
  loads: LOADS,
  boxes: BOXES,
  busy: {
    name: PILOTS.find(({ id }) => id === BUSY)?.name ?? "",
    id: BUSY,
    flights: keysWith(FLIGHT_KEYS, BUSY).length,
    box: BUSY_BOX,
    machine: busyMachine(SAME).machine,
    totals: TOTALS_OF_BUSY,
  },
  shared: PILOTS.map(({ id }) => id)
    .filter((id) => RULES.rest(id) === BUSY_BOX)
    .toSorted((a, b) => a - b),
  fair: FLIGHTS.length / BOXES,
  dealt: lostIn(DEALT).length,
  apart: lostIn(standBy(TWO_RULES)).length,
  together: lostIn(standBy(END_RULES)).length,
};

const LAST = SHOT_NAMES.length - 1;

type Chosen = Pick<BoxParams, "pilotRule" | "flightRule">;

/** The areas of the rules. They are there only when the picture shows them. */
const areasOf = (form: Form, chosen: Chosen): readonly Area[] =>
  SIDES.flatMap((side) => {
    const [param, table] =
      side === "pilots" ? (["pilotRule", "Pilots"] as const) : (["flightRule", "Flights"] as const);
    return choicesOf(form, side).map(({ id, words, box: [[left, top], [right, bottom]] }) => {
      const choice = RULE_IDS.indexOf(id) + 1;
      return {
        key: `${side} ${id}`,
        corners: [
          [left, top],
          [right, top],
          [right, bottom],
          [left, bottom],
        ],
        label: `${table}: ${words}`,
        pressed: chosen[param] === choice,
        tabStop: true,
        set: { [param]: choice },
      };
    });
  });

/** Until the person chooses, the rule of the end stays. */
const ruleAt = (choice: number, end: RuleId): RuleId => RULE_IDS[choice - 1] ?? end;

export function model({ shot, guess, pilotRule, flightRule }: BoxParams): BoxModel {
  const rules: Rules = {
    pilots: ruleAt(pilotRule, END_RULES.pilots),
    flights: ruleAt(flightRule, END_RULES.flights),
  };
  const draw = (name: "wide" | "tall", form: Form): Drawing<Tone> => ({
    ...drawMoment(form.look, FILMS[name](rules).at(shot), rowOf),
    areas: shot >= LAST ? areasOf(form, { pilotRule, flightRule }) : [],
  });
  return {
    drawing: draw("wide", WIDE),
    tall: draw("tall", TALL),
    ...FACTS,
    guess: guess === 0 ? "none" : guess === BUSY_BOX + 1 ? "right" : "wrong",
    rules: {
      chosen: pilotRule !== 0 || flightRule !== 0,
      kind:
        rules.pilots === "turn" || rules.flights === "turn"
          ? "in turn"
          : rules.pilots === rules.flights
            ? "same"
            : "different",
      leaving: lostIn(standBy(rules)).length,
    },
  };
}
