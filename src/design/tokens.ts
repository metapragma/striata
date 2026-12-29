/**
 * Gives the design tokens from `tokens.css` to code that cannot use CSS, which
 * is the 3D scene. CSS stays the one source: a color has the same value on the
 * page and in the scene.
 */
import { useSyncExternalStore } from "react";

export const COLOR_TOKENS = [
  "bg",
  "surface",
  "border",
  "fg",
  "muted",
  "dark",
  "grid",
  "axis",
  "sym-1",
  "sym-2",
  "sym-3",
  "quiet-1",
  "quiet-2",
  "region",
  "ghost",
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];

/** A color slot that a formula symbol and its object in the scene share. */
export type SymbolToken = Extract<ColorToken, `sym-${string}`>;

/** The color of a token, for the style of a page element. */
export function cssColor(token: ColorToken): string {
  return `var(--${token})`;
}

const QUIET_FORMS: Partial<Record<ColorToken, ColorToken>> = {
  "sym-1": "quiet-1",
  "sym-2": "quiet-2",
};

/** The token for an object that nobody talks about now. Only the partners have a quiet form. */
export function quietForm(token: ColorToken): ColorToken {
  return QUIET_FORMS[token] ?? token;
}

export interface Tokens {
  /** Colors as "#rrggbb" in sRGB, which three.js reads correctly. */
  readonly color: Readonly<Record<ColorToken, string>>;
  /** Width of lines in the 3D scene, in hundredths of the picture height. */
  readonly lineWidth: number;
}

let probe: CanvasRenderingContext2D | null = null;

/**
 * Converts any color that CSS understands to "#rrggbb". The browser does the
 * conversion: it paints one pixel, and the pixel is read back. three.js itself
 * understands only a small part of the CSS color syntax.
 */
export function cssColorToHex(css: string): string {
  probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (probe === null) {
    throw new Error("The browser gave no 2D canvas to read colors with.");
  }
  probe.clearRect(0, 0, 1, 1);
  // A value that the browser cannot read leaves fillStyle unchanged, so set a known color first.
  probe.fillStyle = "#000000";
  probe.fillStyle = css.trim();
  probe.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = probe.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function readTokens(): Tokens {
  const style = getComputedStyle(document.documentElement);
  const color = Object.fromEntries(
    COLOR_TOKENS.map((name) => [name, cssColorToHex(style.getPropertyValue(`--${name}`))]),
  ) as Record<ColorToken, string>;
  const lineWidth = Number.parseFloat(style.getPropertyValue("--line-width"));
  return {
    color,
    lineWidth: Number.isFinite(lineWidth) ? lineWidth : 0.42,
  };
}

let cached: Tokens | null = null;

function snapshot(): Tokens {
  cached ??= readTokens();
  return cached;
}

/** The tokens do not change while the page is open. A later theme switch would notify here. */
function subscribe(): () => void {
  return () => undefined;
}

/** The design tokens, for a component on the page or in the 3D scene. */
export function useTokens(): Tokens {
  return useSyncExternalStore(subscribe, snapshot);
}
