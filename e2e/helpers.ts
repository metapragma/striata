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
