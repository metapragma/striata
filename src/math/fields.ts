/**
 * The picture of a record type: one row for each name of a field. A field that is there is a tile with its
 * type. A field that is absent is an empty place. All fields that nobody names are one tile over many rows.
 *
 * Pure: no graphics, no DOM.
 */
import { boxAt } from "./cards";
import { inkOn, type Label, type Paint, type Place, typeset } from "./drawing";
import type { Layer } from "./layers";
import { HALF_WORD, inMiddle } from "./parts";

/** The tones of a record type. `set`: a field that the type names. `kept`: all others. */
export type FieldTone = "set" | "kept" | "clash" | "empty" | "text" | "muted" | "dark";

type Size = readonly [width: number, height: number];
type Fields = Partial<Layer<FieldTone>>;

/** How round a tile is, for the height 1 of a row. A tile over many rows is as round as a tile in one row. */
const ROUND = 0.18;

const boxAround = (
  key: string,
  [x, y]: Place,
  [width, height]: Size,
  row: number,
  tone: FieldTone,
  how: { readonly light?: number; readonly strength: number },
) =>
  boxAt<FieldTone>(key, [x - width / 2, y - height / 2], [width, height], ROUND * row, tone, how);

/** A place for a field, from its middle. A place without a tile is an absent field. */
export const emptyPlace = (key: string, at: Place, size: Size, strength: number): Fields => ({
  surfaces: [boxAround(key, at, size, size[1], "empty", { light: 0, strength })],
});

/** The words of a tile, one on top of the other. Only one of them shows at a time. */
export type TileWords = readonly (readonly [words: string, size: number, strength: number])[];

/** A tile with words, from its middle. If it does not fit, it is bright. */
export function fieldTile(
  key: string,
  at: Place,
  size: Size,
  tone: "set" | "kept" | "clash",
  words: TileWords,
  {
    light = 1,
    strength = 1,
    clash = 0,
    row = size[1],
  }: {
    readonly light?: number;
    readonly strength?: number;
    readonly clash?: number;
    /** The height of one row, if the tile lies over many rows. */
    readonly row?: number;
  } = {},
): Fields {
  const ink = inkOn(Math.max(light, clash));
  return {
    surfaces: [
      boxAround(key, at, size, row, tone, { light, strength }),
      boxAround(`${key} clash`, at, size, row, "clash", { strength: strength * clash }),
    ],
    labels: words.map(([text, letters, seen]) =>
      inMiddle<FieldTone>(`${key} ${text}`, at, text, ink, letters, { strength: strength * seen }),
    ),
  };
}

/** Words at a place, with no tile. Each part has its own line. */
export const wordsAt = (
  key: string,
  [x, y]: Place,
  lines: readonly string[],
  size: number,
  tone: Paint<FieldTone>,
  strength: number,
): Fields => ({
  labels: lines.map((line, i) =>
    inMiddle<FieldTone>(
      `${key} ${line}`,
      [x, y + (i - (lines.length - 1) / 2) * 1.1 * size],
      line,
      tone,
      size,
      { strength },
    ),
  ),
});

/** The name of a row, from its right end and the middle of the row. */
export const rowName = (
  key: string,
  [x, y]: Place,
  name: string,
  tone: "set" | "kept" | "text",
  size: number,
  strength: number,
): Label<FieldTone> =>
  typeset<FieldTone>(`${key} name ${name}`, [x, y + HALF_WORD * size], name, tone, "note", {
    anchor: "end",
    size,
    strength,
  });
