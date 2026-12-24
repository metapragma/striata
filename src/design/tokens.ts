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
  "grid",
  "axis",
  "sym-1",
  "sym-2",
  "sym-3",
  "sym-4",
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];

/** A color slot that a formula symbol and its object in the scene share. */
export type SymbolToken = Extract<ColorToken, `sym-${string}`>;

export interface Tokens {
  /** Colors as "#rrggbb" in sRGB, which three.js reads correctly. */
  readonly color: Readonly<Record<ColorToken, string>>;
  /** Width of lines in the scene, in CSS pixels. */
  readonly lineWidth: number;
  /** From 0 to 1. 0: every face of a box has the flat token color. 1: the sides are darker than the top. */
  readonly faceShade: number;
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
  const faceShade = Number.parseFloat(style.getPropertyValue("--face-shade"));
  return {
    color,
    lineWidth: Number.isFinite(lineWidth) ? lineWidth : 2,
    faceShade: Number.isFinite(faceShade) ? Math.min(Math.max(faceShade, 0), 1) : 0,
  };
}

let cached: Tokens | null = null;
const listeners = new Set<() => void>();

function snapshot(): Tokens {
  cached ??= readTokens();
  return cached;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Until one look is chosen: the sets of tokens in `tokens.css`. */
export const LOOKS = ["a", "b", "c", "d"] as const;

/** Selects a set of tokens for the whole page, and tells the 3D scene that the tokens changed. */
export function setLook(look: (typeof LOOKS)[number]): void {
  const root = document.documentElement;
  if ((root.dataset.look ?? "a") === look) {
    return;
  }
  if (look === "a") {
    delete root.dataset.look;
  } else {
    root.dataset.look = look;
  }
  cached = null;
  for (const listener of listeners) {
    listener();
  }
}

/** The design tokens, for a component on the page or in the 3D scene. */
export function useTokens(): Tokens {
  return useSyncExternalStore(subscribe, snapshot);
}
