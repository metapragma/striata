import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { canvasPicture, collectErrors, openScene, readSteps, settle } from "./helpers";
import { SCREENSHOT_DIR } from "./paths";

interface ListedScene {
  readonly id: string;
  readonly title: string;
}

/**
 * Reads the scenes from the list page. The tests know the application only
 * through the page, so a new scene gets all checks without a change here.
 */
async function listScenes(page: Page): Promise<ListedScene[]> {
  await page.goto("/");
  const links = page.locator("a[data-scene-id]");
  await expect(links.first()).toBeVisible();
  const scenes: ListedScene[] = [];
  for (const link of await links.all()) {
    scenes.push({
      id: (await link.getAttribute("data-scene-id")) ?? "",
      title: (await link.textContent()) ?? "",
    });
  }
  return scenes;
}

test("the scene list opens without errors", async ({ page }) => {
  const errors = collectErrors(page);
  const scenes = await listScenes(page);
  expect(scenes.length).toBeGreaterThan(0);
  expect(new Set(scenes.map((scene) => scene.id)).size).toBe(scenes.length);
  expect(errors).toEqual([]);
});

test("an unknown scene id gives a message, not a blank page", async ({ page }) => {
  await page.goto("/?scene=no-such-scene");
  await expect(page.getByRole("alert")).toContainText("no-such-scene");
});

test("each scene opens without errors and draws with WebGL", async ({ page }) => {
  const errors = collectErrors(page);
  for (const scene of await listScenes(page)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(scene.title);
      const version = await page.evaluate(() => {
        const context = document.createElement("canvas").getContext("webgl2");
        return context === null ? "" : String(context.getParameter(context.VERSION));
      });
      expect(version).not.toBe("");
    });
  }
  expect(errors).toEqual([]);
});

test("the picture of each scene depends only on the moment", async ({ page }) => {
  const errors = collectErrors(page);
  for (const scene of await listScenes(page)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id, 0);
      const steps = await readSteps(page);
      const end = steps.at(-1)?.end ?? 0;
      const atStart = await canvasPicture(page);

      await openScene(page, scene.id, end);
      const atEnd = await canvasPicture(page);
      expect(atEnd.equals(atStart), "the start and the end must not look the same").toBe(false);

      await openScene(page, scene.id, 0);
      const atStartAgain = await canvasPicture(page);
      expect(atStartAgain.equals(atStart), "the same moment must give the same picture").toBe(true);
    });
  }
  expect(errors).toEqual([]);
});

test("each step of each scene has words and a formula that KaTeX can read", async ({ page }) => {
  const errors = collectErrors(page);
  for (const scene of await listScenes(page)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id);
      const steps = await readSteps(page);
      expect(steps.length).toBeGreaterThan(0);

      for (const [index, step] of steps.entries()) {
        // Just before the end of the step: its motion is complete, and its words still show.
        await openScene(page, scene.id, step.end - 0.001);
        await expect(page.getByTestId("caption")).not.toBeEmpty();
        await expect(page.locator(".katex-error")).toHaveCount(0);
        await expect(page.locator(`[data-step-id="${step.id}"]`)).toHaveAttribute(
          "aria-current",
          "step",
        );
        const name = `${String(index + 1).padStart(2, "0")}-${step.id}.png`;
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, scene.id, name), fullPage: true });
      }
    });
  }
  expect(errors).toEqual([]);
});

test("each scene plays, stops, and goes to a step", async ({ page }) => {
  const errors = collectErrors(page);
  for (const scene of await listScenes(page)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id, 0);
      const scrubber = page.getByLabel("Time in seconds");

      await page.getByRole("button", { name: "Play" }).click();
      await expect.poll(async () => Number(await scrubber.inputValue())).toBeGreaterThan(0);
      await page.getByRole("button", { name: "Pause" }).click();
      const stopped = await scrubber.inputValue();
      await settle(page);
      expect(await scrubber.inputValue()).toBe(stopped);

      const last = (await readSteps(page)).at(-1);
      expect(last).toBeDefined();
      if (last !== undefined) {
        await page.locator(`[data-step-id="${last.id}"]`).click();
        await expect(scrubber).toHaveValue(String(last.start));
        await settle(page);
      }
    });
  }
  expect(errors).toEqual([]);
});

test("in each scene, the person can take control and give it back", async ({ page }) => {
  const errors = collectErrors(page);
  for (const scene of await listScenes(page)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id, 0);
      const sliders = page.getByRole("region", { name: "Parameters" }).getByRole("slider");
      if ((await sliders.count()) === 0) {
        // This scene has no parameter that a person controls.
        return;
      }
      const state = page.getByTestId("control-state");
      await expect(state).toHaveText("The steps control the picture.");
      const before = await canvasPicture(page);

      await sliders.first().focus();
      await page.keyboard.press("End");
      await expect(state).toHaveText("You control the picture.");
      await settle(page);
      expect((await canvasPicture(page)).equals(before)).toBe(false);

      await page.getByRole("button", { name: "Give control back" }).click();
      await expect(state).toHaveText("The steps control the picture.");
      await settle(page);
      expect((await canvasPicture(page)).equals(before)).toBe(true);
    });
  }
  expect(errors).toEqual([]);
});
