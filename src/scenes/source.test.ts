import { describe, expect, it } from "vitest";
import { sourceText } from "./source";

describe("the words for a book", () => {
  const place = { book: "Some book", chapter: "3" };

  it.each([
    [undefined, ""],
    [[10, 12], ", pages 10 to 12"],
    [[15, 15], ", page 15"],
    [[[10, 12]], ", pages 10 to 12"],
    [
      [
        [10, 12],
        [15, 15],
        [20, 21],
      ],
      ", pages 10 to 12, 15, 20 to 21",
    ],
  ] as const)("name the pages %j", (pages, words) => {
    const source = pages === undefined ? place : { ...place, pages };
    expect(sourceText(source)).toBe(`Some book, chapter 3${words}`);
  });
});
