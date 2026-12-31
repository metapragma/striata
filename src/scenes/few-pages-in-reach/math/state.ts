/** A sum on its way: which read is running, how far it is, and what the picture shows of it. */
import { mix, smooth, smoother, within } from "../../../math/motion";
import { ASKED, BRIGHT, FOUND, MOVED, type Moment } from "./film";
import { type Kept, PLACES, type Read, type Run, readsOf } from "./walk";

/** A number that the program has read without a look into the table stays a little brighter. */
const DONE = 0.3;
/** A read without a look into the table takes this part of the time of a read with one. */
const SHORT = 0.12;

/** A row of the list. `from`: the part of its way from the table that is still to go. */
export interface Row {
  readonly key: string;
  readonly page: number;
  readonly place: number;
  readonly from: number;
  readonly light: number;
  readonly strength: number;
  /** 1: the row shows its numbers. */
  readonly words: number;
}
/** A line from the list to the row of a page in the table. */
export interface Way {
  readonly key: string;
  readonly page: number;
  readonly part: number;
  readonly strength: number;
}
/** A line from a page to the list. */
export interface Ask extends Way {
  /** The place of the page in the list. null: the line asks the whole list. */
  readonly place: number | null;
  /** 0: the end of the line is at the middle of the list. 1: it is at the place. */
  readonly near: number;
}
export interface State {
  /** The light of each number that is read, with its week and its day. */
  readonly lights: readonly {
    readonly week: number;
    readonly day: number;
    readonly light: number;
  }[];
  /** The light of each page, and of its row in the table. */
  readonly pages: ReadonlyMap<number, number>;
  readonly table: ReadonlyMap<number, number>;
  readonly rows: readonly Row[];
  readonly asks: readonly Ask[];
  readonly looks: readonly Way[];
  readonly count: number;
}

const nameOf = ({ weeks, order, size }: Run): string => `${weeks} ${order} ${size}`;
export const sameRun = (a: Run, b: Run): boolean => nameOf(a) === nameOf(b);

/** The place between two moments of a sum. A read with a look into the table takes more time. */
export function placeAt(reads: readonly Read[], from: number, to: number, k: number): number {
  const cost = (read: Read | undefined) => (read?.looks === true ? 1 : SHORT);
  const costTo = (place: number): number =>
    reads.reduce((sum, read, i) => sum + cost(read) * within(place, i, i + 1), 0);
  let left = mix(costTo(from), costTo(to), k);
  for (const [i, read] of reads.entries()) {
    if (left < cost(read)) {
      return i + left / cost(read);
    }
    left -= cost(read);
  }
  return reads.length;
}

/** The number of the read that is running, or of the last one that is done. */
const running = (place: number): number => Math.ceil(place) - 1;

/**
 * How much the picture is about a read, from 0 to 1. If the film goes on slowly, this ends when the
 * next read starts. If many reads follow fast, it ends softly and the others get none.
 */
function focusOf(number: number, place: number, { before, after, k }: Moment): number {
  const now = running(place);
  if (after.look.focus === 1) {
    if (before.look.focus === 0 && number <= running(before.at)) {
      return 0;
    }
    const next = 1 - smooth(within(place - now, 0, BRIGHT));
    return number === now ? 1 : number === now - 1 ? next : 0;
  }
  return number === running(before.at) && before.look.focus === 1
    ? 1 - smooth(within(k, 0, after.fast ? 0.08 : 0.25))
    : 0;
}

/** A sum when `place` reads are done. */
export function stateOf(run: Run, place: number, moment: Moment): State {
  const reads = readsOf(run);
  const now = running(place);
  const phase = place - now;
  const read = reads[now];
  const focus = (number: number): number => focusOf(number, place, moment);
  const comes = smooth(within(phase, 0, BRIGHT));

  const lights = reads.slice(0, now + 1).map(({ week, day, looks }, i) => ({
    ...{ week, day },
    light: (looks ? 1 : DONE) * (i === now ? comes : 1),
  }));

  const recent = [...new Set([running(moment.before.at), now - 1, now])].flatMap((i) => {
    const one = reads[i];
    return one === undefined || focus(i) === 0 ? [] : [{ i, read: one, focus: focus(i) }];
  });
  const part = (i: number, from: number, to: number): number =>
    i < now ? 1 : smooth(within(phase, from, to));
  /** The light of each page. If two reads one after the other need the same page, it stays bright. */
  const brightest = (from: number, to: number): ReadonlyMap<number, number> => {
    const all = new Map<number, number>();
    for (const { i, read: one, focus: shown } of recent) {
      const again = reads[i - 1]?.page === one.page && focus(i) === 1;
      const light = again ? 1 : shown * part(i, from, to);
      all.set(one.page, Math.max(all.get(one.page) ?? 0, light));
    }
    return all;
  };

  // First the rows in the list make room, and then the new row comes from the table.
  const moves = read?.looks === true ? smoother(within(phase, FOUND, MOVED)) : 1;
  const arrives = read?.looks === true ? smoother(within(phase, MOVED, 1)) : 1;
  const inList = brightest(BRIGHT, ASKED);
  const { before = [], after = [], gone = null } = read ?? {};
  const row = (kept: Kept, at: number, more: Partial<Row> = {}): Row => ({
    key: `${nameOf(run)} ${kept.since}`,
    page: kept.page,
    place: at,
    from: 0,
    light: inList.get(kept.page) ?? 0,
    strength: 1,
    words: 1,
    ...more,
  });
  const rows = [
    ...after.map((kept, at) => {
      const was = before.indexOf(kept);
      return was < 0
        ? row(kept, at, {
            from: 1 - arrives,
            strength: smooth(within(phase, FOUND, FOUND + 0.04)),
          })
        : row(kept, mix(was, at, moves));
    }),
    ...(gone === null ? [] : [row(gone, PLACES - 1 + moves, { strength: 1 - smooth(moves) })]),
  ];

  return {
    lights,
    pages: brightest(0, BRIGHT),
    // The row in the table stays bright with the same row in the list.
    table: new Map(
      recent
        .filter(({ read: { looks } }) => looks)
        .map(({ i, read: { page }, focus: shown }) => [page, shown * part(i, ASKED, FOUND)]),
    ),
    rows,
    asks: recent.map(({ i, read: { page, looks }, focus: shown }) => ({
      key: `ask ${i}`,
      page,
      part: part(i, BRIGHT, ASKED),
      place: rows.find((one) => one.page === page)?.place ?? null,
      near: looks && i === now ? arrives : 1,
      strength: shown,
    })),
    looks: recent
      .filter(({ i, read: { looks } }) => looks && i === now)
      .map(({ i, read: { page }, focus: shown }) => ({
        key: `look ${i}`,
        page,
        part: part(i, ASKED, FOUND),
        strength: shown * (1 - smooth(within(arrives, 0.3, 1))),
      })),
    count: reads.filter(({ looks }, i) => looks && (i < now || (i === now && phase >= FOUND)))
      .length,
  };
}
