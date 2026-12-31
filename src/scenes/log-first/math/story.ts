/**
 * One shirt, one price, one open change: Ada writes 80 over 60 and is not
 * finished. A page and a note go to the disk, and a crash can come at any time.
 */
import { type Change, changesIn, type Disk, repaired } from "../../../math/recovery/disk";

type Page = "shirt";

export const CHANGE: Change<Page> = { page: "shirt", was: 60, now: 80 };
export const { was: OLD, now: NEW } = CHANGE;

/** What has gone to the disk. */
export interface Sent {
  readonly page: boolean;
  readonly note: boolean;
}

export type Order = readonly ("page" | "note")[];
export const PAGE_FIRST: Order = ["page", "note"];
export const NOTE_FIRST: Order = ["note", "page"];

/** What is on the disk after the first `count` writes of an order. */
export function sentAfter(order: Order, count: number): Sent {
  const down = order.slice(0, count);
  return { page: down.includes("page"), note: down.includes("note") };
}

/** The four disks that a crash can leave, in the order of the square: the page goes to the right, the note goes down. */
export const DISKS: readonly Sent[] = [
  { page: false, note: false },
  { page: true, note: false },
  { page: false, note: true },
  { page: true, note: true },
];
export const [START_DISK, BAD_DISK, NOTE_DISK, END_DISK] = [0, 1, 2, 3] as const;

export function diskOf({ page, note }: Sent): Disk<Page> {
  return { pages: { shirt: page ? NEW : OLD }, log: note ? [CHANGE] : [] };
}

/** The price after the repair. The repair sees only the disk. */
export const priceAfter = (sent: Sent): number => repaired(diskOf(sent)).shirt;

/** Ada is not finished, so the old price must come back. */
export const isRepaired = (sent: Sent): boolean => priceAfter(sent) === OLD;

/**
 * The prices that the shirt can have had before, for a repair that sees only this
 * disk. There are two possible stories: somebody wrote 80 over 60 and is not
 * finished, or nobody wrote anything. Nothing says that the note went first.
 */
export function pastsOf(sent: Sent): readonly number[] {
  const { pages, log } = diskOf(sent);
  const [note] = changesIn(log);
  if (note !== undefined) {
    return [note.was];
  }
  return pages.shirt === NEW ? [OLD, NEW] : [OLD];
}
