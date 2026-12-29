/**
 * A shot: the places of all parts of the picture at one moment of rest. The
 * picture between two shots is a mix of the two.
 */
import type { LabelStyle, Place } from "../../../math/drawing";
import { mix, mixAll, smooth, smoother, within } from "../../../math/motion";
import type { Radii } from "../../../math/outline";
import type { RowWords } from "./places";
import type { Tone } from "./tones";

/** A sign, a place for a row or for a sign, or a page of signs. */
export interface Tile {
  /** Its left end, in the middle of its height. */
  readonly start: Place;
  readonly width: number;
  readonly height: number;
  readonly radii: Radii;
  /** 0: quiet. 1: bright. */
  readonly light: number;
  readonly strength: number;
  /** Above 0: the tile is on its way, and it goes over the other parts. */
  readonly loose: number;
}

export interface Row extends Tile {
  readonly words: RowWords;
}

/** A line: the post of a sign, or the line from a page of signs to a page below it. */
export interface Wire {
  readonly start: Place;
  readonly end: Place;
  readonly light: number;
  readonly strength: number;
}

export interface Word {
  readonly at: Place;
  readonly text: string;
  readonly tone: Tone;
  readonly style: LabelStyle;
  readonly size: number;
  readonly anchor: "start" | "middle" | "end";
  readonly strength: number;
}

type Parts<Item> = Readonly<Record<string, Item>>;

export interface Shot {
  /** The empty places of the pages of rows. */
  readonly places: Parts<Tile>;
  readonly pages: Parts<Tile>;
  /** The empty places of the pages of signs. */
  readonly holes: Parts<Tile>;
  readonly rows: Parts<Row>;
  readonly signs: Parts<Tile>;
  readonly posts: Parts<Wire>;
  readonly links: Parts<Wire>;
  readonly words: Parts<Word>;
  /** Where a part starts on the way to this shot, if this is not its place in the shot before. */
  readonly starts: {
    readonly places: Parts<Tile>;
    readonly pages: Parts<Tile>;
    readonly rows: Parts<Row>;
    readonly signs: Parts<Tile>;
  };
  /**
   * The order of the motion on the way to this shot. `aside`: the parts first go
   * to the side and then up or down, so the rows of a page that is cut do not go
   * over the rows that stay. `room`: the rows of a page first make room. Then the
   * new row goes up or down to the height of its place, and then to the side.
   */
  readonly order?: "aside" | "room";
}

/** A part that comes is there in the last part of the motion. A part that goes is away after the first part. */
const COMES = [0.5, 1] as const;
const GOES = [0, 0.35] as const;
/** A part with its own start shows as soon as it leaves this start. */
const LEAVES = [0, 0.25] as const;

/** The progress of a motion to the side, of a motion up or down, and of the light. */
interface Progress {
  readonly side: number;
  readonly height: number;
  readonly light: number;
}

type Span = readonly [from: number, to: number];

const during = (k: number, side: Span, height = side, light = side): Progress => ({
  side: smoother(within(k, ...side)),
  height: smoother(within(k, ...height)),
  light: smooth(within(k, ...light)),
});

function progressOf(k: number, order: Shot["order"], loose: boolean): Progress {
  if (order === "aside") {
    return during(k, [0, 0.6], [0.5, 1]);
  }
  if (order === "room") {
    return loose ? during(k, [0.72, 1], [0.2, 0.8]) : during(k, [0, 0.4], [0, 0.4], [0.7, 1]);
  }
  return during(k, [0, 1]);
}

const mixPlaces = (a: Place, b: Place, { side, height }: Progress): Place => [
  mix(a[0], b[0], side),
  mix(a[1], b[1], height),
];

function mixTiles<T extends Tile>(a: T, b: T, progress: Progress): T {
  return {
    ...mixAll(a, b, progress.side),
    start: mixPlaces(a.start, b.start, progress),
    height: mix(a.height, b.height, progress.height),
    light: mix(a.light, b.light, progress.light),
    loose: mix(a.loose, b.loose, Math.min(progress.side, progress.height)),
  };
}

const mixWires = (a: Wire, b: Wire, progress: Progress): Wire => ({
  ...mixAll(a, b, progress.light),
  start: mixPlaces(a.start, b.start, progress),
  end: mixPlaces(a.end, b.end, progress),
});

const mixWords = (a: Word, b: Word, { height }: Progress): Word => mixAll(a, b, height);

const isLoose = (part: object): boolean => "loose" in part && part.loose === 1;

/** The picture on the way from one shot to the next one. `k` goes from 0 to 1. */
export function mixShots(before: Shot, after: Shot, k: number): Shot {
  if (k <= 0) {
    return before;
  }
  const { starts } = after;
  const mixParts = <Item extends { readonly strength: number }>(
    old: Parts<Item>,
    next: Parts<Item>,
    mixTwo: (a: Item, b: Item, progress: Progress) => Item,
    starts: Parts<Item> = {},
  ): Record<string, Item> => {
    const mixed: Record<string, Item> = {};
    for (const [key, item] of Object.entries(old)) {
      if (next[key] === undefined && k < GOES[1]) {
        mixed[key] = { ...item, strength: item.strength * (1 - smooth(within(k, ...GOES))) };
      }
    }
    for (const [key, item] of Object.entries(next)) {
      const start = starts[key] ?? old[key];
      mixed[key] =
        start === undefined
          ? { ...item, strength: item.strength * smooth(within(k, ...COMES)) }
          : {
              ...mixTwo(start, item, progressOf(k, after.order, isLoose(start))),
              strength: mix(start.strength, item.strength, smooth(within(k, ...LEAVES))),
            };
    }
    return mixed;
  };
  return {
    places: mixParts(before.places, after.places, mixTiles, starts.places),
    pages: mixParts(before.pages, after.pages, mixTiles, starts.pages),
    holes: mixParts(before.holes, after.holes, mixTiles),
    rows: mixParts(before.rows, after.rows, mixTiles<Row>, starts.rows),
    signs: mixParts(before.signs, after.signs, mixTiles, starts.signs),
    posts: mixParts(before.posts, after.posts, mixWires),
    links: mixParts(before.links, after.links, mixWires),
    words: mixParts(before.words, after.words, mixWords),
    starts,
  };
}
