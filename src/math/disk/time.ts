/**
 * The time to read blocks. A device needs a jump to get to a new place, and then a
 * little time for each block that it reads there. Blocks that lie side by side are
 * one piece, and a piece needs only one jump.
 *
 * Pure: no graphics, no DOM.
 */

/** All times are in milliseconds. */
export interface Device {
  readonly name: string;
  /** The way to a new place. This is an average: a far place takes longer than a near one. */
  readonly jump: number;
  /** One block of 4 KB. */
  readonly block: number;
}

/** Round numbers. They have the size of real devices, but no device has exactly these. */
export const DEVICES = {
  disk: { name: "disk", jump: 4, block: 0.1 },
  ssd: { name: "SSD", jump: 0.09, block: 0.01 },
  memory: { name: "memory", jump: 0.0001, block: 0.0004 },
} as const satisfies Record<string, Device>;

/** For each piece: how many blocks it has. */
export type Pieces = readonly number[];

export const blocksIn = (pieces: Pieces): number => pieces.reduce((sum, blocks) => sum + blocks, 0);

/** The time of all jumps. */
export const jumping = (pieces: Pieces, { jump }: Device): number => pieces.length * jump;
/** The time of all blocks. */
export const reading = (pieces: Pieces, { block }: Device): number => blocksIn(pieces) * block;

export const timeFor = (pieces: Pieces, device: Device): number =>
  jumping(pieces, device) + reading(pieces, device);

/** A part of the time in which the device reads a piece, from its first block to its last one. */
export interface Span {
  readonly from: number;
  readonly to: number;
}

/** When the device reads each piece. The time before each of them is its jump. */
export function readsOf(pieces: Pieces, { jump, block }: Device): readonly Span[] {
  let now = 0;
  return pieces.map((blocks) => {
    const from = now + jump;
    now = from + blocks * block;
    return { from, to: now };
  });
}

/** A time in words: a whole number from 100 on, and two digits for a smaller number. */
export function timeWords(ms: number): string {
  return Math.round(ms) >= 1000 ? `${short(ms / 1000)} s` : `${short(ms)} ms`;
}

/** 82, 6, 4.1, 0.29. A computer can have 0.1 + 0.2 = 0.30000000000000004, so this takes the error away. */
function short(value: number): string {
  return `${value >= 100 ? Math.round(value) : Number(value.toPrecision(2))}`;
}
