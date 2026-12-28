/**
 * A shot: the places of all parts of the picture at one moment of rest. The
 * picture between two shots is a mix of the two.
 */
import type { LabelStyle, Place } from "../../../math/drawing";
import { mix, mixAll, smooth, smoother, within } from "../../../math/motion";
import type { Radii } from "../../../math/outline";
import type { Tone } from "./tones";

/** A row, a sign, a place for one of them, or a page of signs. */
export interface Tile {
  /** Its left end, in the middle of its height. */
  readonly start: Place;
  readonly width: number;
  readonly height: number;
  readonly radii: Radii;
  /** From the left end to the name in a row. */
  readonly tab: number;
  /** 0: quiet. 1: bright. */
  readonly light: number;
  readonly strength: number;
  /** 1: the tile is on its way, and it goes over the other parts. */
  readonly loose: number;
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

/** A part of a shot. `from` is where it starts, if the shot before has it at another place or does not have it. */
export type Staged<Item> = Item & { readonly from?: Item };

type Parts<Item> = Readonly<Record<string, Staged<Item>>>;

export interface Shot {
  /** The empty places of the pages of rows. */
  readonly places: Parts<Tile>;
  readonly pages: Parts<Tile>;
  /** The empty places of the pages of signs. */
  readonly holes: Parts<Tile>;
  readonly rows: Parts<Tile>;
  readonly signs: Parts<Tile>;
  readonly posts: Parts<Wire>;
  readonly links: Parts<Wire>;
  readonly words: Parts<Word>;
  /**
   * The order of the motion on the way to this shot. `aside`: the parts first go
   * to the side and then up or down, so the rows of a page that is cut do not go
   * over the rows that stay. `room`: the rows of a page first make room, and then
   * the new row goes in.
   */
  readonly order?: "aside" | "room";
}

/** A part that comes is there in the last part of the motion. A part that goes is away after the first part. */
const COMES = [0.5, 1] as const;
const GOES = [0, 0.35] as const;
/** A part with its own start shows as soon as it leaves this start. */
const LEAVES = [0, 0.25] as const;

/** The progress of a motion to the side, and up or down. */
type Progress = readonly [side: number, height: number];

const together = (k: number): Progress => [smoother(k), smoother(k)];

function progressOf(k: number, order: Shot["order"], loose: boolean): Progress {
  if (order === "aside") {
    return [smoother(within(k, 0, 0.6)), smoother(within(k, 0.5, 1))];
  }
  if (order === "room") {
    return together(loose ? within(k, 0.3, 1) : within(k, 0, 0.55));
  }
  return together(k);
}

const mixPlaces = (a: Place, b: Place, [side, height]: Progress): Place => [
  mix(a[0], b[0], side),
  mix(a[1], b[1], height),
];

function mixTiles(a: Tile, b: Tile, progress: Progress): Tile {
  const [side, height] = progress;
  return {
    ...mixAll(b, a, 1 - height),
    start: mixPlaces(a.start, b.start, progress),
    width: mix(a.width, b.width, side),
    tab: mix(a.tab, b.tab, side),
  };
}

function mixWires(a: Wire, b: Wire, progress: Progress): Wire {
  return {
    ...mixAll(b, a, 1 - progress[1]),
    start: mixPlaces(a.start, b.start, progress),
    end: mixPlaces(a.end, b.end, progress),
  };
}

const mixWords = (a: Word, b: Word, [, height]: Progress): Word => mixAll(b, a, 1 - height);

const isLoose = (part: object): boolean => "loose" in part && part.loose === 1;

export function mixShots(before: Shot, after: Shot, k: number): Shot {
  if (k <= 0) {
    return before;
  }
  const mixParts = <Item extends { readonly strength: number }>(
    old: Parts<Item>,
    next: Parts<Item>,
    mixTwo: (a: Item, b: Item, progress: Progress) => Item,
  ): Record<string, Item> => {
    const mixed: Record<string, Item> = {};
    for (const [key, item] of Object.entries(old)) {
      if (next[key] === undefined && k < GOES[1]) {
        mixed[key] = { ...item, strength: item.strength * (1 - smooth(within(k, ...GOES))) };
      }
    }
    for (const [key, { from, ...rest }] of Object.entries(next)) {
      const item = rest as unknown as Item;
      const start: Item | undefined = from ?? old[key];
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
    places: mixParts(before.places, after.places, mixTiles),
    pages: mixParts(before.pages, after.pages, mixTiles),
    holes: mixParts(before.holes, after.holes, mixTiles),
    rows: mixParts(before.rows, after.rows, mixTiles),
    signs: mixParts(before.signs, after.signs, mixTiles),
    posts: mixParts(before.posts, after.posts, mixWires),
    links: mixParts(before.links, after.links, mixWires),
    words: mixParts(before.words, after.words, mixWords),
  };
}
