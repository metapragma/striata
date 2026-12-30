/**
 * The parts of a picture in which a table is cut: rows that melt into one row,
 * or one row that becomes some rows, and the names of the parts.
 */
import { type Blend, edgesOf, type Label, type Place, type Surface, typeset } from "../drawing";
import { mix, smooth, smoother, within } from "../motion";
import { type Column, type Corners, cells, cornersOf, type Row, rowOutline } from "../table";
import { middleOf, mixSpans, type Span } from "./form";
import type { AnyColumn } from "./table";

/** What a color means in a picture of the cut table. */
export type Tone = "pilot" | "flight" | "answer" | "text" | "dark" | "muted" | "ground" | "empty";

/** One of the two parts. Each of them has its color. */
export type Side = "pilot" | "flight";

export const text = typeset<Tone>;

export const blend = (from: Tone, to: Tone, k: number): Blend<Tone> => ({ from, to, k });

/** The steps of a cut. Each of them goes from 0 to 1. */
export interface Cut {
  /** Equal pilots beside each other melt into one high row. */
  readonly melt: number;
  /** The flights get a copy of the column at the cut. The pilots keep theirs. */
  readonly own: number;
  /** The two parts go to their sides, and each pilot gets a row of the usual height. */
  readonly apart: number;
}

/** The three steps of a cut, one after the other: `progress` goes from 0 to 3. */
export const cutAt = (progress: number): Cut => ({
  melt: smoother(within(progress, 0, 1)),
  own: smoother(within(progress, 1, 2)),
  apart: smoother(within(progress, 2, 3)),
});

/** Rows with the same words, on their way to one row. */
export interface Block<Name extends string> {
  readonly key: string;
  /** The rows from the top to the bottom: the place, the words and the light of each. */
  readonly rows: readonly {
    readonly span: Span;
    readonly words: Readonly<Record<Name, string | number>>;
    readonly light: number;
  }[];
  /** The place of the one row. */
  readonly one: Span;
  /** From 0 (some rows) to 1 (one row). */
  readonly melt: number;
}

/** Two parts of a surface lie a little on each other, so that no thin line of the ground is between them. */
const OVERLAP = 0.3;

/** The surfaces and the words of a block. `strengthOf` is the strength of a word, for each row and each column. */
export function drawBlock<Name extends string>(
  { key, rows, one, melt }: Block<Name>,
  row: Row<Name>,
  left: number,
  side: Side,
  strengthOf: (index: number, column: Name) => number = () => 1,
): { readonly surfaces: readonly Surface<Tone>[]; readonly labels: readonly Label<Tone>[] } {
  const count = rows.length;
  const spans = rows.map(({ span }) => span);
  const all: Span = [spans[0]?.[0] ?? one[0], spans.at(-1)?.[1] ?? one[1]];
  // All rows together go to the place of the one row.
  const now = mixSpans(all, one, melt);
  const scale = (now[1] - now[0]) / (all[1] - all[0]);
  const placed = (y: number): number => now[0] + (y - all[0]) * scale;
  const share = (now[1] - now[0]) / count;
  const straight = side === "pilot" ? "right" : "left";
  const outlineOf = ([upper, lower]: Span, corners?: Corners): readonly Place[] =>
    rowOutline([left, (upper + lower) / 2], { ...row, height: lower - upper }, straight, corners);
  // First the space between the rows closes, and then the words go to the middle. So no edge crosses a word.
  const closed = within(melt, 0, 0.5);
  const moved = smooth(within(melt, 0.45, 1));
  const places = spans.map(
    (span, i): Span =>
      mixSpans(
        [placed(span[0]), placed(span[1])],
        [now[0] + i * share, now[0] + (i + 1) * share],
        closed,
      ),
  );
  const surfaces = rows.map(({ light }, i): Surface<Tone> => {
    const place = places[i] ?? now;
    const [upper, lower] = place;
    return {
      key: `${key}-${i}`,
      outline: outlineOf(
        [upper, lower + (i === count - 1 ? 0 : OVERLAP * closed)],
        cornersOf(i, count, closed),
      ),
      // The light lies on the one row when the rows have melted, so no edge shows inside of it.
      whole: outlineOf(mixSpans(place, now, closed)),
      tone: side,
      light,
      strength: 1,
    };
  });
  const labels = rows.flatMap(({ words, light }, i) => {
    // Only the words of the first row stay. The other rows say the same.
    const stays = i === 0 ? 1 : 1 - smooth(within(melt, 0.15, 0.5));
    const at: Place = [left, mix(middleOf(places[i] ?? now), middleOf(now), moved)];
    return cells(`${key}-${i}`, row.columns, words, at, light).map((word, c) => {
      const column = row.columns[c];
      const strength = column === undefined ? 1 : strengthOf(i, column.name);
      return { ...word, strength: word.strength * stays * strength };
    });
  });
  return { surfaces, labels };
}

/** One row that is not a part of a block. */
export const oneRow = <Name extends string>(
  key: string,
  span: Span,
  words: Readonly<Record<Name, string | number>>,
  light: number,
): Block<Name> => ({ key, rows: [{ span, words, light }], one: span, melt: 0 });

/** A word on its way from the pilots to its flight. It stays at the height of the flight. */
export interface Way {
  readonly key: string;
  readonly word: string | number;
  /** The place of the first letter: in the pilots, in the flights, and the middle of the height of the flight. */
  readonly from: number;
  readonly to: number;
  readonly y: number;
  readonly light: number;
}

/**
 * The flights get a copy of the column at the cut: each word comes out of this
 * column of the pilots and goes to its flight. It shows when it is beside the word that it
 * comes from. When the words are there, they are a part of the flights.
 */
export const keysOnWay = (
  column: Column<AnyColumn>,
  ways: readonly Way[],
  own: number,
): readonly Label<Tone>[] =>
  own <= 0 || own >= 1
    ? []
    : ways.flatMap(({ key, word, from, to, y, light }) =>
        cells(
          key,
          [{ ...column, x: 0 }],
          { [column.name]: word } as Record<AnyColumn, string | number>,
          [mix(from, to, own), y],
          light,
        ).map((copy) => {
          const [left, right] = edgesOf(copy);
          // The part of the way after which the two words do not touch. On a very short way, it is near the end.
          const clear = to > from ? Math.min((right - left) / (to - from), 0.9) : 0.9;
          return {
            ...copy,
            strength: copy.strength * smooth(within(own, 0.95 * clear, mix(clear, 1, 0.6))),
          };
        }),
      );
