/**
 * The same moment of a scene must look the same in WebKit and in Chromium. People look at the
 * pictures from Chromium while they build a scene, and nobody looks at the ones from WebKit.
 * These tests run only with `E2E_ENGINE=webkit`: see `playwright.config.ts`.
 *
 * The engines give a long line of text a length that differs by one or two parts of 100, so its
 * last letters are at different places. For this reason the test looks at two things: the
 * picture without its letters, and the box of each text.
 */
import { type Browser, chromium, expect, type Page, test } from "@playwright/test";
import { openScene, readSteps, stagePicture } from "./helpers";
import { CHECKED } from "./scene-list";

/**
 * The largest difference between the mean colors of two squares, from 0 to 255. A line of one
 * pixel that is missing gives more than this.
 */
const MOST = 24;

/** The largest distance between the two places of one edge of a text, as a part of the width of the picture. */
const FAR = 0.02;

const WINDOWS = [
  { width: 1280, height: 900 },
  { width: 390, height: 780 },
];

/**
 * The place where two pictures differ most, and their sizes. The first picture is divided
 * into small squares. Each square is compared with the square at the same place of the second
 * picture, or at most two pixels beside it, because the engines round a place differently.
 */
async function differenceOf(page: Page, pictures: readonly Buffer[]) {
  return page.evaluate(
    async (urls) => {
      const [SIDE, NEAR] = [10, 2];
      /** For each pixel, the sum of all colors to the left of it and above it. So the mean of a square needs four numbers. */
      const read = async (url: string) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const { width, height } = image;
        const canvas = Object.assign(document.createElement("canvas"), { width, height });
        const pen = canvas.getContext("2d", { willReadFrequently: true });
        if (pen === null) {
          throw new Error("The browser cannot read a picture.");
        }
        pen.drawImage(image, 0, 0);
        const { data } = pen.getImageData(0, 0, width, height);
        const row = (width + 1) * 3;
        const sums = new Float64Array(row * (height + 1));
        const sum = (i: number): number => sums[i] ?? 0;
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            for (let c = 0; c < 3; c += 1) {
              const i = (y + 1) * row + (x + 1) * 3 + c;
              const color = data[(y * width + x) * 4 + c] ?? 0;
              sums[i] = color + sum(i - 3) + sum(i - row) - sum(i - row - 3);
            }
          }
        }
        const meanOf = (x: number, y: number, c: number): number => {
          const [first, last] = [y * row + x * 3 + c, (y + SIDE) * row + x * 3 + c];
          const all = sum(last + SIDE * 3) - sum(last) - sum(first + SIDE * 3) + sum(first);
          return all / SIDE ** 2;
        };
        return { width, height, meanOf };
      };
      const [one, two] = await Promise.all([read(urls[0] ?? ""), read(urls[1] ?? "")]);
      const sizes = [one, two].map(({ width, height }) => [width, height] as const);
      const worst = { most: 0, x: 0, y: 0, sizes };
      const right = Math.min(one.width, two.width) - SIDE - NEAR;
      const bottom = Math.min(one.height, two.height) - SIDE - NEAR;
      for (let y = NEAR; y <= bottom; y += SIDE / 2) {
        for (let x = NEAR; x <= right; x += SIDE / 2) {
          let least = Number.POSITIVE_INFINITY;
          for (let dy = -NEAR; dy <= NEAR; dy += 1) {
            for (let dx = -NEAR; dx <= NEAR; dx += 1) {
              const apart = [0, 1, 2].map((c) =>
                Math.abs(one.meanOf(x, y, c) - two.meanOf(x + dx, y + dy, c)),
              );
              least = Math.min(least, Math.max(...apart));
            }
          }
          if (least > worst.most) {
            Object.assign(worst, { most: least, x: x / one.width, y: y / one.height });
          }
        }
      }
      return worst;
    },
    pictures.map((picture) => `data:image/png;base64,${picture.toString("base64")}`),
  );
}

/** The scroll bar of a window is a part of the browser, and it makes the page narrower in one of them. */
async function hideScrollBars(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      "html { scrollbar-gutter: auto !important; scrollbar-width: none !important }",
    );
    document.adoptedStyleSheets = [sheet];
  });
}

/** The picture without its letters. The lines and the grounds of the texts stay. */
async function shapesOf(page: Page): Promise<Buffer> {
  const style = await page.addStyleTag({
    content: "* { -webkit-text-fill-color: transparent !important }",
  });
  const picture = await stagePicture(page);
  await style.evaluate((element) => element.parentNode?.removeChild(element));
  return picture;
}

/**
 * Each text of the picture with its left, top, right and bottom edge, as parts of the width of
 * the picture. KaTeX also writes each formula for a screen reader. Nobody sees that copy, so it
 * is not in the list.
 */
async function wordsOf(page: Page) {
  return page.getByTestId("stage").evaluate((stage) => {
    const all = stage.getBoundingClientRect();
    const walk = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
    const words: { text: string; edges: number[] }[] = [];
    while (walk.nextNode()) {
      if (walk.currentNode.parentElement?.closest(".katex-mathml")) {
        continue;
      }
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      const { left, top, right, bottom } = range.getBoundingClientRect();
      const edges = [left - all.left, top - all.top, right - all.left, bottom - all.top];
      words.push({
        text: walk.currentNode.textContent ?? "",
        edges: edges.map((edge) => edge / all.width),
      });
    }
    return words;
  });
}

let other: Browser;
test.beforeAll(async () => {
  const path = process.env.PW_CHROMIUM_PATH;
  other = await chromium.launch(path ? { executablePath: path } : {});
});
test.afterAll(() => other.close());

for (const scene of CHECKED) {
  test(`${scene.id} › looks the same in both engines`, async ({ page, baseURL }) => {
    test.setTimeout(120_000);
    const twin = await other.newPage(baseURL === undefined ? {} : { baseURL });
    const table = await other.newPage();
    const both = [page, twin];
    await Promise.all(both.map(hideScrollBars));
    const different: string[] = [];
    let [largest, farthest] = [0, 0];
    for (const size of WINDOWS) {
      await Promise.all(both.map((one) => one.setViewportSize(size)));
      await openScene(page, scene.id, 0);
      for (const { id, end } of await readSteps(page)) {
        const moment = `step "${id}", ${size.width} px wide`;
        await Promise.all(both.map((one) => openScene(one, scene.id, end - 0.001)));

        const [mine = [], theirs = []] = await Promise.all(both.map(wordsOf));
        expect(mine.map(({ text }) => text)).toEqual(theirs.map(({ text }) => text));
        for (const [i, { text, edges }] of mine.entries()) {
          const far = edges.map((edge, k) => Math.abs(edge - (theirs[i]?.edges[k] ?? 0)));
          farthest = Math.max(farthest, ...far);
          if (Math.max(...far) > FAR) {
            const percent = far.map((share) => (share * 100).toFixed(1)).join(", ");
            different.push(`${moment}: the edges of "${text}" are ${percent} % away`);
          }
        }

        const pictures = await Promise.all(both.map(shapesOf));
        const { most, x, y, sizes } = await differenceOf(table, pictures);
        largest = Math.max(largest, most);
        const [one = [0, 0], two = [0, 0]] = sizes;
        if (Math.abs(one[0] - two[0]) > 1 || Math.abs(one[1] - two[1]) > 1) {
          const words = sizes.map((of) => of.join(" x ")).join(" and ");
          different.push(`${moment}: ${words} pixels`);
        } else if (most > MOST) {
          const place = `${Math.round(x * 100)} % from the left, ${Math.round(y * 100)} % from the top`;
          different.push(`${moment}: the shapes differ by ${Math.round(most)} at ${place}`);
        }
      }
    }
    await Promise.all([twin.close(), table.close()]);
    // biome-ignore lint/suspicious/noConsole: the log says how near each scene is to the limits.
    console.log(
      `${scene.id}: the shapes differ by at most ${Math.round(largest)} of ${MOST}, the texts by ${(farthest * 100).toFixed(1)} % of ${FAR * 100} %`,
    );
    expect(different).toEqual([]);
  });
}
