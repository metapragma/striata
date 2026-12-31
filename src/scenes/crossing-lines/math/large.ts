/**
 * The same question for a large table. A memory of one block does not help here: the rows of the
 * question lie all over the file, and each of them is in another block than the one before.
 */
import { DEVICES, type Device, type Pieces, timeFor } from "../../../math/disk/time";

export const LARGE = { rows: 1_000_000, inBlock: 100, blocks: 10_000 } as const;
/** 1% of the rows. */
export const PERCENT = LARGE.rows / 100;

/** The whole file is one piece. */
export const WHOLE: Pieces = [LARGE.blocks];

/** In the order of the index: one jump and one block for each row. */
export const byIndex = (rows: number): Pieces => Array.from({ length: rows }, () => 1);

/** The part of the blocks that have one of the rows or more, if the rows are at random places. */
function hit(rows: number): number {
  let missed = 1;
  for (let i = 0; i < LARGE.inBlock; i += 1) {
    missed *= (LARGE.rows - rows - i) / (LARGE.rows - i);
  }
  return 1 - missed;
}

/**
 * The places of the rows are sorted first, so no block comes two times. Between two blocks with a
 * row, there can be a gap. The device reads on over a gap if this is not slower than a jump. These
 * are the numbers to expect if the rows are at random places.
 */
export function sortedFirst(rows: number, { jump, block }: Device): Pieces {
  const part = hit(rows);
  const wanted = LARGE.blocks * part;
  const longest = Math.floor(jump / block + 1e-9);
  // After a block with a row, a gap has exactly `gap` blocks in this part of the cases.
  const cases = Array.from({ length: longest + 1 }, (_, gap) => part * (1 - part) ** gap);
  const over = cases.reduce((sum, share, gap) => sum + share * gap, 0);
  const jumps = 1 - cases.reduce((sum, share) => sum + share, 0);
  const blocks = Math.round(wanted + (wanted - 1) * over);
  const pieces = Math.max(1, Math.round(1 + (wanted - 1) * jumps));
  return Array.from(
    { length: pieces },
    (_, i) => Math.floor(((i + 1) * blocks) / pieces) - Math.floor((i * blocks) / pieces),
  );
}

/** How many blocks have one of the rows or more. */
export const blocksWith = (rows: number): number => Math.round(LARGE.blocks * hit(rows));

/** From this number of rows on, the whole file is faster than the index. */
export function limitOn(device: Device): number {
  return Math.floor(timeFor(WHOLE, device) / timeFor([1], device)) + 1;
}
export const LIMIT = limitOn(DEVICES.disk);
