/**
 * How long a disk needs to read twenty blocks. The disk must jump to each piece of
 * the file, and a jump takes as long as forty blocks. So the number of the pieces
 * counts, and not the number of the blocks.
 *
 * Pure mathematics. No graphics imports and no DOM. The parts are in `math/`:
 * `file.ts` has the file and its cuts, `film.ts` the shots, `form.ts` the places of
 * the two forms, and `draw.ts` the picture. The times and the bar are in
 * `src/math/disk/`.
 */
import { DEVICES, type Device, reading, timeFor, timeWords } from "../../math/disk/time";
import type { Drawing } from "../../math/drawing";
import { draw } from "./math/draw";
import { BLOCKS, type Cuts, piecesAfter, twentyOf } from "./math/file";
import { FILM, LONG, ratioOf } from "./math/film";
import { TALL, WIDE } from "./math/form";
import type { Tone } from "./math/tones";

export type { Tone } from "./math/tones";

// A type alias, not an interface: it must be assignable to the timeline's
// record of named numbers. The person sets the cuts `cut1` to `cut19`.
export type JumpParams = Cuts & {
  /** The number of the shot. Between two shots, the picture is on its way. */
  readonly shot: number;
  /** The time that the disk has read the file in one piece, in milliseconds. */
  readonly row: number;
  /** The same for the file in twenty pieces. */
  readonly apart: number;
  /** The answer of the person: how many milliseconds the twenty pieces take. 0: none. */
  readonly guess: number;
  /** The device of the person: its place in `CHOICES`. */
  readonly device: number;
};

export interface JumpModel {
  readonly drawing: Drawing<Tone>;
  /** The same picture for a phone. */
  readonly tall: Drawing<Tone>;
  /** The times in words. */
  readonly jump: string;
  readonly block: string;
  readonly inOne: string;
  readonly inTwenty: string;
  /** Twenty pieces, each of them so long that its reading takes as long as its jump. */
  readonly inLong: string;
  readonly allBlocks: string;
  /** How many blocks take as long as one jump: on a disk and on an SSD. */
  readonly ratio: number;
  readonly ssdRatio: number;
  readonly guess: number | null;
  /** The file as the person has cut it. */
  readonly pieces: number;
}

/** The devices of the last step. */
export const CHOICES: readonly Device[] = [DEVICES.disk, DEVICES.ssd, DEVICES.memory];

const { disk, ssd } = DEVICES;
const ONE_PIECE = [BLOCKS];

/** The times at which the first jump, the first block, and each reading end. */
export const ENDS = {
  jump: disk.jump,
  first: disk.jump + disk.block,
  row: timeFor(ONE_PIECE, disk),
  apart: timeFor(twentyOf(1), disk),
} as const;

const FIXED = {
  jump: timeWords(disk.jump),
  block: timeWords(disk.block),
  inOne: timeWords(ENDS.row),
  inTwenty: timeWords(ENDS.apart),
  inLong: timeWords(timeFor(twentyOf(LONG[0]), disk)),
  allBlocks: timeWords(reading(ONE_PIECE, disk)),
  ratio: ratioOf(disk),
  ssdRatio: ratioOf(ssd),
};

export const shotOf = FILM.numberOf;

export function model(params: JumpParams): JumpModel {
  const { shot, row, apart, guess, device } = params;
  const own = CHOICES[device] ?? disk;
  const moment = { shot: FILM.at(shot), row, apart, cuts: params, own };
  return {
    drawing: draw(WIDE, moment),
    tall: draw(TALL, moment),
    ...FIXED,
    guess: guess > 0 ? guess : null,
    pieces: piecesAfter(params).length,
  };
}
