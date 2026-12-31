/** The parts of a shot: the rows of the two lists, the memory, the lines, the names and the comparison. */
import type { Place } from "../../../math/drawing";
import {
  type Lit,
  linksBetween,
  NO_SHOT,
  namesAt,
  plateOf,
  row,
  word,
} from "../../../math/shots/parts";
import type { Parts, PlatePart, RowPart, Shot, WordPart } from "../../../math/shots/shot";
import type { Form } from "./form";
import { IDS, KEYS, leftKey, rightKey, SIDES, type Side } from "./tables";
import { type Pair, pairsOf, type Stop } from "./walk";

export const PAIRS = pairsOf(IDS.left, IDS.right);

/** The order of the rows of a table, and the middle of the height of the row at each place. */
interface Table {
  readonly order: readonly number[];
  readonly heightAt: (place: number) => number;
}
type Tables = Readonly<Record<Side, Table>>;

const SORTED: Readonly<Record<Side, readonly number[]>> = {
  left: IDS.left.map((_, i) => i),
  right: IDS.right.map((_, j) => j),
};

/** Both tables before and after the walk. */
export function atRest(form: Form, order: Record<Side, readonly number[]> = SORTED): Tables {
  const heightAt = (place: number): number => heightAtRest(form, place);
  return { left: { order: order.left, heightAt }, right: { order: order.right, heightAt } };
}
export const heightAtRest = ({ top, look }: Form, place: number): number =>
  top + look.left.height / 2 + place * look.pitch;

/**
 * The table whose rows from `from` up to `to` are in the memory. The rows that it has
 * read are above the memory, and the rows that come later are below it.
 */
const passing = ({ look, memory }: Form, side: Side, from: number, to: number): Table => ({
  order: SORTED[side],
  heightAt: (place) =>
    memory.y +
    (place - from) * look.pitch +
    (place < from ? -memory.apart : place < to ? 0 : memory.apart),
});

export function rowsOf(form: Form, tables: Tables, lit: Lit): Parts<RowPart> {
  return Object.fromEntries(
    SIDES.flatMap((side) =>
      KEYS[side].map((key, i): [string, RowPart] => {
        const { heightAt, order } = tables[side];
        const start: Place = [form.x[side], heightAt(order.indexOf(i))];
        return [key, row(start, lit(key) ? 1 : 0)];
      }),
    ),
  );
}

/** The names of a table go with the table. */
export function namesOf(form: Form, tables: Tables): Parts<WordPart> {
  const { look, x, namesUp, headsUp } = form;
  const at = (side: Side, name: string): Parts<WordPart> => {
    const top = tables[side].heightAt(0) - look[side].height / 2;
    const heights = { names: top - namesUp, heads: top - headsUp };
    return namesAt(side, name, look[side], x[side], { ...form, ...heights });
  };
  return { ...at("left", "speaks"), ...at("right", "flies") };
}

/** Lines between equal ids. */
export const linksOf = linksBetween(leftKey, rightKey);

/** Is a row in one of these pairs? */
export function inPairs(pairs: readonly Pair[]): Lit {
  const keys = new Set(pairs.flatMap(([i, j]) => [leftKey(i), rightKey(j)]));
  return (key) => keys.has(key);
}

/** The middle of the room between the two tables. */
export const middleOf = ({ x, look }: Form): number => (x.left + look.left.width + x.right) / 2;

/** The memory holds one row of the left table, and the rows of the right table that the walk keeps. */
function memoryOf(form: Form, rows: number): Pick<Shot, "plates" | "words"> {
  const { memory, look, x } = form;
  const [top, bottom] = [
    memory.y - look.left.height / 2 - memory.rim,
    memory.y + look.left.height / 2 + memory.rim,
  ];
  const right = x.right + look.right.width + memory.rim;
  const surface = (left: number, lower: number): PlatePart =>
    plateOf([left, top], [right, lower], look.left.radius + memory.rim, "memory");
  return {
    plates: {
      "memory, kept": surface(x.right - memory.rim, bottom + (rows - 1) * look.pitch),
      memory: surface(memory.left, bottom),
    },
    words: {
      memory: word(
        { at: [memory.word, memory.y + 0.24 * memory.size], size: memory.size },
        "memory",
        "text",
        "value",
      ),
    },
  };
}

/** A moment of the walk. */
export interface Front extends Pick<Stop, "at"> {
  /** The place after the last flight that is in the memory. */
  readonly kept: number;
  /** The pairs that the walk has found, and the pairs whose lines come next. */
  readonly found: readonly Pair[];
  readonly next?: readonly Pair[];
  readonly sign?: "<" | ">";
}

/** The two lists, with the row of each one that is in the memory now. */
export function walkShot(form: Form, { at, kept, found, next = [], sign }: Front): Shot {
  const [i, j] = at;
  const tables = { left: passing(form, "left", i, i + 1), right: passing(form, "right", j, kept) };
  const inMemory = ([a, b]: Pair): boolean => a === i && b >= j && b < kept;
  const lit = new Set([
    leftKey(i),
    ...KEYS.right.slice(j, kept),
    // A row that has a partner is a finished part of the result.
    ...found.flatMap(([a, b]) => [leftKey(a), rightKey(b)]),
  ]);
  const { plates, words } = memoryOf(form, Math.max(1, kept - j));
  return {
    ...NO_SHOT,
    plates,
    rows: rowsOf(form, tables, (key) => lit.has(key)),
    links: {
      ...linksOf(found, { light: (pair) => (inMemory(pair) ? 1 : 0) }),
      ...linksOf(next, { way: 0 }),
    },
    words: {
      ...namesOf(form, tables),
      ...words,
      ...(sign === undefined
        ? {}
        : {
            [`sign ${sign}`]: word(
              { at: [middleOf(form), form.memory.y + 0.3 * form.sign], size: form.sign },
              sign,
              "text",
              "big",
              "middle",
            ),
          }),
    },
  };
}
