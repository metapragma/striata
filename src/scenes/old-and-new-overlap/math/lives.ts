/**
 * The rules. A loop adds the numbers of a table. Each round reads the old total and writes the new one into a
 * box. A box has a place in memory, and it is there from the moment when it is made until it is freed. Time is
 * in rounds: round 1 starts at 1.
 */

/** The numbers of the table. A loop with fewer rounds takes the first ones. */
export const TABLE = [3, 4, 2, 5, 1, 6] as const;
/** The total after some rounds. Before the loop, it is 0. */
export const totalAfter = (rounds: number): number =>
  TABLE.slice(0, rounds).reduce((sum: number, number) => sum + number, 0);

/** After the start of a round: the old total was read, and then the copy is done. */
const READ = 0.4;
const COPIED = 0.65;
/** After the start of the last round: somebody has read the result, and then the first block ends. */
const RESULT_READ = 1.35;
const FIRST_END = 1.46;
/** From the end of a block to the end of the block around it. */
const NEXT_END = 0.12;

/** A total in a box, from the moment when it comes until its last read. In this time, somebody needs the box. */
export interface Need {
  readonly from: number;
  readonly to: number;
  readonly total: number;
}
export interface Box {
  /** The number of the round that makes it. 0: before the loop. */
  readonly round: number;
  /** The place in memory. 0 is the lowest one. */
  readonly place: number;
  readonly from: number;
  readonly to: number;
  readonly needs: readonly Need[];
}

/**
 * How the loop frees its boxes.
 * - `blocks`: each new box has a block, and the next round runs in this block.
 * - `free`: each box is freed after its last read.
 * - `copy`: the new box has a block that ends in its round. Before the end, its total goes into the old box.
 */
export const WAYS = ["blocks", "free", "copy"] as const;
export type Way = (typeof WAYS)[number];

const roundsTo = (last: number): readonly number[] => Array.from({ length: last + 1 }, (_, i) => i);
/** The last read of the total that a round makes. With copies, this read is in the old box. */
const lastRead = (round: number, rounds: number): number =>
  round === rounds ? rounds + RESULT_READ : round + 1 + READ;
/** The end of the block that a round starts, if the next round runs in it. */
const blockEnd = (round: number, rounds: number): number =>
  rounds + FIRST_END + (rounds - round) * NEXT_END;

/** The boxes that are there at a moment. */
const aliveAt = (boxes: readonly Box[], time: number): readonly Box[] =>
  boxes.filter(({ from, to }) => from <= time && time < to);

/** A new box takes the lowest place that is free. */
function placed(boxes: readonly Omit<Box, "place">[]): readonly Box[] {
  const done: Box[] = [];
  for (const box of boxes) {
    const taken = aliveAt(done, box.from).map(({ place }) => place);
    done.push({ ...box, place: roundsTo(taken.length).find((one) => !taken.includes(one)) ?? 0 });
  }
  return done;
}

/** All boxes of a loop, in the order in which they are made. */
export function boxesOf(way: Way, rounds: number): readonly Box[] {
  if (way === "copy") {
    const old = roundsTo(rounds).map(
      (round): Need => ({
        from: round === 0 ? 0 : round + COPIED,
        to: lastRead(round, rounds),
        total: totalAfter(round),
      }),
    );
    return placed([
      { round: 0, from: 0, to: blockEnd(rounds, rounds), needs: old },
      ...roundsTo(rounds)
        .slice(1)
        .map((round) => {
          const life = { from: round, to: round + COPIED };
          return { round, ...life, needs: [{ ...life, total: totalAfter(round) }] };
        }),
    ]);
  }
  return placed(
    roundsTo(rounds).map((round) => {
      const need: Need = {
        from: round,
        to: lastRead(round, rounds),
        total: totalAfter(round),
      };
      const to = way === "free" ? need.to : blockEnd(round, rounds);
      return { round, from: round, to, needs: [need] };
    }),
  );
}

/** The moment when the last box is freed. */
export const endOf = (boxes: readonly Box[]): number => Math.max(...boxes.map(({ to }) => to));

/** The most boxes that were there at one moment, up to a time. The number can only grow when a box is made. */
export const mostUntil = (boxes: readonly Box[], time: number): number =>
  Math.max(
    0,
    ...boxes.filter(({ from }) => from <= time).map(({ from }) => aliveAt(boxes, from).length),
  );

/** A copy goes from the end of the last read of the old total to the start of the new one in the same box. */
export interface Copy {
  readonly from: number;
  readonly to: number;
}
/** The copies: one before each total that comes into a box that is there already. */
export const copiesIn = (boxes: readonly Box[]): readonly Copy[] =>
  boxes.flatMap(({ needs }) =>
    needs.slice(1).map(({ from }, i) => ({ from: needs[i]?.to ?? from, to: from })),
  );
