/** The file of the scene: twenty blocks. It lies on the disk in one piece, or in more pieces. */
import type { Pieces } from "../../../math/disk/time";

export const BLOCKS = 20;

/** Between two blocks is a place for a cut. The first one is between block 1 and block 2. */
export const CUTS = [
  "cut1",
  "cut2",
  "cut3",
  "cut4",
  "cut5",
  "cut6",
  "cut7",
  "cut8",
  "cut9",
  "cut10",
  "cut11",
  "cut12",
  "cut13",
  "cut14",
  "cut15",
  "cut16",
  "cut17",
  "cut18",
  "cut19",
] as const;
export type Cut = (typeof CUTS)[number];
/** For each place: 1 if the person has cut the file there, and 0 if not. */
export type Cuts = Readonly<Record<Cut, number>>;

/** How many blocks each piece has. */
export function piecesAfter(cuts: Cuts): Pieces {
  const pieces = [1];
  for (const cut of CUTS) {
    if (cuts[cut] === 1) {
      pieces.push(1);
    } else {
      pieces[pieces.length - 1] = (pieces.at(-1) ?? 0) + 1;
    }
  }
  return pieces;
}

/** Twenty pieces with the same number of blocks. */
export const twentyOf = (blocks: number): Pieces => Array.from({ length: BLOCKS }, () => blocks);
