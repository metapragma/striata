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
} from "../../../math/drawing";
import { mix, smooth } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { NAMES } from "./pilots";
import type { Shot, Tile, Wire } from "./shot";
import type { Tone } from "./tones";

type Text = Label<Tone>;

const outline = ({ start, width, height, radii }: Tile) =>
  roundedBox([start[0] + width / 2, start[1]], [width, height], radii);

const surface = (key: string, own: Tile, tone: Tone): Surface<Tone> => ({
  key,
  outline: outline(own),
  tone,
  light: own.light,
  strength: own.strength,
});

/** The number and the name in a row. Their sizes come from the height of the row. */
function rowWords(id: string, own: Tile): readonly Text[] {
  const { start, height, tab, light, strength } = own;
  const tone = inkOn(light);
  const number = 0.75 * height;
  const y = start[1] + 0.327 * number;
  return [
    typeset<Tone>(`row ${id}`, [start[0] + 1.12 * height, y], id, tone, "count", {
      anchor: "end",
      size: number,
      strength,
    }),
    typeset<Tone>(`name ${id}`, [start[0] + tab, y], NAMES[Number(id)] ?? "", tone, "value", {
      anchor: "start",
      size: 0.52 * height,
      strength,
    }),
  ];
}

function signWord(sign: string, own: Tile): Text {
  const { start, width, height, light, strength } = own;
  const size = 0.79 * height;
  const at: Place = [start[0] + width / 2, start[1] + 0.327 * size];
  return typeset<Tone>(`sign ${sign}`, at, sign, inkOn(light), "count", { size, strength });
}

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

export function draw(shot: Shot, pick: number): Drawing<Tone> {
  const rows = list(shot.rows);
  const signs = list(shot.signs);
  const still = <Item extends Tile>([, item]: [string, Item]) => item.loose === 0;
  const moves = <Item extends Tile>([, item]: [string, Item]) => item.loose > 0;
  const rowOf = ([id, own]: [string, Tile]) => surface(`row ${id}`, own, "row");
  const signOf = ([sign, own]: [string, Tile]) => surface(`sign ${sign}`, own, "sign");
  const links = list(shot.links);
  return {
    boxes: [],
    surfaces: [
      ...list(shot.places).map(([key, own]) => surface(`place ${key}`, own, "empty")),
      ...list(shot.pages).map(([key, own]) => surface(`page ${key}`, own, "empty")),
      ...list(shot.holes).map(([key, own]) => surface(`hole ${key}`, own, "ground")),
      ...rows.filter(still).map(rowOf),
      ...signs.filter(still).map(signOf),
    ].filter(({ strength }) => strength > 0),
    lines: [
      ...list(shot.posts).map(([key, wire]) => post(key, wire)),
      ...links.map(([key, wire]) => link(key, wire)).sort((a, b) => a.width - b.width),
    ].filter(({ strength }) => strength > 0),
    dots: links
      .filter(([, { strength }]) => strength > 0)
      .map(([key, { start, light, strength }]) => ({
        key: `dot ${key}`,
        at: start,
        radius: mix(0.45, 0.7, light),
        tone: paint("muted", "text", light),
        strength,
      })),
    labels: [
      ...signs.filter(still).map(([sign, own]) => signWord(sign, own)),
      ...rows.filter(still).flatMap(([id, own]) => rowWords(id, own)),
      ...list(shot.words).map(([key, { at, text, tone, style, size, anchor, strength }]) =>
        typeset<Tone>(key, at, text, tone, style, { size, anchor, strength }),
      ),
    ].filter(({ strength }) => strength > 0),
    areas: rows.map(
      ([id, own]): Area => ({
        key: `look for ${id}`,
        corners: outline(own),
        label: `Look for pilot ${id}, ${NAMES[Number(id)]}`,
        pressed: Number(id) === pick,
        tabStop: true,
        set: { pick: Number(id) === pick ? 0 : Number(id) },
      }),
    ),
    moving: {
      plates: [],
      surfaces: [...rows.filter(moves).map(rowOf), ...signs.filter(moves).map(signOf)].filter(
        ({ strength }) => strength > 0,
      ),
      lines: [],
      labels: [
        ...rows.filter(moves).flatMap(([id, own]) => rowWords(id, own)),
        ...signs.filter(moves).map(([sign, own]) => signWord(sign, own)),
      ].filter(({ strength }) => strength > 0),
    },
  };
}
