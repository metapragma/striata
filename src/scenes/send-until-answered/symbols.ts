import type { ColorToken } from "../../design/tokens";
import type { Tone } from "./math/tones";

/** The token of each tone of the drawing. Only the right sum is cream: it is the answer. */
export const tones = {
  money: "sym-1",
  number: "sym-2",
  bank: "ghost",
  group: "region",
  cover: "region",
  answer: "sym-3",
  text: "fg",
  dark: "dark",
} as const satisfies Record<Tone, ColorToken>;
