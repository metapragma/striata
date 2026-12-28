/**
 * `src/math/letters.ts` has the measures of the letters, so that a model can
 * place a text. This test compares them with the letters that the page draws.
 */
import { expect, test } from "@playwright/test";
import { BASELINE, type Font, letterOf } from "../src/math/letters";

/** The signs from the space to "~". */
const SIGNS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
const NUMBER = "10 16 5200";
const SENTENCE = "Click on a flight to see its pilot.";
/** A thousandth of the size, because the list has this many digits, and a little for the browser. */
const NEAR = 0.0025;

for (const font of ["picture", "text"] as const satisfies readonly Font[]) {
  test(`the measures of the letters of the font "${font}" are true`, async ({ page }) => {
    await page.goto("/");
    const measured = await page.evaluate(
      async ({ font, signs, texts }) => {
        // A text of a picture, as `Tag` in `src/stage/overlay.tsx` makes it, with a size of 1000.
        const size = 1000;
        const tag = document.createElement("span");
        tag.className = `tag font-${font}`;
        tag.style.fontSize = `${size}px`;
        tag.style.opacity = "0";
        document.body.append(tag);
        const { fontFamily, fontWeight } = getComputedStyle(tag);
        await document.fonts.load(`${fontWeight} ${size}px ${fontFamily}`);
        const widthOf = (words: string): number => {
          tag.textContent = words;
          return tag.getBoundingClientRect().width / size;
        };
        const [width, height, start, baseline] = [1700, 1600, 300, 1100];
        const canvas = Object.assign(document.createElement("canvas"), { width, height });
        const pen = canvas.getContext("2d", { willReadFrequently: true });
        if (pen === null) {
          throw new Error("The browser cannot measure a text.");
        }
        pen.font = `${fontWeight} ${size}px ${fontFamily}`;
        const space = pen.measureText(" ");
        /** The first and the last column of pixels that a letter covers. The browser gives its edges only with a large error. */
        const edgesOf = (sign: string): readonly [number, number] => {
          pen.clearRect(0, 0, width, height);
          pen.fillText(sign, start, baseline);
          const { data } = pen.getImageData(0, 0, width, height);
          let [first, last] = [width, 0];
          for (let i = 3; i < data.length; i += 4) {
            if ((data[i] ?? 0) > 127) {
              const x = ((i - 3) / 4) % width;
              [first, last] = [Math.min(first, x), Math.max(last, x + 1)];
            }
          }
          return [first - start, last - start];
        };
        return {
          letters: signs.map((sign) => {
            const [first, last] = edgesOf(sign);
            const width = widthOf(sign);
            return { width, left: first / size, right: width - last / size };
          }),
          texts: texts.map(widthOf),
          baseline: (space.fontBoundingBoxAscent - space.fontBoundingBoxDescent) / 2 / size,
        };
      },
      { font, signs: SIGNS, texts: [NUMBER, SENTENCE] },
    );

    const wrong = SIGNS.flatMap((sign, i) => {
      const [own, real] = [letterOf(font, sign), measured.letters[i]];
      return (
        (["width", "left", "right"] as const)
          // A space has no letter, so it has no edges.
          .filter((side) => side === "width" || sign !== " ")
          .filter((side) => !(Math.abs(own[side] - (real?.[side] ?? Number.NaN)) < NEAR))
          .map((side) => `${side} of "${sign}": ${own[side]}, and in the page ${real?.[side]}`)
      );
    });
    expect(wrong).toEqual([]);
    expect(Math.abs(BASELINE[font] - measured.baseline)).toBeLessThan(NEAR);

    const widthOf = (words: string): number =>
      [...words].reduce((sum, sign) => sum + letterOf(font, sign).width, 0);
    const [number = 0, sentence = 0] = measured.texts;
    expect(Math.abs(widthOf(NUMBER) - number)).toBeLessThan(NUMBER.length * NEAR);
    // The browser moves some pairs of letters a little closer together.
    expect(sentence).toBeLessThan(widthOf(SENTENCE) + NEAR);
    expect(sentence).toBeGreaterThan(widthOf(SENTENCE) * 0.98);
  });
}

test("a text on a way is as wide as the same text on a level line", async ({ page }) => {
  await page.goto("/");
  const widths = await page.evaluate(async (words) => {
    const tag = document.createElement("span");
    tag.className = "tag font-picture";
    tag.style.fontSize = "100px";
    document.body.append(tag);
    tag.textContent = words;
    await document.fonts.ready;
    const level = tag.getBoundingClientRect().width;
    // The markup of `Leaning` in `src/stage/Words.tsx`: each letter contains the letters after it.
    tag.textContent = "";
    let inner: Element = tag;
    for (const sign of words) {
      const letter = document.createElement("span");
      letter.className = "leaning";
      letter.textContent = sign;
      inner.append(letter);
      inner = letter;
    }
    return { level, leaning: tag.getBoundingClientRect().width };
  }, NUMBER);
  expect(widths.level).toBeGreaterThan(0);
  expect(Math.abs(widths.leaning - widths.level)).toBeLessThan(0.5);
});
