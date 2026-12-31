import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math";

/**
 * The token of each tone of the drawing. The keys have the color of the rows, and the signs the
 * color of the signs in the scene about the split of a page. Cream is only for the number of pages.
 * There, the ground of a page is plum. Here it is darker, because the parts of a page are quiet keys,
 * and quiet keys are not visible on plum.
 */
export const tones = {
  key: "sym-1",
  sign: "sym-2",
  answer: "sym-3",
  text: "fg",
  muted: "muted",
  page: "ghost",
} as const satisfies Record<Tone, ColorToken>;
