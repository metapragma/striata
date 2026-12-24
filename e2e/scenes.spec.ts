import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { canvasPicture, collectErrors, openScene, readSteps, scrubber, settle } from "./helpers";
import { SCREENSHOT_DIR } from "./paths";

interface ListedScene {
  readonly id: string;
  readonly title: string;
}

/** The time that one scene can use in a test. A test of all scenes gets this time for each scene. */
const SECONDS_FOR_ONE_SCENE = 30;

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
  test.setTimeout(SECONDS_FOR_ONE_SCENE * 1000 * Math.max(1, scenes.length));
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

test("each scene opens without errors and draws a frame", async ({ page }) => {
  const errors = collectErrors(page);
  for (const scene of await listScenes(page)) {
    await test.step(scene.id, async () => {
      // This waits until the stage reports a drawn frame.
      await openScene(page, scene.id);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(scene.title);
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
      // A scene that ends with its first picture is possible, but it is not usual. If a
      // scene does that on purpose, compare with the end of a middle step here.
      expect(atEnd.equals(atStart), "the start and the end must not look the same").toBe(false);

      await openScene(page, scene.id, 0);
      const atStartAgain = await canvasPicture(page);
      expect(atStartAgain.equals(atStart), "the same moment must give the same picture").toBe(true);
    });
  }
  expect(errors).toEqual([]);
});

test("in each scene with a free camera, a drag on the picture turns the camera", async ({
  page,
}) => {
  const errors = collectErrors(page);
  let free = 0;
  for (const scene of await listScenes(page)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id, 0);
      const stage = page.getByTestId("stage");
      if ((await stage.getAttribute("data-camera")) !== "free") {
        // The scene sets its camera itself.
        return;
      }
      free += 1;
      const box = await stage.boundingBox();
      if (box === null) {
        throw new Error("The page has no picture.");
      }
      const before = await canvasPicture(page);
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 140, y + 30, { steps: 10 });
      await page.mouse.up();
      // No layer of the page lies between the pointer and the camera.
      await expect
        .poll(async () => (await canvasPicture(page)).equals(before), {
          message: "the picture after the drag",
        })
        .toBe(false);
    });
  }
  // The scaffold has a scene with a free camera. Without one, this test checks nothing.
  expect(free).toBeGreaterThan(0);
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
      const time = scrubber(page);

      await page.getByRole("button", { name: "Play", exact: true }).click();
      await expect.poll(async () => Number(await time.inputValue())).toBeGreaterThan(0);
      await page.getByRole("button", { name: "Pause", exact: true }).click();
      const stopped = await time.inputValue();
      await settle(page);
      expect(await time.inputValue()).toBe(stopped);

      const last = (await readSteps(page)).at(-1);
      expect(last).toBeDefined();
      if (last !== undefined) {
        await page.locator(`[data-step-id="${last.id}"]`).click();
        await expect(time).toHaveValue(String(last.start));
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
      const sliders = page
        .getByRole("region", { name: "Parameters", exact: true })
        .getByRole("slider");
      if ((await sliders.count()) === 0) {
        // This scene has no parameter that a person controls.
        return;
      }
      const state = page.getByTestId("control-state");
      await expect(state).toHaveText("The steps control the picture.");
      const before = await canvasPicture(page);

      // Move the first slider to the end that is farther from its value now.
      const slider = sliders.first();
      const value = Number(await slider.inputValue());
      const min = Number(await slider.getAttribute("min"));
      const max = Number(await slider.getAttribute("max"));
      await slider.focus();
      await page.keyboard.press(max - value >= value - min ? "End" : "Home");
      await expect(state).toHaveText("You control the picture.");
      await settle(page);
      expect((await canvasPicture(page)).equals(before)).toBe(false);

      await page.getByRole("button", { name: "Give control back", exact: true }).click();
      await expect(state).toHaveText("The steps control the picture.");
      await settle(page);
      expect((await canvasPicture(page)).equals(before)).toBe(true);
    });
  }
  expect(errors).toEqual([]);
});
