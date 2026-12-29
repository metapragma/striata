/** The picture of a shot. */
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { mix, smooth } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { type Column, cells } from "../../../math/table";
import { PILOTS, pilotWith } from "./pilots";
import type { RowWords } from "./places";
import type { Row, Shot, Tile, Wire } from "./shot";
import { ON_SIGN } from "./stand";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** From the middle of a number to its baseline, for the size 1. */
const LOWER = 0.327;

const outline = ({ start, width, height, radii }: Tile) =>
  roundedBox([start[0] + width / 2, start[1]], [width, height], radii);

const surface = (key: string, own: Tile, tone: Tone): Surface<Tone> => ({
  key,
  outline: outline(own),
  tone,
  light: own.light,
  strength: own.strength,
});

/** The number and the name of the pilot. */
function columnsOf({ number, name, end, tab }: RowWords): readonly Column<"id" | "name">[] {
  const same = { down: LOWER * number, headUp: 0 };
  return [
    { ...same, name: "id", x: end, anchor: "end", style: "count", size: number },
    { ...same, name: "name", x: tab, anchor: "start", style: "value", size: name },
  ];
}

const rowWords = (id: string, { start, words, light, strength }: Row): readonly Text[] =>
  cells(`row ${id}`, columnsOf(words), pilotWith(Number(id)), start, light).map((text) => ({
    ...text,
    strength: text.strength * strength,
  }));

function signWord(sign: string, { start, width, height, light, strength }: Tile): Text {
  const size = ON_SIGN * height;
  const at: Place = [start[0] + width / 2, start[1] + LOWER * size];
  return typeset<Tone>(`sign ${sign}`, at, sign, inkOn(light), "count", { size, strength });
}

/** A page of signs is only the ground of its signs, so it is weak. */
const QUIET = 0.45;
const quiet = (own: Surface<Tone>): Surface<Tone> => ({ ...own, strength: QUIET * own.strength });

const paint = (from: Tone, to: Tone, k: number): Paint<Tone> => ({ from, to, k });

function post(key: string, { start, end, light, strength }: Wire): Line<Tone> {
  return {
    key: `post ${key}`,
    points: [start, end],
    width: 0.5,
    tone: paint("post", "sign", light),
    strength,
  };
}

/** A soft line that leaves the page upright and comes to the next one upright. */
function link(key: string, { start, end, light, strength }: Wire): Line<Tone> {
  const parts = 32;
  return {
    key: `link ${key}`,
    points: Array.from({ length: parts + 1 }, (_, i): Place => {
      const k = i / parts;
      return [mix(start[0], end[0], smooth(k)), mix(start[1], end[1], k)];
    }),
    width: mix(0.28, 0.5, light),
    tone: paint("muted", "text", light),
    strength,
  };
}

const list = <Item>(parts: Readonly<Record<string, Item>>): [string, Item][] =>
  Object.entries(parts);

/** A click on a row looks for its pilot. A second click ends this. */
function areaOf(id: number, own: Tile, pick: number): Area {
  const index = PILOTS.findIndex((pilot) => pilot.id === id) + 1;
  return {
    key: `look for ${id}`,
    corners: outline(own),
    label: `Look for pilot ${id}, ${pilotWith(id).name}`,
    pressed: index === pick,
    tabStop: true,
    set: { pick: index === pick ? 0 : index },
  };
}

/** `pick`: the place in `PILOTS` of the pilot that the person looks for, from 1. 0: none. */
export function draw(shot: Shot, pick: number): Drawing<Tone> {
  const rows = list(shot.rows);
  const signs = list(shot.signs);
  const still = <Item extends Tile>([, item]: [string, Item]) => item.loose === 0;
  const moves = <Item extends Tile>([, item]: [string, Item]) => item.loose > 0;
  const surfaces = (
    kind: string,
    tiles: readonly (readonly [string, Tile])[],
    tone: Tone,
  ): readonly Surface<Tone>[] =>
    visible(tiles.map(([key, own]) => surface(`${kind} ${key}`, own, tone)));
  const links = list(shot.links);
  return {
    boxes: [],
    surfaces: [
      ...surfaces("place", list(shot.places), "empty"),
      ...surfaces("page", list(shot.pages), "page").map(quiet),
      ...surfaces("hole", list(shot.holes), "empty"),
      ...surfaces("row", rows.filter(still), "row"),
      ...surfaces("sign", signs.filter(still), "sign"),
    ],
    lines: visible([
      ...list(shot.posts).map(([key, wire]) => post(key, wire)),
      // The bright way lies on the other lines.
      ...links.map(([key, wire]) => link(key, wire)).sort((a, b) => a.width - b.width),
    ]),
    dots: visible(
      links.map(([key, { start, light, strength }]) => ({
        key: `dot ${key}`,
        at: start,
        radius: mix(0.45, 0.7, light),
        tone: paint("muted", "text", light),
        strength,
      })),
    ),
    labels: visible([
      ...signs.filter(still).map(([sign, own]) => signWord(sign, own)),
      ...rows.filter(still).flatMap(([id, own]) => rowWords(id, own)),
      ...list(shot.words).map(([key, { at, text, tone, style, size, anchor, strength }]) =>
        typeset<Tone>(key, at, text, tone, style, { size, anchor, strength }),
      ),
    ]),
    areas: rows.map(([id, own]) => areaOf(Number(id), own, pick)),
    moving: {
      plates: [],
      surfaces: [
        ...surfaces("row", rows.filter(moves), "row"),
        ...surfaces("sign", signs.filter(moves), "sign"),
      ],
      lines: [],
      labels: visible([
        ...rows.filter(moves).flatMap(([id, own]) => rowWords(id, own)),
        ...signs.filter(moves).map(([sign, own]) => signWord(sign, own)),
      ]),
    },
  };
}
