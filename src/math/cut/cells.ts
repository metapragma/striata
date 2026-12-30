/**
 * Rows in which each cell has its own light, and in which the cells of one column
 * can melt into one high cell while the other columns stay apart.
 */
import type { Label, Place, Surface } from "../drawing";
import { mix, smooth, within } from "../motion";
import { cutOut } from "../outline";
import { type Corners, cells, cornersOf, type Row, rowOutline } from "../table";
import { cellOf, middleOf, mixSpans, PAD, type Span } from "./form";
import type { Side, Tone } from "./rows";
import type { Word } from "./words";

export interface CellRow<Name extends string> {
  readonly key: string;
  readonly span: Span;
  readonly words: Readonly<Record<Name, Word>>;
  readonly light: Readonly<Record<Name, number>>;
  readonly strength: number;
}

/** Two parts of a surface lie a little on each other, so that no thin line of the ground is between them. */
const OVERLAP = 0.3;

/**
 * The cells of some rows that stand below each other. `meltOf` tells for each
 * column how far its cells are on their way to one cell, from 0 to 1. The other
 * side of the table is at `side`: there, the rows have upright ends.
 */
export function drawCells<Name extends string>(
  rows: readonly CellRow<Name>[],
  row: Row<Name>,
  left: number,
  side: Side,
  meltOf: (column: Name) => number = () => 0,
  pad = PAD,
): { readonly surfaces: readonly Surface<Tone>[]; readonly labels: readonly Label<Tone>[] } {
  const count = rows.length;
  const all: Span = [rows[0]?.span[0] ?? 0, rows.at(-1)?.span[1] ?? 0];
  const share = (all[1] - all[0]) / count;
  const straight = side === "pilot" ? "right" : "left";
  const outlineOf = ([upper, lower]: Span, corners?: Corners): readonly Place[] =>
    rowOutline([left, (upper + lower) / 2], { ...row, height: lower - upper }, straight, corners);

  // First the space between the cells closes, and then the word goes to the middle. So no edge crosses a word.
  const closedOf = (column: Name): number => within(meltOf(column), 0, 0.5);
  const placeOf = (i: number, closed: number): Span =>
    mixSpans(rows[i]?.span ?? all, [all[0] + i * share, all[0] + (i + 1) * share], closed);

  // Cells beside each other with the same light are one surface, so no edge shows between them.
  const isLike = (a: Name, b: Name): boolean =>
    meltOf(a) === meltOf(b) && rows.every(({ light }) => light[a] === light[b]);
  const runs = row.columns.reduce<Name[][]>((found, { name }) => {
    const run = found.at(-1);
    const before = run?.at(-1);
    if (run !== undefined && before !== undefined && isLike(before, name)) {
      run.push(name);
    } else {
      found.push([name]);
    }
    return found;
  }, []);
  const surfaces = runs.flatMap((run, r) => {
    const [first, last] = [run[0], run.at(-1)];
    if (first === undefined || last === undefined) {
      return [];
    }
    const closed = closedOf(first);
    // If the next cell has melted less, or more, this cell would show in the space between the rows there.
    const next = runs[r + 1]?.[0];
    const over = next !== undefined && closedOf(next) === closed ? OVERLAP : 0;
    const [start, end] = [cellOf(row, first, left, pad)[0], cellOf(row, last, left, pad)[1] + over];
    return rows.map(({ key, light, strength }, i): Surface<Tone> => {
      const place = placeOf(i, closed);
      const [upper, lower] = place;
      const outline = outlineOf(
        [upper, lower + (i === count - 1 ? 0 : OVERLAP * closed)],
        cornersOf(i, count, closed),
      );
      return {
        key: `${key}-${first}`,
        outline: cutOut(outline, start, end),
        // The light lies on the whole row, and on the high cell when the cells have melted.
        whole: outlineOf(mixSpans(place, all, closed)),
        tone: side,
        light: light[first],
        strength,
      };
    });
  });

  const labels = row.columns.flatMap((column) => {
    const melt = meltOf(column.name);
    const moved = smooth(within(melt, 0.45, 1));
    return rows.flatMap(({ key, words, light, strength }, i) => {
      // Only the word of the first row stays. The other rows say the same.
      const stays = i === 0 ? 1 : 1 - smooth(within(melt, 0.15, 0.5));
      const word = words[column.name];
      const middle = middleOf(placeOf(i, closedOf(column.name)));
      return cells(
        key,
        [column],
        { [column.name]: word.text } as Record<Name, string>,
        [left, mix(middle, middleOf(all), moved)],
        light[column.name],
      ).map((label) => ({
        ...label,
        strength: label.strength * stays * word.strength * strength,
      }));
    });
  });
  return { surfaces, labels };
}
