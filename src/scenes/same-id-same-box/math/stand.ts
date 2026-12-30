/** The parts of a shot: the rows in the tables and in the boxes, the surfaces, the lines and the words. */
import type { Place } from "../../../math/drawing";
import {
  ALL,
  countOf,
  type Lit,
  type NamedShot,
  NO_SHOT,
  namesAt,
  plateOf,
  row,
  word,
} from "../../../math/shots/parts";
import {
  inTurn,
  type LinkPart,
  type Parts,
  type PlatePart,
  type RowPart,
  type Shot,
  type Turn,
  type WordPart,
} from "../../../math/shots/shot";
import { edgesOfBoxes, type Form, rowAt } from "./form";
import {
  BOXES,
  boxesBy,
  leaving,
  type Pair,
  pairsOf,
  RULE_WORDS,
  RULES,
  type RuleId,
  sizesOf,
  slotsOf,
  WITH_BOXES,
} from "./rules";
import {
  FLIGHT_KEYS,
  FLIGHTS,
  flightKey,
  idOf,
  MEMORY,
  PILOT_KEYS,
  PILOTS,
  pilotKey,
} from "./tables";

export type { NamedShot };

export const PAIRS = pairsOf(PILOTS, FLIGHTS);
export const linkKey = ([i, j]: Pair): string => `${pilotKey(i)}, ${flightKey(j)}`;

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

/** The box of each row of the two tables. */
export interface Stand {
  readonly pilots: readonly number[];
  readonly flights: readonly number[];
  /** The room in each box, in rows. Without it, a box is as high as the longer one of its two lists. */
  readonly room?: readonly number[];
}

/** The rule for each table. */
export interface Rules {
  readonly pilots: RuleId;
  readonly flights: RuleId;
}
export const standBy = ({ pilots, flights }: Rules): Stand => ({
  pilots: boxesBy(RULES[pilots], PILOTS),
  flights: boxesBy(RULES[flights], FLIGHTS),
});
export const SAME = standBy({ pilots: "rest", flights: "rest" });
/** The flights are dealt out in turn. */
export const DEALT = standBy({ pilots: "rest", flights: "turn" });

/** The pairs that a join of box with box does not find. */
export const lostIn = ({ pilots, flights }: Stand): readonly Pair[] =>
  leaving(PAIRS, pilots, flights);

function roomIn({ pilots, flights, room }: Stand): readonly number[] {
  const right = sizesOf(flights);
  return room ?? sizesOf(pilots).map((count, box) => Math.max(count, right[box] ?? 0));
}

/** The same boxes, but all of the same height, so that the empty boxes do not tell how many rows come. */
export function level(stand: Stand): Stand {
  const all = roomIn(stand).reduce((sum, rows) => sum + rows, 0);
  return { ...stand, room: Array.from({ length: BOXES }, () => all / BOXES) };
}

/** The rows with this id in the two tables. */
export const withId =
  (...ids: readonly number[]): Lit =>
  (key) =>
    ids.includes(idOf(key) ?? 0);

export interface RowsAt {
  readonly stand: Stand;
  /** These rows are in their box. The other rows are in their table. */
  readonly put: Lit;
  readonly lit: Lit;
  /** The table of pilots leaves room for the word "memory". */
  readonly besideWord?: boolean;
}

/** The left end of the row of a table that has this place in its box. */
export function placeInBox(
  form: Form,
  stand: Stand,
  side: "pilots" | "flights",
  box: number,
  slot: number,
): Place {
  const [top] = edgesOfBoxes(form, roomIn(stand))[box] ?? [0];
  return [form.boxes[side], rowAt(form, top + form.boxes.pad, slot)];
}

export function rowsAt(form: Form, { stand, put, lit, besideWord = false }: RowsAt) {
  const { table } = form;
  const side = (
    name: "pilots" | "flights",
    rows: readonly { readonly id: number }[],
    keyOf: (i: number) => string,
    x: number,
  ): [string, RowPart][] => {
    const slots = slotsOf(rows, stand[name]);
    return rows.map((_, i) => {
      const key = keyOf(i);
      const start: Place = put(key)
        ? placeInBox(form, stand, name, stand[name][i] ?? 0, slots[i] ?? 0)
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

/**
 * The names of a table and of its columns, above its rows or above the boxes. They do
 * not move to the boxes, because they would cross other words. They go out and come back.
 */
export function namesOf(
  form: Form,
  side: "pilots" | "flights",
  where: "table" | "beside word" | "boxes",
): Parts<WordPart> {
  const { table, boxes, look } = form;
  const at = where === "boxes" ? boxes : table;
  const x = side === "pilots" && where === "beside word" ? table.pilotsBesideWord : at[side];
  const names =
    side === "pilots"
      ? namesAt("left", "pilot", look.left, x, { ...form, ...at })
      : namesAt("right", "flies", look.right, x, { ...form, ...at });
  return where === "boxes"
    ? Object.fromEntries(Object.entries(names).map(([key, text]) => [`${key}${ON_BOXES}`, text]))
    : names;
}
export const ON_BOXES = ", on the boxes";

/** The names of the flights go to the boxes when most of the flights are there. */
export const namesLate = (form: Form): Parts<Turn> =>
  Object.fromEntries(
    (["table", "boxes"] as const)
      .flatMap((where) => Object.keys(namesOf(form, "flights", where)))
      .map((key) => [key, [0.6, 1] as const]),
  );

/** The name above the totals of the ids, where the pilots were. */
export function totalNames(form: Form): Parts<WordPart> {
  const { boxes, look } = form;
  const [id] = look.right.columns;
  const x = boxes.pilots + (id?.x ?? 0);
  return {
    totals: word({ at: [x, boxes.names], size: form.nameSize }, "total", "text", "name"),
    "totals id": word({ at: [x, boxes.heads], size: form.headSize }, "id", "muted", "data"),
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

export function boxPlates(form: Form, stand: Stand): Parts<PlatePart> {
  const { left, right, radius } = form.boxes;
  return Object.fromEntries(
    edgesOfBoxes(form, roomIn(stand)).map(([top, bottom], box) => [
      `box ${box}`,
      plateOf([left, top], [right, bottom], radius, "empty"),
    ]),
  );
}

/** The strength of the number of a box while the scene talks about another box. */
const OTHER_BOX = 0.55;

/** The numbers of the boxes. The number of the box that the scene talks about is bright. */
export function boxNumbers(
  form: Form,
  stand: Stand,
  { name = "box", bright = null }: { name?: string; bright?: number | null } = {},
): Parts<WordPart> {
  const { label, labelSize, heads } = form.boxes;
  return {
    [name]: word({ at: [label, heads], size: form.headSize }, name, "muted", "data", "middle"),
    ...Object.fromEntries(
      edgesOfBoxes(form, roomIn(stand)).map(([top], box) => {
        // On the middle of the pilots of the box: each box has two, so the memory covers the number too.
        const y = rowAt(form, top + form.boxes.pad, (MEMORY - 1) / 2) + 0.33 * labelSize;
        const text = word({ at: [label, y], size: labelSize }, `${box}`, "text", "count", "middle");
        return [
          `number ${box}`,
          { ...text, strength: bright === null || box === bright ? 1 : OTHER_BOX },
        ];
      }),
    ),
  };
}

/** All that stays in the picture while the rows are in the boxes. */
export function inBoxes(
  form: Form,
  stand: Stand,
  { rule = RULE_WORDS.rest, name = "box" }: { rule?: string; name?: string } = {},
): Shot {
  return {
    ...NO_SHOT,
    plates: boxPlates(form, stand),
    rows: rowsAt(form, { stand, put: ALL, lit: ALL }),
    words: {
      ...namesOf(form, "pilots", "boxes"),
      ...namesOf(form, "flights", "boxes"),
      ...boxNumbers(form, stand, { name }),
      ...(rule === "" ? {} : ruleWord(form, rule)),
    },
  };
}

/** The memory: a surface with room for two pilots, and the word beside them. */
export function memoryAt(
  form: Form,
  where: { readonly load: number } | { readonly box: number; readonly stand: Stand },
): { readonly plates: Parts<PlatePart>; readonly words: Parts<WordPart> } {
  const { memory, table, look, boxes } = form;
  const inTable = "load" in where;
  const [x, y] = inTable
    ? [table.pilotsBesideWord, rowAt(form, table.top, where.load * MEMORY)]
    : placeInBox(form, where.stand, "pilots", where.box, 0);
  const [top, bottom] = [
    y - look.left.height / 2 - memory.rim,
    y + (MEMORY - 1) * look.pitch + look.left.height / 2 + memory.rim,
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

/** How many times each flight was read until now. It is written to a box one time. */
export const readsOf = (form: Form, count: number, note: readonly string[] = []): Parts<WordPart> =>
  countOf(
    form.count,
    "reads",
    count,
    [count === 1 ? "read per flight," : "reads per flight,", `and ${WITH_BOXES.writes} write`],
    { note },
  );
export const flightsIn = (count: number): string => (count === 1 ? "1 flight" : `${count} flights`);

/** The rows of each table that are in one box. */
export const keysIn = (stand: Stand, side: "pilots" | "flights", box: number): readonly string[] =>
  (side === "pilots" ? PILOT_KEYS : FLIGHT_KEYS).filter((_, i) => stand[side][i] === box);
