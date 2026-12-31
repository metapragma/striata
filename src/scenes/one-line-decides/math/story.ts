/**
 * One transaction with two changes, and every place where a crash can come. The
 * log goes to the disk line by line. A page goes down at any time after its line.
 * After the crash, the repair makes the pages from the log.
 */
import { type Disk, DONE, type Line, repaired } from "../../../math/recovery/disk";

export const PAGES = ["shop", "web"] as const;
export type Page = (typeof PAGES)[number];

export const OLD = 60;
export const NEW = 80;

const SHOP: Line<Page> = { page: "shop", was: OLD, now: NEW };
const WEB: Line<Page> = { page: "web", was: OLD, now: NEW };

/** The lines of the log, in the order in which they reach the disk. */
export type Log = readonly Line<Page>[];
export const IN_ORDER: Log = [SHOP, WEB, DONE];
/** The last line comes before the line of the web. This order is wrong. */
export const TOO_EARLY: Log = [SHOP, DONE, WEB];

/** A crash place: the number of lines that are on the disk. */
export const PLACES = [0, 1, 2, 3] as const;
/** After all crash places. A page that goes down here is not on the disk at any crash. */
export const NEVER = PLACES.length;

/** For each page, the first crash place at which its new price is on the disk. */
export type Down = Readonly<Record<Page, number>>;

/** The first place at which a page can be down: its line must be on the disk already. */
export function firstPlace(log: Log, page: Page): number {
  return 1 + log.findIndex((line) => line !== DONE && line.page === page);
}

/** The places at which the pages go down. A page waits for its line. */
export function allowed(log: Log, down: Down): Down {
  return {
    shop: Math.max(down.shop, firstPlace(log, "shop")),
    web: Math.max(down.web, firstPlace(log, "web")),
  };
}

/** What a crash at a place leaves on the disk. */
export function diskAt(log: Log, down: Down, place: number): Disk<Page> {
  const priceOf = (page: Page): number => (place >= down[page] ? NEW : OLD);
  return { pages: { shop: priceOf("shop"), web: priceOf("web") }, log: log.slice(0, place) };
}

/** Which of the lines are on the disk at a crash place, in the normal order of the lines. */
export function linesAt(log: Log, place: number): readonly boolean[] {
  return IN_ORDER.map((line) => log.indexOf(line) < place);
}

/**
 * The first crash place at which the repair gives the new price of a page. The
 * pages on the disk do not change this place, so it needs no `Down`.
 */
export function turnsAt(log: Log, page: Page): number {
  const late = { shop: NEVER, web: NEVER };
  const place = PLACES.find((at) => repaired(diskAt(log, late, at))[page] === NEW);
  return place ?? NEVER;
}

/** The crash place at which the wrong order gives one new price and one old price. */
export const HALF_PLACE = 2;

/** The two disks of the question. The pages say the opposite of the result. */
export const EARLY_PAGES: Disk<Page> = diskAt(IN_ORDER, { shop: 1, web: 2 }, 2);
export const LATE_PAGES: Disk<Page> = diskAt(IN_ORDER, { shop: NEVER, web: NEVER }, 3);

/** The number of changes in the long transaction. */
export const MANY = 100;

/** The part of a number after the point, for places that are spread and do not look like a row. */
const GOLDEN = (Math.sqrt(5) - 1) / 2;

/**
 * The long transaction: for each page, the moment of its line, and the moment at which it
 * goes down. All moments are from 0 (before the first line) to 1 (the last line). A page
 * goes down after its line, and some of them only after the last line.
 */
export const LONG = Array.from({ length: MANY }, (_, i) => {
  const line = (i + 0.5) / MANY;
  const wait = ((i + 1) * GOLDEN) % 1;
  return { line, down: line + wait * (1.5 - line) };
});
