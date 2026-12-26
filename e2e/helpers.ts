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
 * A picture of the stage: the 3D canvas and the labels on it. Other page text
 * is not in it. Two pictures of the same state are equal byte for byte.
 */
export async function canvasPicture(page: Page): Promise<Buffer> {
  return page.getByTestId("stage").locator("canvas").screenshot();
}

/** The slider for the time. A scene can have other sliders, so the search is in the playback part only. */
export function scrubber(page: Page): Locator {
  return page.getByRole("region", { name: "Playback", exact: true }).getByRole("slider");
}

export interface StepTimes {
  readonly id: string;
  readonly start: number;
  readonly end: number;
}

/** Reads the steps of the open scene from the page. */
export async function readSteps(page: Page): Promise<StepTimes[]> {
  const duration = Number(await scrubber(page).getAttribute("max"));
  const buttons = await page.locator("[data-step-id]").all();
  const starts: { id: string; start: number }[] = [];
  for (const button of buttons) {
    starts.push({
      id: (await button.getAttribute("data-step-id")) ?? "",
      start: Number(await button.getAttribute("data-start")),
    });
  }
  return starts.map((step, index) => ({
    ...step,
    end: starts[index + 1]?.start ?? duration,
  }));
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

/**
 * The texts of the picture that lie on another text, or that the edge of the
 * picture cuts. A text that moves on its own ground (a plate) can go over other
 * text.
 */
export async function textFaults(page: Page): Promise<string[]> {
  return page.getByTestId("stage").evaluate((stage) => {
    const picture = stage.getBoundingClientRect();
    // One hundredth of the height of the picture.
    const unit = picture.height / 100;
    const ground = [...stage.querySelectorAll("svg.lines:has(.plate)")].at(-1);
    const texts = [...stage.querySelectorAll(".tag")]
      .filter((tag) => Number(getComputedStyle(tag).opacity) > 0.15)
      .map((tag) => ({
        text: tag.textContent,
        box: tag.getBoundingClientRect(),
        // The page draws the grounds after the text that stays, and before the text that moves.
        moves: ground !== undefined && (ground.compareDocumentPosition(tag) & 4) !== 0,
      }));
    const formula = [...stage.querySelectorAll(".katex-html .katex-base")].map((base) => ({
      text: "the formula",
      box: base.getBoundingClientRect(),
      moves: false,
    }));
    const all = [...texts, ...formula].filter(({ box }) => box.width > 0);
    const problems: string[] = [];
    // If the formula has another markup, the search below would not see it.
    if (formula.length === 0 && stage.querySelector(".katex") !== null) {
      problems.push("the parts of the formula are not found");
    }
    for (const { text, box } of all) {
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
        const width = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const height = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        // The parts of the formula have their own places. The box of a text is a little higher than its letters.
        const twoParts = a.text === "the formula" && b.text === "the formula";
        if (!twoParts && a.moves === b.moves && width > 0.2 * unit && height > 0.9 * unit) {
          problems.push(`"${a.text}" lies on "${b.text}"`);
        }
      }
    }
    return problems;
  });
}
