import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Place } from "../math/drawing";
import { SoftSurface, type SurfaceItem } from "./SoftSurface";

const outline: readonly Place[] = [
  [10, 20],
  [50, 20],
  [50, 30],
  [10, 30],
];
const surface: SurfaceItem = {
  key: "row",
  outline,
  light: 1,
  strength: 1,
  color: "red",
  quiet: "blue",
};
/** The page elements of a surface, as HTML. */
const htmlOf = (item: SurfaceItem): string =>
  renderToStaticMarkup(createElement(SoftSurface, { item }));
const polygonIn = (html: string): string => /<polygon[^>]*>/.exec(html)?.[0] ?? "";

describe("a soft surface", () => {
  it("has an end if nothing else is said", () => {
    const html = htmlOf(surface);
    expect(polygonIn(html)).not.toBe("");
    expect(html).not.toContain("mask");
  });

  it("becomes weaker from the first x to the second one if it fades", () => {
    const html = htmlOf({ ...surface, fades: [20, 45] });
    // The surface uses the mask, and the mask uses the change from full to nothing.
    const mask = /mask="url\(#([^)]*)\)"/.exec(polygonIn(html))?.[1];
    expect(html).toContain(`<mask id="${mask}"`);
    const [, change, inner = ""] =
      /<linearGradient id="([^"]*)"[^>]*>(.*?)<\/linearGradient>/.exec(html) ?? [];
    expect(html).toContain(`<rect x="10" y="20" width="40" height="10" fill="url(#${change})"`);
    expect(html).toMatch(/<linearGradient[^>]* x1="20" x2="45"/);
    const strengths = [...inner.matchAll(/stop-opacity="([^"]*)"/g)].map(([, k]) => Number(k));
    expect(strengths.at(0)).toBe(1);
    expect(strengths.at(-1)).toBe(0);
    expect(strengths).toEqual([...strengths].sort((a, b) => b - a));
  });
});
