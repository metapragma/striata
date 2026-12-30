/**
 * A disk after a crash, and its repair. The memory is lost, so the repair knows
 * only two things: the pages on the disk and the log on the disk.
 *
 * The log here belongs to one transaction: its changes, and at the end the line
 * "done". The book calls this last line the commit record.
 *
 * Pure: no graphics, no DOM.
 */

/** A line of the log about one change: which page, its value before, and its new value. */
export interface Change<Page extends string> {
  readonly page: Page;
  readonly was: number;
  readonly now: number;
}

/** The last line of a transaction. With this line, all of its changes count. */
export const DONE = "done";

export type Line<Page extends string> = Change<Page> | typeof DONE;

export type Pages<Page extends string> = Readonly<Record<Page, number>>;

/** What a crash leaves. */
export interface Disk<Page extends string> {
  readonly pages: Pages<Page>;
  /** The lines that have reached the disk, in the order of the log. */
  readonly log: readonly Line<Page>[];
}

/** The changes in a log, without the line "done". */
export function changesIn<Page extends string>(
  log: readonly Line<Page>[],
): readonly Change<Page>[] {
  return log.filter((line): line is Change<Page> => line !== DONE);
}

/** The transaction counts if its line "done" is on the disk. Nothing else decides this. */
export function counts(log: readonly Line<string>[]): boolean {
  return log.includes(DONE);
}

/**
 * The pages after the repair. If the transaction counts, each page gets its new
 * value, from the first change to the last one. If not, each page gets its value
 * from before, from the last change to the first one. A page without a line in the
 * log keeps the value that it has on the disk: the repair knows nothing about it.
 */
export function repaired<Page extends string>({ pages, log }: Disk<Page>): Pages<Page> {
  const changes = changesIn(log);
  return counts(log) ? redone(pages, changes) : undone(pages, changes);
}

function redone<Page extends string>(
  pages: Pages<Page>,
  changes: readonly Change<Page>[],
): Pages<Page> {
  const after: Record<Page, number> = { ...pages };
  for (const { page, now } of changes) {
    after[page] = now;
  }
  return after;
}

function undone<Page extends string>(
  pages: Pages<Page>,
  changes: readonly Change<Page>[],
): Pages<Page> {
  const after: Record<Page, number> = { ...pages };
  for (const { page, was } of changes.toReversed()) {
    after[page] = was;
  }
  return after;
}
