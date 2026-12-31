import { describe, expect, it } from "vitest";
import { sourceText } from "./source";

describe("the words for a book", () => {
  const place = { book: "database-system-concepts", chapter: "3" } as const;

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
    expect(sourceText(source)).toBe(`Database System Concepts, 7th edition, chapter 3${words}`);
  });

  it.each([
    ["7 and 8, sections 7.3 and 8.5", "chapters"],
    ["7, sections 7.1 and 7.2", "chapter"],
    ["17, section 17.5", "chapter"],
  ] as const)("name one chapter or two: %s", (chapter, name) => {
    expect(sourceText({ ...place, chapter })).toBe(
      `Database System Concepts, 7th edition, ${name} ${chapter}`,
    );
  });

  it("say so if the numbers are not the printed ones", () => {
    const source = {
      book: "three-easy-pieces",
      chapter: "6, section 6.3",
      pages: [84, 86],
    } as const;
    expect(sourceText(source)).toBe(
      "Operating Systems: Three Easy Pieces, version 1.10, chapter 6, section 6.3, pages 84 to 86 of the PDF",
    );
  });
});
