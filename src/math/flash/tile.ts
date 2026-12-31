/**
 * A word with its address, in a page of an SSD or on its way to a page.
 *
 * Pure: no graphics, no DOM.
 */
import { boxAt, cornersOf } from "../cards";
import {
  inkOn,
  type Label,
  type Paint,
  type Place,
  type Plate,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../drawing";

export type Size = readonly [width: number, height: number];

/** A text in a tile: the place of its baseline from the upper left corner of the tile. */
export interface Spot {
  readonly at: Place;
  readonly size: number;
}

export interface TileForm {
  /** A page, and a word that is on its way to a page. */
  readonly page: { readonly size: Size; readonly letter: Spot; readonly word: Spot };
  /** The dark ground below a word is larger than the word, by this on each side. */
  readonly around: number;
  readonly radius: number;
}

export interface Parts<Tone extends string> {
  /** A dark ground below a word that is on its way. It makes an edge between this word and the words below. */
  readonly plates: readonly Plate[];
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

/** Many words as one part, without the words that do not show. */
export function together<Tone extends string>(parts: readonly Parts<Tone>[]): Parts<Tone> {
  const clear = parts.filter(({ surfaces }) => visible(surfaces).length > 0);
  return {
    plates: clear.flatMap(({ plates }) => plates),
    surfaces: visible(clear.flatMap(({ surfaces }) => surfaces)),
    labels: visible(clear.flatMap(({ labels }) => labels)),
  };
}

/** How a word shows: `light` is 0 for an old word, and `words` is how well its text shows. */
export interface Look<Tone extends string> {
  readonly tone: Tone;
  readonly light?: number;
  readonly strength?: number;
  readonly words?: number;
  /** 1: the scene talks about the address, so the word is quiet. */
  readonly letter?: number;
  /** Another tone over the first one, and how much of it is there. */
  readonly over?: { readonly tone: Tone; readonly k: number };
}

/** A tile from its upper left corner. */
export function wordTile<Tone extends string>(
  { page: { size, letter: small, word: large }, around: out, radius }: TileForm,
  key: string,
  at: Place,
  [address, word]: readonly [address: string, word: string],
  { tone, light = 1, strength = 1, words = 1, letter = 0, over }: Look<Tone>,
): Parts<Tone | "dark" | "text" | "muted"> {
  type Any = Tone | "dark" | "text" | "muted";
  const ink = inkOn(light);
  const quiet: Paint<Any> =
    ink === "text" && letter > 0 ? { from: ink, to: "muted", k: letter } : ink;
  return {
    // While the word is still coming softly, the ground must not hide what is below it.
    plates:
      strength === 1
        ? [
            {
              key: `plate ${key}`,
              corners: cornersOf(shifted(at, -out, -out), [size[0] + 2 * out, size[1] + 2 * out]),
            },
          ]
        : [],
    surfaces: [
      boxAt<Any>(key, at, size, radius, tone, { light, strength }),
      ...(over === undefined
        ? []
        : [
            boxAt<Any>(`${key} over`, at, size, radius, over.tone, {
              light,
              strength: strength * over.k,
            }),
          ]),
    ],
    labels: [
      typeset<Any>(`${key} address`, shifted(at, ...small.at), address, ink, "value", {
        size: small.size,
        anchor: "start",
        strength,
      }),
      typeset<Any>(`${key} word`, shifted(at, ...large.at), word, quiet, "value", {
        size: large.size,
        strength: strength * words,
      }),
    ],
  };
}
