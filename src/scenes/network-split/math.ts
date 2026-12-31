/**
 * Five machines store one fact, and the network is cut between them. The side that is cut
 * off sees the same with a write on the other side and without it. So the picture has two
 * rows, one for each past, and one answer goes into both of them. At the end, the person
 * moves the cut, chooses the rule, and asks a machine.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `split.ts`
 * has the machines and the rules, `film.ts` the shots, `form.ts` the places of the two
 * forms, and `draw.ts` the picture.
 */
import type { Drawing } from "../../math/drawing";
import { draw, type OwnArea } from "./math/draw";
import { FILM, ownShot, START, shotOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  answerOf,
  CUTS,
  type Cut,
  MACHINES,
  type Machine,
  NEW,
  OLD,
  RULES,
  sideOf,
  type Value,
  writeWith,
} from "./math/split";
import type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type SplitParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** What the person lets the right side say. 1: Oslo, 2: Rome, 3: no answer. 0: nothing yet. */
  readonly say: number;
  /** The last step: the cut is after so many machines. 0: no cut. */
  readonly cut: number;
  /** 0: each side goes on. 1: only a side with more than half of the machines. */
  readonly rule: number;
  /** The person asks this machine. The first one is 1. 0: none. */
  readonly asked: number;
};

/** The numbers and the names for the captions. */
export interface SplitModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly machines: number;
  readonly old: Value;
  readonly new: Value;
  readonly say: Value | "no answer" | null;
  /** What the person has now. */
  readonly own: {
    /** The cut and the rule are as at the start, and nobody asks. */
    readonly isStart: boolean;
    readonly isCut: boolean;
    /** So many machines can be reached from the machine that gets the write. */
    readonly reached: number;
    readonly isDone: boolean;
    readonly asked: null | {
      /** So many machines are on the side of the machine that the person asks. */
      readonly here: number;
      readonly says: Value | null;
      readonly isNewest: boolean;
    };
  };
}

const FREE = shotOf("free");
/** The answers that the person can give. The first one has the number 1. */
export const ANSWERS = [OLD, NEW, "no answer"] as const;

const areasFor = (cut: Cut, asked: Machine | undefined): readonly OwnArea[] => [
  ...MACHINES.map((machine) => ({
    machine,
    key: `ask ${machine + 1}`,
    label: `Ask machine ${machine + 1}`,
    pressed: machine === asked,
    tabStop: true,
    set: { asked: machine + 1 },
  })),
  ...CUTS.map((place) => ({
    cut: place,
    key: `cut ${place}`,
    label:
      place === cut
        ? `Repair the line after machine ${place}`
        : `Cut the line after machine ${place}`,
    tabStop: true,
    // A click on the cut repairs it.
    set: { cut: place === cut ? 0 : place },
  })),
];

export function model(params: SplitParams): SplitModel {
  const { shot, say } = params;
  const isFree = shot === FREE;
  const cut = ([0, ...CUTS] as const)[params.cut] ?? START.cut;
  const rule = RULES[params.rule] ?? START.rule;
  const asked = MACHINES[params.asked - 1];
  const { side, isDone, newest } = writeWith(cut, rule);
  const says = asked === undefined ? null : answerOf(cut, rule, asked);
  const now = isFree ? ownShot(cut, rule, asked) : FILM.at(shot);
  const areas = isFree ? areasFor(cut, asked) : [];
  return {
    drawing: draw(WIDE, now, areas),
    tall: draw(TALL, now, areas),
    machines: MACHINES.length,
    old: OLD,
    new: NEW,
    say: ANSWERS[say - 1] ?? null,
    own: {
      isStart: cut === START.cut && rule === START.rule && asked === undefined,
      isCut: cut !== 0,
      reached: side.length,
      isDone,
      asked:
        asked === undefined
          ? null
          : { here: sideOf(cut, asked).length, says, isNewest: says === newest },
    },
  };
}
