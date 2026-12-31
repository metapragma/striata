/**
 * Five machines keep one list. The leader is lost, and another machine asks for votes. A
 * machine does not vote for a list that is behind its own. So a machine without a line that
 * three of five have cannot win, and this line is final. A line of an older leader is the
 * exception. At the end, the person looks for a machine that can win without the line.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `raft.ts` has
 * the lists and the rules, `film.ts` the shots, `form.ts` the places of the two forms, and
 * `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type RowArea } from "./math/draw";
import { FILM, ownShot, START, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  countOf,
  listsWith,
  MACHINES,
  MAJORITY,
  type Machine,
  votesFor,
  WRITERS,
} from "./math/raft";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type FinalParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: which machine can lead next? 1: B, up to 4: E. 0: none. */
  readonly next: number;
  /** The last step: Bo is on so many machines, 1 to 4. E never has it. */
  readonly copies: number;
  /** 0: the last leader wrote Bo. 1: an older leader wrote it. */
  readonly writer: number;
  /** The person lets this machine ask for votes. 1: B, up to 4: E. 0: none. */
  readonly asks: number;
};

/** The numbers and the names for the captions. */
export interface FinalModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly next: null | { readonly machine: Machine; readonly canLead: boolean };
  /** The machine that the person lets ask, and what comes out. */
  readonly own: null | {
    readonly machine: Machine;
    readonly votes: number;
    readonly canLead: boolean;
    readonly hasBo: boolean;
  };
}

const FREE = shotOf("free");
const QUESTION = shotOf("the question");
/** A is lost, so only these can ask. */
export const CANDIDATES = MACHINES.slice(1);

const areasFor = (
  key: "next" | "asks",
  labelOf: (machine: Machine) => string,
): readonly RowArea[] =>
  CANDIDATES.map((machine, i) => ({
    machine,
    key: `${key} ${machine}`,
    label: labelOf(machine),
    tabStop: true,
    set: { [key]: i + 1 },
  }));
/** An area that answers a question is not a switch, so it has no `pressed`. */
const QUESTION_AREAS = areasFor("next", (machine) => `${machine} can lead next`);
const ASK_AREAS = areasFor("asks", (machine) => `Let ${machine} ask for votes`);

export function model(params: FinalParams): FinalModel {
  const { shot, copies } = params;
  const isFree = shot === FREE;
  const writer = WRITERS[params.writer] ?? START.writer;
  const [next, asks] = [CANDIDATES[params.next - 1], CANDIDATES[params.asks - 1]];
  const now = isFree ? ownShot(copies, writer, asks) : FILM.at(shot);
  const areas = isFree
    ? ASK_AREAS.map((area) => ({ ...area, pressed: area.machine === asks }))
    : shot === QUESTION
      ? QUESTION_AREAS
      : [];
  const resultOf = (lists: ReturnType<typeof listsWith>, machine: Machine) => {
    const votes = countOf(votesFor(lists, ["A"], machine));
    return {
      machine,
      votes,
      canLead: votes >= MAJORITY,
      hasBo: lists[machine].includes("bo"),
    };
  };
  return {
    drawing: draw(WIDE, now, areas),
    tall: draw(TALL, now, areas),
    next: next === undefined ? null : resultOf(listsWith(START.copies, START.writer), next),
    own: asks === undefined ? null : resultOf(listsWith(copies, writer), asks),
  };
}
