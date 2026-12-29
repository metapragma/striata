import { fc, test } from "@fast-check/vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect } from "vitest";
import { alongWay, type Label, label } from "../math/drawing";
import { real } from "../test/arbitraries";
import { type Tones, Words } from "./Words";

type Tone = "red" | "blue";
const tones: Tones<Tone> = { red: "sym-1", blue: "sym-2" };

/** The page elements of a text, as HTML. */
const htmlOf = (text: Label<Tone>): string =>
  renderToStaticMarkup(createElement(Words<Tone>, { label: text, tones }));
/** What a person reads: the HTML without its elements. */
const readIn = (html: string): string => html.replaceAll(/<[^>]*>/g, "");

const word = fc.constantFrom("Pilot 10", "id", "Oslo", "flies OS1 on Monday");
const parts = fc.array(
  fc.record({
    text: word,
    tone: fc.constantFrom<Tone>("red", "blue"),
    dot: fc.constantFrom<Tone>("red", "blue"),
  }),
  { minLength: 1, maxLength: 3 },
);

describe("the words of a text", () => {
  test.prop([parts, real(1)])("are the same on a level line and on a way", (all, slope) => {
    const level = label<Tone>("a", [0, 0], all, "red", "value");
    const leaning = alongWay(level, (x) => slope * x);
    const [flat, bent] = [level, leaning].map(htmlOf) as [string, string];
    expect(readIn(flat)).toBe(all.map(({ text }) => text).join(""));
    expect(readIn(bent)).toBe(readIn(flat));
    // The colors of the dots stay, on the first i of each part that has one.
    const dots = (html: string) => html.match(/--dot:[^"]*/g) ?? [];
    expect(dots(flat)).toHaveLength(all.filter(({ text }) => text.includes("i")).length);
    expect(dots(bent)).toEqual(dots(flat));
  });

  test.prop([parts, real(1)])("have no single letters for a screen reader", (all, slope) => {
    const text = alongWay(label<Tone>("a", [0, 0], all, "red", "value"), (x) => slope * x);
    expect(htmlOf(text)).toMatch(/^<span class="leaning" aria-hidden="true"/);
  });
});
