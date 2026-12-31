/**
 * The shots of a picture in which parts come and go. A shot is the state of the picture
 * at a moment of rest. Each part has a key, so the same part goes from one shot to the
 * next one. `filmWith` of `src/math/film.ts` takes the list, and `mixShots` is the way.
 *
 * The parts are for two tables that face each other: rows, lines between two rows,
 * plates below the rows, and words.
 *
 * Pure: no graphics, no DOM.
 */
import type { LabelStyle, Part, Place } from "../drawing";
import { mix, mixAll, smooth, smoother, within } from "../motion";

/** What a color means in these pictures. */
export type Tone =
  "left" | "right" | "answer" | "text" | "dark" | "muted" | "ground" | "empty" | "memory";

/** The left table has an upright edge at its right, and the right table at its left. */
export type Side = "left" | "right";

/** A row of one of the two tables. Its words are in the table, not in the shot. */
export interface RowPart {
  /** The left end of the row, in the middle of its height. */
  readonly start: Place;
  /** 0: quiet. 1: bright. */
  readonly light: number;
  readonly strength: number;
  /** From 0 to 1: the row melts with the row above it, and with the row below it. */
  readonly up: number;
  readonly down: number;
  /** The strength of its words. Rows that have melted have words of the shot in their place. */
  readonly words: number;
  /** The strength of its words that are not the id. A row that stands for its id has 0. */
  readonly more: number;
}

/** A line from a row of the left table to a row of the right table. It follows the two rows. */
export interface LinkPart {
  readonly left: string;
  readonly right: string;
  /** How far the line has come from the right row to the left row. */
  readonly way: number;
  readonly light: number;
  readonly strength: number;
}

/** A soft surface below the rows, from its upper left corner to its lower right corner. */
export interface PlatePart {
  readonly from: Place;
  readonly to: Place;
  readonly radius: number;
  readonly tone: Tone;
  readonly light: number;
  readonly strength: number;
}

export interface WordPart {
  /** The place of the baseline, and of the edge of the letters. */
  readonly at: Place;
  readonly parts: readonly Part<Tone>[];
  readonly style: LabelStyle;
  readonly size: number;
  readonly anchor: "start" | "middle" | "end";
  readonly strength: number;
}

export type Parts<Item> = Readonly<Record<string, Item>>;

/** A part of a motion, from 0 to 1. */
export type Turn = readonly [from: number, to: number];

export interface Shot {
  readonly rows: Parts<RowPart>;
  readonly links: Parts<LinkPart>;
  readonly plates: Parts<PlatePart>;
  readonly words: Parts<WordPart>;
  /**
   * On the way to this shot, a part with a turn moves only in its turn. A row with
   * a turn goes over the other rows. The other parts move all the time.
   */
  readonly turns?: Parts<Turn>;
  /** These rows with a turn stay below the words, because words of the shot go with them. */
  readonly below?: (key: string) => boolean;
  /** On the way to this shot, these rows do not move. They go out, and come back at their new place. */
  readonly jumps?: (key: string) => boolean;
  /** New rows that start as a copy of another row, by the key of the other row. */
  readonly copies?: Parts<string>;
}

/** A shot on its way, with the keys of the rows that go over the other rows. */
export interface Moment extends Omit<Shot, "turns" | "below" | "jumps" | "copies"> {
  readonly over: ReadonlySet<string>;
}

/** A part that goes is away after the first part of the motion. A part that comes is there in the last part. */
const GOES: Turn = [0, 0.4];
const COMES: Turn = [0.55, 1];

type Item = { readonly strength: number };

const weaker = <I extends Item>(item: I, k: number): I => ({
  ...item,
  strength: item.strength * k,
});

const goes = (k: number): number => 1 - smooth(within(k, ...GOES));
const comes = (k: number): number => smooth(within(k, ...COMES));

/** Words go and come as a part does, so they are away before other words come. */
const mixWords = (before: number, after: number, k: number): number =>
  after < before ? mix(after, before, goes(k)) : mix(before, after, comes(k));

const mixRows = (before: RowPart, after: RowPart, k: number): RowPart => ({
  ...mixAll(before, after, smoother(k)),
  words: mixWords(before.words, after.words, k),
  more: mixWords(before.more, after.more, k),
});

/** A line on its way. A line that goes does not run back: it becomes weak. */
const mixLinks = (before: LinkPart, after: LinkPart, k: number): LinkPart =>
  after.way < before.way ? weaker(before, goes(k)) : mixAll(before, after, smoother(k));

/** The parts of one kind on their way from one shot to the next one. */
function mixParts<I extends Item>(
  old: Parts<I>,
  next: Parts<I>,
  progress: (key: string) => number,
  between: (before: I, after: I, k: number) => I = (before, after, k) =>
    mixAll(before, after, smoother(k)),
  jumps: (key: string) => boolean = () => false,
): Record<string, I> {
  const mixed: Record<string, I> = {};
  // A part that goes keeps its place in the order, so it stays over the parts that it was over.
  for (const key of new Set([...Object.keys(old), ...Object.keys(next)])) {
    const [before, after, k] = [old[key], next[key], progress(key)];
    const stays = before !== undefined && after !== undefined && !jumps(key);
    if (stays) {
      mixed[key] = k < 1 ? between(before, after, k) : after;
    } else if (before !== undefined && k < GOES[1]) {
      mixed[key] = weaker(before, goes(k));
    } else if (after !== undefined) {
      mixed[key] = weaker(after, comes(k));
    }
  }
  return mixed;
}

/** The picture on the way from one shot to the next one. `k` goes from 0 to 1. */
export function mixShots(before: Shot, after: Shot, k: number): Moment {
  const { turns = {}, below = () => false, jumps = () => false, copies = {} } = after;
  const old = { ...before.rows };
  for (const [key, source] of Object.entries(copies)) {
    const row = before.rows[source];
    if (row !== undefined && before.rows[key] === undefined) {
      old[key] = row;
    }
  }
  const progress = (key: string): number => within(k, ...(turns[key] ?? [0, 1]));
  const isAway = (key: string): boolean => {
    const [a, b] = [old[key]?.start, after.rows[key]?.start];
    return a !== undefined && b !== undefined && Math.hypot(a[0] - b[0], a[1] - b[1]) > 0;
  };
  return {
    rows: mixParts(old, after.rows, progress, mixRows, (key) => jumps(key) && isAway(key)),
    links: mixParts(before.links, after.links, progress, mixLinks),
    plates: mixParts(before.plates, after.plates, progress),
    words: mixParts(before.words, after.words, progress),
    over: new Set(
      Object.keys(turns).filter(
        (key) => !below(key) && progress(key) > 0 && progress(key) < 1 && isAway(key),
      ),
    ),
  };
}

/**
 * Turns for some parts, one after the other, in a part of the motion. With an
 * `overlap` above 1, a part starts before the part before it is done.
 */
export function inTurn(
  keys: readonly string[],
  [from, to]: Turn = [0, 1],
  overlap = 1,
): Record<string, Turn> {
  const slot = (to - from) / (keys.length - 1 + overlap);
  return Object.fromEntries(
    keys.map((key, i) => [key, [from + i * slot, from + (i + overlap) * slot] as const]),
  );
}
