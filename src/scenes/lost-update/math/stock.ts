/**
 * The number of shirts in a shop, and people who sell some of them. For a sale, a person
 * reads the number at one time, and writes a new number at a later time. The new number is
 * made from the number that the person has read, not from the number that is there now.
 *
 * A time is a number of minutes: 2 is 9:02.
 */

export type Person = "Ada" | "Ben";
export const PEOPLE: readonly Person[] = ["Ada", "Ben"];

/** From the read to the write of one person. */
export interface Sale {
  readonly person: Person;
  readonly sells: number;
  readonly read: number;
  readonly write: number;
}
export type Run = readonly Sale[];

/** A number in the stock, from the time of its write to the next write. */
export interface Version {
  readonly value: number;
  readonly from: number;
  readonly by: Person | null;
  /** The place of the version in the list from which this one was made. Null: the first number. */
  readonly madeFrom: number | null;
}

/** What came out of one sale. */
export interface Outcome {
  readonly sale: Sale;
  /** The version that the person has read. */
  readonly copy: number;
  /** The version that the person has written. Null: the write is not there yet, or the check refused it. */
  readonly made: number | null;
  readonly refused: boolean;
}

export interface History {
  readonly versions: readonly Version[];
  /** In the order of the run. A sale that nobody has started is not there. */
  readonly outcomes: readonly Outcome[];
}

export const FIRST = 10;

/** The version that is there at a time. A write counts from its own time on. */
const lastAt = (versions: readonly Version[], time: number): number =>
  versions.reduce((last, { from }, i) => (from <= time ? i : last), 0);

/**
 * All numbers up to a time. With `check`, a write goes in only if the version that the
 * person has read is still the last one. The check and the write are one step.
 */
export function historyOf(run: Run, check: boolean, until = Number.POSITIVE_INFINITY): History {
  const versions: Version[] = [
    { value: FIRST, from: Number.NEGATIVE_INFINITY, by: null, madeFrom: null },
  ];
  const done = new Map<Sale, Outcome>();
  for (const sale of [...run].sort((a, b) => a.write - b.write)) {
    // No later write can change what was there at this read.
    const copy = lastAt(versions, sale.read);
    if (sale.write > until) {
      continue;
    }
    const refused = check && copy !== versions.length - 1;
    if (!refused) {
      versions.push({
        value: (versions[copy]?.value ?? 0) - sale.sells,
        from: sale.write,
        by: sale.person,
        madeFrom: copy,
      });
    }
    done.set(sale, { sale, copy, made: refused ? null : versions.length - 1, refused });
  }
  const outcomes = run
    .filter(({ read }) => read <= until)
    .map(
      (sale): Outcome =>
        done.get(sale) ?? { sale, copy: lastAt(versions, sale.read), made: null, refused: false },
    );
  return { versions, outcomes };
}

/** The versions from the last one back to the first number. The last number has only the sales of these versions. */
export function wayBack(versions: readonly Version[]): readonly number[] {
  const way: number[] = [];
  let next: number | null = versions.length - 1;
  while (next !== null) {
    way.push(next);
    next = versions[next]?.madeFrom ?? null;
  }
  return way;
}

/** The last number of a run. */
export const endOf = (run: Run, check: boolean): number =>
  historyOf(run, check).versions.at(-1)?.value ?? FIRST;

/** The shirts that are still in the shop after all sales that somebody wrote down. */
export const realAt = ({ outcomes }: History): number =>
  outcomes.reduce((left, { sale, made }) => (made === null ? left : left - sale.sells), FIRST);

/**
 * The run with a check. If a write is refused, the person reads again one minute later, and
 * writes a new number one minute after that.
 */
export function withNewTries(run: Run): Run {
  const refused = historyOf(run, true).outcomes.filter((outcome) => outcome.refused);
  return [
    ...run,
    ...refused.map(({ sale }) => ({ ...sale, read: sale.write + 1, write: sale.write + 2 })),
  ];
}

const sale = (person: Person, sells: number, read: number, write: number): Sale => ({
  person,
  sells,
  read,
  write,
});

/** How long Ben works on a sale. */
const LONG = 2;
/** Ada sells one shirt, and Ben sells two. Ben can read at different times. */
export const twoSales = (start: number): Run => [
  sale("Ada", 1, 2, 4),
  sale("Ben", 2, start, start + LONG),
];
/** The times at which Ben can read in the last step. */
export const STARTS = [1, 3, 5] as const;
/** The run of the last step. With a check, the person who is refused tries again. */
export const tryAt = (start: number, check: boolean): Run =>
  check ? withNewTries(twoSales(start)) : twoSales(start);
/** Ben reads before Ada writes. */
export const BOTH: Run = twoSales(3);
/** Ben reads after Ada has written. */
export const LATER: Run = twoSales(5);

/**
 * Each person sells five shirts, one by one. Ada reads, and is slow: Ben sells four in this
 * time. Then Ben reads, and is slow: Ada sells the other four.
 */
export const FIVE_EACH: Run = [
  sale("Ada", 1, 4, 14),
  ...[5, 7, 9, 11].map((time) => sale("Ben", 1, time, time + 1)),
  sale("Ben", 1, 15, 25),
  ...[16, 18, 20, 22].map((time) => sale("Ada", 1, time, time + 1)),
];
