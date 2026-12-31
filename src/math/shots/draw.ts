/** The picture of a moment: two tables that face each other, and the lines between their rows. */
import {
  type Blend,
  type Dot,
  type Drawing,
  type Label,
  type Line,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../drawing";
import { mix, smooth, within } from "../motion";
import { lineAlong, roundedBox } from "../outline";
import { cells, type Row, rowOutline } from "../table";
import type { LinkPart, Moment, PlatePart, RowPart, Side, Tone, WordPart } from "./shot";

type Text = Label<Tone>;

/** What the picture must know about a row: its table and its words. */
export interface RowOf {
  readonly side: Side;
  readonly words: Readonly<Record<string, string | number>>;
}

/** The sizes of the rows and of the lines in one form of the picture. */
export interface Look {
  readonly left: Row<string>;
  readonly right: Row<string>;
  /** The space between two rows. */
  readonly slit: number;
  readonly line: readonly [bright: number, quiet: number];
  readonly dot: readonly [bright: number, quiet: number];
}

const blend = (from: Tone, to: Tone, k: number): Blend<Tone> => ({ from, to, k });

/** From a row to the start of the bend, so that the first part of a line is level. */
const LEVEL = 0.9;
/** The dark space around a row that goes over other rows. */
const RIM = 0.45;
/** Two rows that have melted lie a little on each other, so that no thin line is between them. */
const OVERLAP = 0.1;

/** The outline of a row. A side that melts with the next row goes to it, and its corners get straight. */
function outlineOf(
  look: Look,
  side: Side,
  { start, up, down }: RowPart,
  rim = 0,
): readonly Place[] {
  const own = look[side];
  const reach = (melt: number): number => melt * (look.slit / 2 + OVERLAP) + rim;
  const [upper, lower] = [own.height / 2 + reach(up), own.height / 2 + reach(down)];
  return rowOutline(
    shifted(start, side === "right" ? -rim : 0, (lower - upper) / 2),
    { width: own.width + rim, height: upper + lower, radius: own.radius + rim },
    side === "left" ? "right" : "left",
    [1 - up, 1 - down],
  );
}

/** A row can have words for only some of the columns, for example a total. */
const rowWords = (look: Look, key: string, { side, words }: RowOf, part: RowPart): Text[] =>
  cells(
    key,
    look[side].columns.filter(({ name }) => words[name] !== undefined),
    words,
    part.start,
    part.light,
  ).map((word) => ({
    ...word,
    strength:
      word.strength * part.strength * part.words * (word.key === `${key}-id` ? 1 : part.more),
  }));

/** The line between two rows, with a dot at each end. */
function drawLink(look: Look, key: string, link: LinkPart, moment: Moment) {
  const [left, right] = [moment.rows[link.left], moment.rows[link.right]];
  if (left === undefined || right === undefined || link.way <= 0) {
    return { lines: [], dots: [] };
  }
  const [from, to]: [Place, Place] = [shifted(left.start, look.left.width, 0), right.start];
  const way = (x: number): number =>
    mix(from[1], to[1], smooth(within(x, from[0] + LEVEL, to[0] - LEVEL)));
  const head = mix(to[0], from[0], link.way);
  const tone = blend("muted", "text", link.light);
  // A line goes away with its rows.
  const strength = link.strength * Math.min(left.strength, right.strength);
  const dot = (end: string, x: number): Dot<Tone> => ({
    key: `${key} ${end}`,
    at: [x, way(x)],
    radius: mix(look.dot[1], look.dot[0], link.light),
    tone,
    // The two dots come when the line starts.
    strength: strength * smooth(within(link.way, 0, 0.1)),
  });
  const line: Line<Tone> = {
    key,
    points: lineAlong(way, [head, to[0]]),
    width: mix(look.line[1], look.line[0], link.light),
    tone,
    strength,
  };
  return { lines: [line], dots: [dot("start", to[0]), dot("end", head)] };
}

const plateOf = (key: string, plate: PlatePart): Surface<Tone> => {
  const { from, to, radius, tone, light, strength } = plate;
  return {
    key,
    outline: roundedBox(
      [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
      [to[0] - from[0], to[1] - from[1]],
      [radius, radius, radius, radius],
    ),
    tone,
    light,
    strength,
  };
};

const textOfWord = (key: string, word: WordPart): Text =>
  typeset<Tone>(key, word.at, word.parts, "text", word.style, {
    size: word.size,
    anchor: word.anchor,
    strength: word.strength,
  });

/** `rowOf` tells the table and the words of the row with this key. */
export function drawMoment(
  look: Look,
  moment: Moment,
  rowOf: (key: string) => RowOf,
): Drawing<Tone> {
  const rows = Object.entries(moment.rows).map(([key, part]) => ({ key, part, own: rowOf(key) }));
  const still = rows.filter(({ key }) => !moment.over.has(key));
  const over = rows.filter(({ key }) => moment.over.has(key));
  const surface = ({ key, part, own }: (typeof rows)[number]): Surface<Tone> => ({
    key,
    outline: outlineOf(look, own.side, part),
    tone: own.side,
    light: part.light,
    strength: part.strength,
  });
  // A line goes over the other rows with its row, so that its dot stays whole.
  const links = Object.entries(moment.links)
    // A bright line lies on the quiet lines.
    .sort(([, a], [, b]) => a.light - b.light)
    .map(([key, link]) => ({
      ...drawLink(look, key, link, moment),
      isOver: moment.over.has(link.left) || moment.over.has(link.right),
    }));
  const linesOf = (isOver: boolean) => {
    const own = links.filter((link) => link.isOver === isOver);
    return {
      lines: visible(own.flatMap(({ lines }) => lines)),
      dots: visible(own.flatMap(({ dots }) => dots)),
    };
  };
  return {
    boxes: [],
    surfaces: visible([
      ...Object.entries(moment.plates).map(([key, plate]) => plateOf(key, plate)),
      ...still.map(surface),
    ]),
    ...linesOf(false),
    labels: visible([
      ...Object.entries(moment.words).map(([key, word]) => textOfWord(key, word)),
      ...still.flatMap(({ key, part, own }) => rowWords(look, key, own, part)),
    ]),
    areas: [],
    moving: {
      plates: [],
      surfaces: visible([
        ...over.map(
          ({ key, part, own }): Surface<Tone> => ({
            key: `rim ${key}`,
            outline: outlineOf(look, own.side, part, RIM),
            tone: "ground",
            light: 0,
            strength: part.strength,
          }),
        ),
        ...over.map(surface),
      ]),
      ...linesOf(true),
      labels: visible(over.flatMap(({ key, part, own }) => rowWords(look, key, own, part))),
    },
  };
}

/** The table and the words of each row of a scene, by its key. */
export function rowsBy(entries: Iterable<readonly [key: string, row: RowOf]>) {
  const rows = new Map(entries);
  return (key: string): RowOf => {
    const row = rows.get(key);
    if (row === undefined) {
      throw new Error(`The scene has no row "${key}".`);
    }
    return row;
  };
}
