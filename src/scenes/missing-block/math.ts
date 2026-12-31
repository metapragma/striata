/**
 * Four disks with one price each, and one extra disk. The extra row makes the number of 1s in each
 * column even. If one known disk is lost, the same rule gives back its row from the other rows.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`: `disks.ts` has the
 * rows and the rule, `film.ts` the shots, `form.ts` the places of the two forms, and `draw.ts` the
 * picture.
 */
import type { Drawing } from "../../math/drawing";
import {
  answersFor,
  bitOf,
  DATA,
  DISKS,
  type Disk,
  FIRST,
  isData,
  LATER,
  lostFrom,
} from "./math/disks";
import { draw, type Hands } from "./math/draw";
import { FILM, NOTES, ownMoment } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type DisksParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the place in `ANSWERS`, from 1 on. 0: none. */
  readonly says: number;
  /** The prices of the person. */
  readonly price1: number;
  readonly price2: number;
  readonly price3: number;
  readonly price4: number;
  /** The disks that the person has broken, as one number. */
  readonly lost: number;
};

/** The answers to the question about the lost bit. */
export const ANSWERS = ["0", "1"] as const;
/** The bit that was there. */
export const RIGHT = bitOf(FIRST[2], 1);

export interface DisksModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The bit that the person has said, or null. */
  readonly guess: number | null;
  /** The disks that the person has broken. */
  readonly lost: readonly Disk[];
  /** The price that the other disks give back, or null. */
  readonly back: number | null;
  /** How many answers for the lost disks agree with the others. */
  readonly answers: number;
  /** True: the person has set other prices. */
  readonly changed: boolean;
}

/** The note for the picture of the person. */
function noteFor(lost: number, changed: boolean): readonly string[] {
  if (lost === 0) {
    return changed
      ? ["One new bit makes its column odd. So the", "extra bit changes, too."]
      : NOTES.own;
  }
  if (lost === 1) {
    return ["Only this row makes all columns even."];
  }
  return lost < DISKS.length
    ? ["In each column, the others only say", "if the number of lost 1s is odd or even."]
    : ["Click the name of a disk: it works again."];
}

/** The last shot is the picture of the person. */
const LAST = FILM.names.length - 1;

export function model(params: DisksParams): DisksModel {
  const prices = { 1: params.price1, 2: params.price2, 3: params.price3, 4: params.price4 };
  const lost = lostFrom(params.lost);
  const changed = DATA.some((disk) => prices[disk] !== LATER[disk]);
  const own = params.shot === LAST;
  const moment = own ? ownMoment(prices, lost) : FILM.at(params.shot);
  const hands: Hands | null = own ? { prices, lost, set: params.lost } : null;
  const note = own ? noteFor(lost.length, changed) : null;
  const [only] = lost;
  return {
    // A picture is made only when the page needs it. The words of a moment do not need one.
    get drawing() {
      return draw(WIDE, moment, hands, note);
    },
    get tall() {
      return draw(TALL, moment, hands, note);
    },
    guess: params.says > 0 ? Number(ANSWERS[params.says - 1]) : null,
    lost,
    back: lost.length === 1 && only !== undefined && isData(only) ? prices[only] : null,
    answers: answersFor(lost.length),
    changed,
  };
}
