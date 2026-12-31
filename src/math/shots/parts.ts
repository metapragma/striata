/** The parts of a shot that each scene with two tables needs: rows, words, names, numbers and choices. */
import type { Area, LabelStyle, Part, Place } from "../drawing";
import { HALF } from "../parts";
import type { Row } from "../table";
import type { LinkPart, Parts, PlatePart, RowPart, Shot, Tone, WordPart } from "./shot";

export type NamedShot = readonly [name: string, shot: Shot];
export const NO_SHOT: Shot = { rows: {}, links: {}, plates: {}, words: {} };

export const withWords = (shot: Shot, ...words: readonly Parts<WordPart>[]): Shot => ({
  ...shot,
  words: Object.assign({}, shot.words, ...words),
});

/** Which rows are bright, or which rows have moved: a question to the key of a row. */
export type Lit = (key: string) => boolean;
export const ALL: Lit = () => true;
export const NOBODY: Lit = () => false;
export const only =
  (...keys: readonly string[]): Lit =>
  (key) =>
    keys.includes(key);

export const row = (start: Place, light: number): RowPart => ({
  start,
  light,
  strength: 1,
  up: 0,
  down: 0,
  words: 1,
  more: 1,
});

/** A row of the left table and a row of the right table. */
type Pair = readonly [left: number, right: number];

/** Lines between two rows, for tables with these keys. `way` 0: the line is ready at its right row. */
export const linksBetween =
  (leftKey: (i: number) => string, rightKey: (j: number) => string) =>
  (
    pairs: readonly Pair[],
    { way = 1, light = () => 1 }: { way?: number; light?: (pair: Pair) => number } = {},
  ): Parts<LinkPart> =>
    Object.fromEntries(
      pairs.map((pair) => {
        const [left, right] = [leftKey(pair[0]), rightKey(pair[1])];
        return [`${left}, ${right}`, { left, right, way, light: light(pair), strength: 1 }];
      }),
    );

/** The place and the size of a text that stands alone. */
export interface Spot {
  readonly at: Place;
  readonly size: number;
}

export const word = (
  { at, size }: Spot,
  text: string | readonly Part<Tone>[],
  tone: Tone,
  style: LabelStyle,
  anchor: WordPart["anchor"] = "start",
): WordPart => ({
  at,
  parts: typeof text === "string" ? [{ text, tone }] : text,
  style,
  size,
  anchor,
  strength: 1,
});

export const plateOf = (
  from: Place,
  to: Place,
  radius: number,
  tone: Tone,
  strength = 1,
): PlatePart => ({ from, to, radius, tone, light: tone === "empty" ? 0 : 1, strength });

/** The baseline of the name of a table and of the names of its columns, and their sizes. */
export interface NamesForm {
  readonly names: number;
  readonly heads: number;
  readonly nameSize: number;
  readonly headSize: number;
}

/** The name of a table, with the dot of its color, and the names of its columns. */
export function namesAt(
  side: "left" | "right",
  name: string,
  { columns }: Pick<Row<string>, "columns">,
  x: number,
  { names, heads, nameSize, headSize }: NamesForm,
): Parts<WordPart> {
  return {
    [`name ${side}`]: word(
      { at: [x + (columns[0]?.x ?? 0), names], size: nameSize },
      [{ text: name, tone: "text", dot: side }],
      "text",
      "name",
    ),
    ...Object.fromEntries(
      columns.map((column) => [
        `head ${side} ${column.name}`,
        word(
          { at: [x + column.x, heads], size: headSize },
          column.name,
          "muted",
          "data",
          column.anchor,
        ),
      ]),
    ),
  };
}

/** The places of the large number of a step, of the words below it, and of its note. */
export interface CountForm {
  readonly at: Place;
  readonly size: number;
  readonly words: Spot;
  readonly line: number;
  readonly notes: Spot;
  readonly noteLine: number;
}

/** A large number, the words below it, and a note. */
export function countOf(
  { at, size, words, line, notes, noteLine }: CountForm,
  key: string,
  number: number,
  texts: readonly string[],
  { tone = "text", note = [] }: { tone?: Tone; note?: readonly string[] } = {},
): Parts<WordPart> {
  return {
    [`${key} number ${number}`]: word({ at, size }, `${number}`, tone, "giant"),
    ...linesOf(`${key} word`, texts, words, line, "text", "name"),
    ...linesOf(`${key} note`, note, notes, noteLine, "text", "data"),
  };
}

/** Some lines of text, one below the other. */
export const linesOf = (
  key: string,
  texts: readonly string[],
  { at, size }: Spot,
  line: number,
  tone: Tone,
  style: LabelStyle,
): Parts<WordPart> =>
  Object.fromEntries(
    texts.map((text, i) => [
      `${key} ${text}`,
      word({ at: [at[0], at[1] + i * line], size }, text, tone, style),
    ]),
  );

/** The places of some choices, one below the other. */
export interface ChoicesForm {
  /** The upper left corner of the first one. */
  readonly at: Place;
  readonly size: readonly [width: number, height: number];
  readonly pitch: number;
  readonly text: number;
}

/** A choice that the person can click: its words, and its upper left and lower right corners. */
export interface Choice<Id extends string> {
  readonly id: Id;
  readonly words: string;
  readonly box: readonly [Place, Place];
}

export const choicesAt = <Id extends string>(
  { at: [x, y], size: [width, height], pitch }: ChoicesForm,
  words: readonly (readonly [Id, string])[],
): readonly Choice<Id>[] =>
  words.map(([id, text], i) => ({
    id,
    words: text,
    box: [
      [x, y + i * pitch],
      [x + width, y + i * pitch + height],
    ],
  }));

/** The surfaces and the words of the choices. The one that is chosen has the color of the memory. */
export function drawChoices<Id extends string>(
  key: string,
  choices: readonly Choice<Id>[],
  chosen: Id,
  text: number,
): Pick<Shot, "plates" | "words"> {
  const plate = ([from, to]: readonly [Place, Place], tone: Tone): PlatePart =>
    plateOf(from, to, (to[1] - from[1]) / 2, tone);
  return {
    plates: Object.fromEntries([
      ...choices.map(({ id, box }) => [`${key} ${id}`, plate(box, "empty")]),
      ...choices
        .filter(({ id }) => id === chosen)
        .map(({ id, box }) => [`${key} ${id}, chosen`, plate(box, "memory")]),
    ]),
    words: Object.fromEntries(
      choices.map(({ id, words, box: [from, to] }) => [
        `${key} ${id}`,
        word(
          { at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + HALF * text], size: text },
          words,
          "text",
          "value",
          "middle",
        ),
      ]),
    ),
  };
}

/** A large number that follows from the choices, and the words below it. A good number has the color of the answer. */
export const resultOf = (
  { count, words }: { readonly count: Spot; readonly words: Spot },
  key: string,
  number: number,
  text: string,
  isGood: boolean,
): Parts<WordPart> => ({
  [`${key} number ${number}`]: word(count, `${number}`, isGood ? "answer" : "text", "giant"),
  [`${key} word ${text}`]: word(words, text, "text", "name"),
});

/** The click areas of the choices. A click gives `param` the number of the choice, from 1. `chosen` 0: none. */
export const areasOf = <Id extends string>(
  param: string,
  choices: readonly Choice<Id>[],
  chosen: number,
  about: string,
): readonly Area[] =>
  choices.map(({ id, words, box: [[left, top], [right, bottom]] }, i) => ({
    key: `${param} ${id}`,
    corners: [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
    ],
    label: `${about}: ${words}`,
    pressed: chosen === i + 1,
    tabStop: true,
    set: { [param]: i + 1 },
  }));
