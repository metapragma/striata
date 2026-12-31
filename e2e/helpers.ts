import { expect, type Locator, type Page } from "@playwright/test";

/** Collects the errors of a page. A test asserts at its end that the list is empty. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  return errors;
}

/** The address of a scene at an exact moment. See `src/app/link.ts`. */
export function sceneUrl(sceneId: string, t?: number): string {
  const query = new URLSearchParams({ scene: sceneId });
  if (t !== undefined) {
    query.set("t", String(t));
  }
  return `/?${query}`;
}

/**
 * Waits until the picture on screen is the picture of the state that the page
 * shows: the stage reports the state that it has drawn (`data-drawn`), and the
 * page reports the state that it shows (`data-stamp`). Then waits for fonts.
 * No fixed waiting time is used.
 */
export async function settle(page: Page): Promise<void> {
  const stage = page.getByTestId("stage");
  const narration = page.getByTestId("narration");
  await expect(async () => {
    const stamp = await narration.getAttribute("data-stamp");
    expect(stamp).not.toBeNull();
    expect(await stage.getAttribute("data-drawn")).toBe(stamp);
  }).toPass();
  await page.evaluate(() => document.fonts.ready);
}

export async function openScene(page: Page, sceneId: string, t?: number): Promise<void> {
  await page.goto(sceneUrl(sceneId, t));
  await settle(page);
}

/**
 * A picture of the stage: the canvas, if the scene has one, and the page elements
 * on it. Other page text is not in it. Two pictures of the same state are equal
 * byte for byte.
 */
export async function stagePicture(page: Page): Promise<Buffer> {
  return page.getByTestId("stage").screenshot();
}

/** The slider for the time. A scene can have other sliders, so the search is in the playback part only. */
export function scrubber(page: Page): Locator {
  return page.getByRole("region", { name: "Playback", exact: true }).getByRole("slider");
}

export interface StepTimes {
  readonly id: string;
  readonly start: number;
  /** Where a film stands after a button. */
  readonly still: number;
  readonly end: number;
}

/** Reads the steps of the open scene from the page. */
export async function readSteps(page: Page): Promise<StepTimes[]> {
  const buttons = await page.locator("[data-step-id]").all();
  return Promise.all(
    buttons.map(async (button) => ({
      id: (await button.getAttribute("data-step-id")) ?? "",
      start: Number(await button.getAttribute("data-start")),
      still: Number(await button.getAttribute("data-still")),
      end: Number(await button.getAttribute("data-end")),
    })),
  );
}

/** Goes to a time of the scene on the open page, without a new load. The values of the person stay. */
export async function seek(page: Page, t: number): Promise<void> {
  await scrubber(page).fill(String(t));
  await settle(page);
}

/** All click areas that the picture has now. */
export function areas(page: Page): Locator {
  return page.getByTestId("stage").locator("button.hit");
}

/** What the page shows now: the time and the values of the person. */
export async function stamp(page: Page): Promise<string> {
  return (await page.getByTestId("narration").getAttribute("data-stamp")) ?? "";
}

/** The part of the page with this test id that a person sees. Some words are on the page two times, and the style shows one of them. */
export function shown(page: Page, testId: string): Locator {
  return page.getByTestId(testId).filter({ visible: true });
}

/**
 * The texts of the picture that lie on another text, or that the edge of the
 * picture cuts. A text that moves on its own ground (a plate or a surface) can
 * go over other text. In the tall form of a picture, a text can also be too
 * small to read on a phone.
 */
export async function textFaults(page: Page): Promise<string[]> {
  return page.getByTestId("stage").evaluate((stage) => {
    const picture = stage.getBoundingClientRect();
    // One hundredth of the height of the picture.
    const unit = picture.height / 100;
    const smallest = stage.getAttribute("data-form") === "tall" ? 11 : 0;
    const pen = document.createElement("canvas").getContext("2d");
    /**
     * The boxes around the letters of a text. The box of the page has the height
     * of the font, and that is much more than the height of large letters. A text
     * on a bent way has one box for each letter, because each has its own height.
     */
    const inkOf = (tag: Element): DOMRect[] => {
      const box = tag.getBoundingClientRect();
      const { fontSize, fontWeight, fontFamily } = getComputedStyle(tag);
      if (pen === null || box.width === 0) {
        return [box];
      }
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const around = (words: string, { left, width, top, bottom }: DOMRect): DOMRect => {
        const ink = pen.measureText(words);
        const middle = (top + bottom) / 2;
        const baseline = middle + (ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2;
        const upper = baseline - ink.actualBoundingBoxAscent;
        return new DOMRect(left, upper, width, baseline + ink.actualBoundingBoxDescent - upper);
      };
      const letters = [...tag.querySelectorAll(".leaning")].map((letter) => {
        // The element of a letter has also the letters after it, so a range measures the letter alone.
        const range = document.createRange();
        range.selectNode(letter.firstChild ?? letter);
        return around(range.toString(), range.getBoundingClientRect());
      });
      return letters.length > 0 ? letters : [around(tag.textContent ?? "", box)];
    };
    /** The smallest box around some boxes. */
    const boundsOf = (boxes: readonly DOMRect[]): DOMRect => {
      const [left, top] = [
        Math.min(...boxes.map((box) => box.left)),
        Math.min(...boxes.map((box) => box.top)),
      ];
      const right = Math.max(...boxes.map((box) => box.right));
      const bottom = Math.max(...boxes.map((box) => box.bottom));
      return new DOMRect(left, top, right - left, bottom - top);
    };
    const grounds = [...stage.querySelectorAll(".moving :is(.plate, .soft-surface polygon)")].map(
      (ground) => ground.getBoundingClientRect(),
    );
    const texts = [...stage.querySelectorAll('.tag, .axis-label, [data-testid="caption"]')]
      .filter((tag) => Number(getComputedStyle(tag).opacity) > 0.15)
      .map((tag) => {
        const ink = inkOf(tag);
        const box = boundsOf(ink);
        const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
        return {
          text: tag.textContent,
          box,
          ink,
          size: Number.parseFloat(getComputedStyle(tag).fontSize),
          // The page draws the moving part after all other text.
          moves:
            tag.closest(".moving") !== null &&
            grounds.some((g) => g.left <= x && x <= g.right && g.top <= y && y <= g.bottom),
        };
      });
    const formula = [...stage.querySelectorAll(".katex-html .katex-base")].map((base) => ({
      text: "the formula",
      box: base.getBoundingClientRect(),
      ink: [base.getBoundingClientRect()],
      size: Number.POSITIVE_INFINITY,
      moves: false,
    }));
    const all = [...texts, ...formula].filter(({ box }) => box.width > 0);
    const problems: string[] = [];
    // If the formula has another markup, the search below would not see it.
    if (formula.length === 0 && stage.querySelector(".katex") !== null) {
      problems.push("the parts of the formula are not found");
    }
    for (const { text, box, size } of all) {
      if (size < smallest) {
        problems.push(`"${text}" is too small`);
      }
      if (
        box.left < picture.left ||
        box.right > picture.right ||
        box.top < picture.top ||
        box.bottom > picture.bottom
      ) {
        problems.push(`"${text}" is cut`);
      }
    }
    for (const [index, a] of all.entries()) {
      for (const b of all.slice(index + 1)) {
        // The parts of the formula have their own places. The box of a formula is a little higher than its letters.
        const parts = [a, b].filter(({ text }) => text === "the formula").length;
        const slack = parts === 0 ? 0.2 : 0.9;
        const lies = a.ink.some((one) =>
          b.ink.some((other) => {
            const width = Math.min(one.right, other.right) - Math.max(one.left, other.left);
            const height = Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top);
            return width > 0.2 * unit && height > slack * unit;
          }),
        );
        if (parts < 2 && a.moves === b.moves && lies) {
          problems.push(`"${a.text}" lies on "${b.text}"`);
        }
      }
    }
    return problems;
  });
}

/**
 * The texts of the picture that are too weak against the colors around them, at a
 * moment at which nothing moves. The search compares the color of each text with
 * the pixels at its place in a picture without text.
 */
export async function weakTexts(page: Page, least: number): Promise<string[]> {
  const stage = page.getByTestId("stage");
  const hide = await page.addStyleTag({
    content:
      ".stage :is(.tag, .tag *) { color: transparent !important; --dot: transparent !important; }",
  });
  const ground = (await stage.screenshot()).toString("base64");
  await hide.evaluate((element) => element.parentNode?.removeChild(element));
  return stage.evaluate(
    async (element, { ground, least }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${ground}`;
      await image.decode();
      const { left, top, width } = element.getBoundingClientRect();
      const scale = image.width / width;
      const canvas = Object.assign(document.createElement("canvas"), {
        width: image.width,
        height: image.height,
      });
      const pen = canvas.getContext("2d", { willReadFrequently: true });
      if (pen === null) {
        throw new Error("The browser cannot read the picture.");
      }
      type Color = readonly [red: number, green: number, blue: number];
      const colorAt = (x: number, y: number): Color => {
        const [red = 0, green = 0, blue = 0] = pen.getImageData(x, y, 1, 1).data;
        return [red, green, blue];
      };
      /** The browser can write a color in many forms, so the test draws one pixel with it. */
      const colorOf = (css: string): Color => {
        pen.fillStyle = css;
        pen.fillRect(0, 0, 1, 1);
        return colorAt(0, 0);
      };
      /** The contrast of two colors, from 1 to 21, by the rule of WCAG 2. */
      const lightOf = (color: Color): number => {
        const [red = 0, green = 0, blue = 0] = color
          .map((part) => part / 255)
          .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };
      const contrast = (a: Color, b: Color): number => {
        const [light, dark] = [lightOf(a), lightOf(b)].sort((one, other) => other - one);
        return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
      };

      const texts = [...element.querySelectorAll(".tag")].map((tag) => ({
        words: tag.textContent,
        strength: Number(getComputedStyle(tag).opacity),
        // The innermost element around the first letter has the color.
        color: colorOf(
          getComputedStyle(
            document.createTreeWalker(tag, NodeFilter.SHOW_TEXT).nextNode()?.parentElement ?? tag,
          ).color,
        ),
        box: tag.getBoundingClientRect(),
      }));
      pen.drawImage(image, 0, 0);
      return texts
        .filter(({ box, strength }) => box.width > 0 && strength > 0)
        .flatMap(({ words, strength, color, box }) => {
          const behind = colorAt(
            ((box.left + box.right) / 2 - left) * scale,
            ((box.top + box.bottom) / 2 - top) * scale,
          );
          const seen = color.map((part, i) => strength * part + (1 - strength) * (behind[i] ?? 0));
          const own = contrast(seen as unknown as Color, behind);
          return own < least ? [`"${words}" has the contrast ${own.toFixed(1)}`] : [];
        });
    },
    { ground, least },
  );
}

/** Opens a scene at the first moment of the question in a step. */
export async function openQuestion(page: Page, sceneId: string, stepId: string): Promise<void> {
  await openScene(page, sceneId, 0);
  const step = (await readSteps(page)).find(({ id }) => id === stepId);
  if (step === undefined) {
    throw new Error(`The scene has no step "${stepId}".`);
  }
  const ask = page.getByTestId("ask");
  for (let t = step.start; t < step.end; t += 0.5) {
    await seek(page, t);
    if ((await ask.count()) > 0) {
      return;
    }
  }
  throw new Error(`The step "${stepId}" asks no question.`);
}
