import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/** The token of each tone of the drawing: an order is coral, and a product is celadon. */
export const tones = {
  order: "sym-1",
  product: "sym-2",
  answer: "sym-3",
  empty: "ghost",
  text: "fg",
  muted: "muted",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
