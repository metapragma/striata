/**
 * The log of several people who change one price, and two ways to repair the page after a crash.
 * Both ways go down the log and write new prices. Then they go up again and write old prices.
 */

export type Person = "Ada" | "Ben" | "Cem";

/** A change, a step back to the old price, or the last line of a person. */
export type Line =
  | {
      readonly who: Person;
      readonly kind: "change";
      readonly was: number;
      readonly now: number;
    }
  | { readonly who: Person; readonly kind: "back"; readonly now: number }
  | { readonly who: Person; readonly kind: "gave up" | "done" };
export type Log = readonly Line[];

/** The price before the first line. */
export const FIRST = 60;

/** The story. The repair writes the last line, before the power fails again. */
export const STORY: Log = [
  { who: "Ada", kind: "change", was: FIRST, now: 80 },
  { who: "Ada", kind: "back", now: FIRST },
  { who: "Ada", kind: "gave up" },
  { who: "Ben", kind: "change", was: FIRST, now: 70 },
  { who: "Ben", kind: "done" },
  { who: "Cem", kind: "change", was: 70, now: 90 },
  { who: "Cem", kind: "change", was: 90, now: 50 },
  { who: "Cem", kind: "back", now: 90 },
];
/** The numbers of the lines. The first line has the number 1. */
export const LINES = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export type LineNumber = (typeof LINES)[number];
/** The lines that the people have written. The person moves the crash along them. */
export const OF_PEOPLE = 7;

/** The words of a line. A last line has no name beside them: it is a sentence. */
export function wordsOf(line: Line): { readonly name: string; readonly words: string } {
  switch (line.kind) {
    case "change":
      return { name: line.who, words: `was ${line.was}, now ${line.now}` };
    case "back":
      return { name: line.who, words: `back to ${line.now}` };
    case "gave up":
      return { name: "", words: `${line.who} gave up` };
    case "done":
      return { name: "", words: `${line.who} is done` };
  }
}

/** The price that a line brings, or null for a last line. */
const newPrice = (line: Line): number | null => ("now" in line ? line.now : null);

const has = (log: Log, who: Person, kind: Line["kind"]): boolean =>
  log.some((line) => line.who === who && line.kind === kind);

const isOpen = (log: Log, who: Person): boolean =>
  !has(log, who, "done") && !has(log, who, "gave up");

/** The people without a last line. */
export const openIn = (log: Log): readonly Person[] => [
  ...new Set(log.map(({ who }) => who).filter((who) => isOpen(log, who))),
];

/** Each price that the page on the disk can have after a crash: the page can go down after each line. */
export const pricesIn = (log: Log): readonly number[] => [
  ...new Set([FIRST, ...log.map(newPrice).filter((price) => price !== null)]),
];

/**
 * "all": repeat each line, then take back the changes of the open people.
 * "short": repeat only the changes of the people who are done, then take back all other changes.
 */
export type Way = "short" | "all";

interface Rule {
  readonly repeats: (log: Log, line: Line) => boolean;
  readonly takesBack: (log: Log, line: Line) => boolean;
}
const RULES: Readonly<Record<Way, Rule>> = {
  short: {
    repeats: (log, line) => line.kind === "change" && has(log, line.who, "done"),
    takesBack: (log, line) => !has(log, line.who, "done"),
  },
  all: {
    repeats: () => true,
    takesBack: (log, line) => isOpen(log, line.who),
  },
};

/** One place on the way of a repair: beside a line, on the way down or on the way up. Row 0 is the page on the disk. */
export interface Stop {
  readonly row: number;
  readonly column: "down" | "up";
  readonly price: number;
  /** True: the repair writes the price here. At the other places it only goes past. */
  readonly writes: boolean;
}

/**
 * The way of a repair, stop after stop: down to the last line, and then up to the last change that
 * it takes back. If there is nothing to take back, the way ends below.
 */
export function wayOf(log: Log, way: Way, start: number): readonly Stop[] {
  const { repeats, takesBack } = RULES[way];
  const stops: Stop[] = [{ row: 0, column: "down", price: start, writes: true }];
  let price = start;
  for (const [i, line] of log.entries()) {
    const next = repeats(log, line) ? newPrice(line) : null;
    price = next ?? price;
    stops.push({ row: i + 1, column: "down", price, writes: next !== null });
  }
  const goesBack = (line: Line | undefined): line is Line & { kind: "change" } =>
    line?.kind === "change" && takesBack(log, line);
  const oldest = log.findIndex(goesBack);
  for (let i = log.length - 1; oldest >= 0 && i >= oldest; i--) {
    const line = log[i];
    const writes = goesBack(line);
    price = writes ? line.was : price;
    stops.push({ row: i + 1, column: "up", price, writes });
  }
  return stops;
}

/** The price after a repair. */
export const resultOf = (log: Log, way: Way, start: number): number =>
  wayOf(log, way, start).at(-1)?.price ?? start;
