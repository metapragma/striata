/**
 * The log of one transaction goes to the disk line by line, and the pages go down
 * at any time after their lines. A crash can come at each place between two lines.
 * The result after the repair changes at one place: at the last line.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `story.ts` has the log and the crash places, `film.ts` the shots, `form.ts` the
 * places of the two forms, and `draw.ts` the picture. The repair and the parts of the
 * picture are in `src/math/recovery/`.
 */
import type { Drawing } from "../../math/drawing";
import { type Pages, repaired } from "../../math/recovery/disk";
import type { Tone } from "../../math/recovery/parts";
import { draw, type Pressed } from "./math/draw";
import { BOTH_DISKS, film, ONE_DISK, onDisk, only, type Shot } from "./math/film";
import { TALL, WIDE } from "./math/form";
import {
  allowed,
  diskAt,
  HALF_PLACE,
  IN_ORDER,
  MANY,
  NEVER,
  NEW,
  OLD,
  type Page,
  TOO_EARLY,
} from "./math/story";

export type { Tone } from "../../math/recovery/parts";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers.
export type OneLineParams = {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The answer of the person: the disk that gets the new prices. 1: with 80 and 80, 2: with 60 and 60, 3: both. 0: none. */
  readonly disk: number;
  /** The answer of the person: the crash place with half a result, from 1 to 4. 0: none. */
  readonly place: number;
  /** The person has set the crash place from which a page is on the disk. */
  readonly shop: number;
  readonly web: number;
  /** 1: the person lets the last line go down too early. */
  readonly early: number;
};

export interface OneLineModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  readonly old: number;
  readonly now: number;
  readonly many: number;
  /** True if the person found the disk that gets the new prices, or the crash place with half a result. */
  readonly foundDisk: boolean;
  readonly foundPlace: boolean;
  /** The answers of the person, as the parameters `disk` and `place` have them. */
  readonly disk: number;
  readonly place: number;
  /** With the last line too early: the result with one new price and one old price, and the result of the selected crash. */
  readonly mixed: Pages<Page>;
  readonly chosen: Pages<Page>;
  /** What the person has done at the end of the scene. */
  readonly pressed: Pressed;
}

/**
 * The light of the film shows the right answer. This is the light with the answer of the
 * person in its place. `chosen` goes from 0 to 1 and back, and a part that is bright
 * before and after stays bright.
 */
function lightOf(shot: Shot, right: Shot["light"], own: Shot["light"]): Shot["light"] {
  const moved = (one: number, from: number, to: number): number => one + shot.chosen * (to - from);
  const { lines, late, early } = shot.light;
  return {
    lines: lines.map((one, i) => moved(one, right.lines[i] ?? 0, own.lines[i] ?? 0)),
    late: moved(late, right.late, own.late),
    early: moved(early, right.early, own.early),
  };
}

/** The shot with the disk or the crash place that the person selected. */
function withAnswer(shot: Shot, { disk, place }: OneLineParams): Shot {
  const { chosen } = shot;
  if (chosen === 0) {
    return shot;
  }
  if (shot.table === 0) {
    const own = { 1: ONE_DISK.early, 3: BOTH_DISKS }[disk] ?? ONE_DISK.late;
    return { ...shot, light: lightOf(shot, ONE_DISK.late, own) };
  }
  const crash = place === 0 ? HALF_PLACE : place - 1;
  const picked = only(crash).map((one) => one * chosen);
  const withPicked = (places: readonly number[]): readonly number[] =>
    places.map((one, i) => Math.min(1, one + (picked[i] ?? 0)));
  const at = (one: number): Shot["light"] => ({ ...BOTH_DISKS, lines: onDisk(TOO_EARLY, one) });
  return {
    ...shot,
    marks: withPicked(shot.marks),
    rows: withPicked(shot.rows),
    light: lightOf(shot, at(HALF_PLACE), at(crash)),
  };
}

/** What the person sets at the end. With the last line too early, one crash gives half of the change. */
function withHands(shot: Shot, { down, early }: Pressed): Shot {
  return early ? { ...shot, down, swap: 1, marks: only(HALF_PLACE) } : { ...shot, down };
}

export function model(params: OneLineParams): OneLineModel {
  const early = params.early >= 1;
  const pressed: Pressed = {
    down: allowed(early ? TOO_EARLY : IN_ORDER, { shop: params.shop, web: params.web }),
    early,
  };
  const shot = withAnswer(film.at(params.shot), params);
  const hands = shot.free === 1 ? pressed : null;
  const now = hands === null ? shot : withHands(shot, hands);
  return {
    drawing: draw(WIDE, now, hands),
    tall: draw(TALL, now, hands),
    old: OLD,
    now: NEW,
    many: MANY,
    disk: params.disk,
    place: params.place,
    foundDisk: params.disk === 2,
    foundPlace: params.place === HALF_PLACE + 1,
    mixed: resultAt(HALF_PLACE),
    chosen: resultAt(params.place === 0 ? HALF_PLACE : params.place - 1),
    pressed,
  };
}

/** What the repair gives after a crash at a place, if the last line goes down too early. */
function resultAt(place: number): Pages<Page> {
  return repaired(diskAt(TOO_EARLY, { shop: NEVER, web: NEVER }, place));
}

/** True if the person has let a page go down. */
export const hasMoved = ({ pressed: { down } }: OneLineModel): boolean =>
  down.shop < NEVER || down.web < NEVER;
