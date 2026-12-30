/** The parts of a shot: the rows in the tables and in the boxes, the surfaces, the lines and the words. */
import type { LabelStyle, Part, Place } from "../../../math/drawing";
import {
  inTurn,
  type LinkPart,
  type Parts,
  type PlatePart,
  type RowPart,
  type Shot,
  type Tone,
  type Turn,
  type WordPart,
} from "../../../math/shots/shot";
import { edgesOfBoxes, type Form, plateOf, rowAt, type Spot } from "./form";
import {
  BOXES,
  boxesBy,
  leaving,
  type Pair,
  pairsOf,
  RULES,
  type RuleId,
  sizesOf,
  slotsOf,
} from "./rules";
import { FLIGHTS, flightKey, idOf, MEMORY, PILOTS, pilotKey } from "./tables";

export const PAIRS = pairsOf(PILOTS, FLIGHTS);
export const linkKey = ([i, j]: Pair): string => `${pilotKey(i)}, ${flightKey(j)}`;

export type NamedShot = readonly [name: string, shot: Shot];
export const NO_SHOT: Shot = { rows: {}, links: {}, plates: {}, words: {} };

export const withWords = (shot: Shot, ...words: readonly Parts<WordPart>[]): Shot => ({
  ...shot,
  words: Object.assign({}, shot.words, ...words),
});

/** The pairs of these pilots. */
export const pairsWith = (pilots: readonly string[]): readonly Pair[] =>
  PAIRS.filter(([i]) => pilots.includes(pilotKey(i)));

/** The flights are read one after the other, and the lines of these pairs come with their flights. */
export function reading(flights: readonly string[], pairs: readonly Pair[]): Parts<Turn> {
  const turns = inTurn(flights, [0, 1], 1.6);
  return {
    ...turns,
    ...Object.fromEntries(
      pairs.flatMap((pair) => {
        const turn = turns[flightKey(pair[1])];
        return turn === undefined ? [] : [[linkKey(pair), turn] as const];
      }),
    ),
  };
}

/** The rule for each table. */
export interface Rules {
  readonly pilots: RuleId;
  readonly flights: RuleId;
}
export const SAME: Rules = { pilots: "rest", flights: "rest" };
/** The flights are dealt out in turn. */
export const DEALT: Rules = { pilots: "rest", flights: "turn" };

/** The box of each row, and its place there. */
export const boxesOf = ({ pilots, flights }: Rules) => ({
  pilots: boxesBy(RULES[pilots], PILOTS),
  flights: boxesBy(RULES[flights], FLIGHTS),
});

/** The pairs that a join of box with box does not find with these rules. */
export function lostWith(rules: Rules): readonly Pair[] {
  const { pilots, flights } = boxesOf(rules);
  return leaving(PAIRS, pilots, flights);
}

/** A box is as high as the longer one of its two lists. */
export function edgesBy(form: Form, rules: Rules) {
  const { pilots, flights } = boxesOf(rules);
  const [left, right] = [sizesOf(pilots), sizesOf(flights)];
  return edgesOfBoxes(
    form,
    left.map((count, box) => Math.max(count, right[box] ?? 0)),
  );
}

type Lit = (key: string) => boolean;
export const ALL: Lit = () => true;
export const NOBODY: Lit = () => false;
export const only =
  (...keys: readonly string[]): Lit =>
  (key) =>
    keys.includes(key);
/** The rows with this id in the two tables. */
export const withId =
  (...ids: readonly number[]): Lit =>
  (key) =>
    ids.includes(idOf(key) ?? 0);

export interface RowsAt {
  readonly rules: Rules;
  /** These rows are in their box. The other rows are in their table. */
  readonly put: Lit;
  readonly lit: Lit;
  /** The table of pilots leaves room for the word "memory". */
  readonly besideWord?: boolean;
}

export const row = (start: Place, light: number): RowPart => ({
  start,
  light,
  strength: 1,
  up: 0,
  down: 0,
  words: 1,
});

/** The left end of the row of a table that has this place in its box. */
export function placeInBox(
  form: Form,
  rules: Rules,
  side: "pilots" | "flights",
  box: number,
  slot: number,
): Place {
  const [top] = edgesBy(form, rules)[box] ?? [0];
  return [form.boxes[side], rowAt(form, top + form.boxes.pad, slot)];
}

export function rowsAt(form: Form, { rules, put, lit, besideWord = false }: RowsAt) {
  const boxes = boxesOf(rules);
  const { table } = form;
  const side = (
    name: "pilots" | "flights",
    rows: readonly { readonly id: number }[],
    keyOf: (i: number) => string,
    x: number,
  ): [string, RowPart][] => {
    const slots = slotsOf(rows, boxes[name]);
    return rows.map((_, i) => {
      const key = keyOf(i);
      const start: Place = put(key)
        ? placeInBox(form, rules, name, boxes[name][i] ?? 0, slots[i] ?? 0)
        : [x, rowAt(form, table.top, i)];
      return [key, row(start, lit(key) ? 1 : 0)];
    });
  };
  return Object.fromEntries([
    ...side("pilots", PILOTS, pilotKey, besideWord ? table.pilotsBesideWord : table.pilots),
    ...side("flights", FLIGHTS, flightKey, table.flights),
  ]);
}

/** Lines between equal ids. `way` 0: the line is ready at its flight. */
export const linksOf = (
  pairs: readonly Pair[],
  { way = 1, light = () => 1 }: { way?: number; light?: (pair: Pair) => number } = {},
): Parts<LinkPart> =>
  Object.fromEntries(
    pairs.map((pair) => [
      linkKey(pair),
      {
        left: pilotKey(pair[0]),
        right: flightKey(pair[1]),
        way,
        light: light(pair),
        strength: 1,
      },
    ]),
  );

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

/** The names of a table and of its columns, above its rows or above the boxes. */
export function namesOf(
  form: Form,
  side: "pilots" | "flights",
  where: "table" | "beside word" | "boxes",
): Parts<WordPart> {
  const { table, boxes, look } = form;
  const [name, dot, { columns }] =
    side === "pilots"
      ? (["pilot", "left", look.left] as const)
      : (["flies", "right", look.right] as const);
  const x =
    where === "boxes"
      ? boxes[side]
      : side === "pilots" && where === "beside word"
        ? table.pilotsBesideWord
        : table[side];
  const { names, heads } = where === "boxes" ? boxes : table;
  const [first] = columns;
  return {
    [side]: word(
      { at: [x + (first?.x ?? 0), names], size: form.nameSize },
      [{ text: name, tone: "text", dot }],
      "text",
      "name",
    ),
    ...Object.fromEntries(
      columns.map((column) => [
        `${side} ${column.name}`,
        word(
          { at: [x + column.x, heads], size: form.headSize },
          column.name,
          "muted",
          "data",
          column.anchor,
        ),
      ]),
    ),
  };
}

/** The name above the sums, where the pilots were. */
export function sumNames(form: Form): Parts<WordPart> {
  const { boxes, look } = form;
  const [id] = look.right.columns;
  const x = boxes.pilots + (id?.x ?? 0);
  return {
    sums: word({ at: [x, boxes.names], size: form.nameSize }, "sum", "text", "name"),
    "sums id": word({ at: [x, boxes.heads], size: form.headSize }, "id", "muted", "data"),
  };
}

/** The rule, in the room for the lines, on the height of the names of the columns. */
export function ruleWord(form: Form, text: string): Parts<WordPart> {
  const { boxes, look, headSize } = form;
  const middle = (boxes.pilots + look.left.width + boxes.flights) / 2;
  return {
    [`rule ${text}`]: word(
      { at: [middle, boxes.heads], size: headSize },
      text,
      "text",
      "data",
      "middle",
    ),
  };
}

/** The boxes, with their numbers. The number of a box that the scene talks about is bright. */
export function boxPlates(form: Form, rules: Rules): Parts<PlatePart> {
  const { left, right, radius } = form.boxes;
  return Object.fromEntries(
    edgesBy(form, rules).map(([top, bottom], box) => [
      `box ${box}`,
      plateOf([left, top], [right, bottom], radius, "empty"),
    ]),
  );
}

export function boxNumbers(
  form: Form,
  rules: Rules,
  { name = "box", bright = null }: { name?: string; bright?: number | null } = {},
): Parts<WordPart> {
  const { label, labelSize, heads } = form.boxes;
  return {
    [name]: word({ at: [label, heads], size: form.headSize }, name, "muted", "data", "middle"),
    ...Object.fromEntries(
      edgesBy(form, rules).map(([top], box) => [
        // Two keys: the color of a word does not go from one tone to another one.
        `number ${box}${box === bright ? ", bright" : ""}`,
        word(
          // On the middle of the pilots of the box: each box has two, so the memory covers the number too.
          {
            at: [label, rowAt(form, top + form.boxes.pad, (MEMORY - 1) / 2) + 0.33 * labelSize],
            size: labelSize,
          },
          `${box}`,
          bright === null || box === bright ? "text" : "muted",
          "count",
          "middle",
        ),
      ]),
    ),
  };
}

/** All that stays in the picture while the rows are in the boxes. */
export function inBoxes(
  form: Form,
  rules: Rules,
  { rule = `id mod ${BOXES}`, name = "box" }: { rule?: string; name?: string } = {},
): Shot {
  return {
    ...NO_SHOT,
    plates: boxPlates(form, rules),
    rows: rowsAt(form, { rules, put: ALL, lit: ALL }),
    words: {
      ...namesOf(form, "pilots", "boxes"),
      ...namesOf(form, "flights", "boxes"),
      ...boxNumbers(form, rules, { name }),
      ...(rule === "" ? {} : ruleWord(form, rule)),
    },
  };
}

/** The memory: a surface with room for two pilots, and the word beside them. */
export function memoryAt(
  form: Form,
  where: { readonly load: number } | { readonly box: number; readonly rules: Rules },
): { readonly plates: Parts<PlatePart>; readonly words: Parts<WordPart> } {
  const { memory, table, look, boxes } = form;
  const inTable = "load" in where;
  const [x, y] = inTable
    ? [table.pilotsBesideWord, rowAt(form, table.top, where.load * MEMORY)]
    : placeInBox(form, where.rules, "pilots", where.box, 0);
  const [top, bottom] = [
    y - look.left.height / 2 - memory.rim,
    y + (MEMORY - 1) * form.pitch + look.left.height / 2 + memory.rim,
  ];
  const hasWord = inTable || memory.besideBox;
  const left = hasWord ? memory.left : boxes.left;
  return {
    plates: {
      memory: plateOf(
        [left, top],
        [x + look.left.width + memory.rim, bottom],
        look.left.radius + memory.rim,
        "memory",
      ),
    },
    words: hasWord
      ? {
          memory: word(
            { at: [table.pilots, (top + bottom) / 2 + 0.24 * memory.size], size: memory.size },
            "memory",
            "text",
            "value",
          ),
        }
      : {},
  };
}

export const LINES_LEAVE = ["lines leave", "their box"];
export const flightsIn = (count: number): string => (count === 1 ? "1 flight" : `${count} flights`);

/** A large number, the words below it, and a note. */
export function countOf(
  form: Form,
  key: string,
  number: number,
  words: readonly string[],
  { tone = "text", notes = [] }: { tone?: Tone; notes?: readonly string[] } = {},
): Parts<WordPart> {
  const { count } = form;
  const lines = (name: string, texts: readonly string[], { at, size }: Spot, line: number) =>
    texts.map((text, i): [string, WordPart] => [
      `${key} ${name} ${text}`,
      word(
        { at: [at[0], at[1] + i * line], size },
        text,
        name === "word" ? "text" : "muted",
        name === "word" ? "name" : "data",
      ),
    ]);
  return {
    [`${key} number ${number}`]: word(count, `${number}`, tone, "giant"),
    ...Object.fromEntries([
      ...lines("word", words, count.words, count.line),
      ...lines("note", notes, count.notes, count.noteLine),
    ]),
  };
}

/** The rows of each table that are in one box. */
export const keysIn = (rules: Rules, side: "pilots" | "flights", box: number): readonly string[] =>
  boxesOf(rules)
    [side].map((own, i) => (own === box ? (side === "pilots" ? pilotKey(i) : flightKey(i)) : null))
    .filter((key) => key !== null);
