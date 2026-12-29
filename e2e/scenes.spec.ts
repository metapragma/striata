import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import {
  areas,
  canvasPicture,
  collectErrors,
  openScene,
  readSteps,
  scrubber,
  seek,
  settle,
  stamp,
  textFaults,
} from "./helpers";
import { SCREENSHOT_DIR } from "./paths";

interface ListedScene {
  readonly id: string;
  readonly title: string;
}

/** The time that one scene can use in a test. A test of all scenes gets this time for each scene. */
const SECONDS_FOR_ONE_SCENE = 30;
/** The same, for a test that looks at many moments of a scene. */
const SECONDS_FOR_ALL_MOMENTS = 120;

/**
 * Reads the scenes from the list page. The tests know the application only
 * through the page, so a new scene gets all checks without a change here.
 */
async function listScenes(
  page: Page,
  secondsForOne: number = SECONDS_FOR_ONE_SCENE,
): Promise<ListedScene[]> {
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
  test.setTimeout(secondsForOne * 1000 * Math.max(1, scenes.length));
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

/** Moments of the open scene, with the same time between them. The first one is just after the start. */
async function momentsOf(page: Page, every: number): Promise<number[]> {
  const duration = Number(await scrubber(page).getAttribute("max"));
  return Array.from({ length: Math.ceil(duration / every) }, (_, i) => (i + 0.1) * every);
}

test("a link with a step opens each scene at the start of the step", async ({ page }) => {
  const errors = collectErrors(page);
  for (const scene of await listScenes(page)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id, 0);
      for (const { id, start } of await readSteps(page)) {
        await page.goto(`/?${new URLSearchParams({ scene: scene.id, step: id })}`);
        await settle(page);
        await expect(scrubber(page)).toHaveValue(String(start));
        await expect(page.locator(`[data-step-id="${id}"]`)).toHaveAttribute(
          "aria-current",
          "step",
        );
      }
    });
  }
  expect(errors).toEqual([]);
});

test("in each scene, no text of the picture lies on another text or is cut", async ({ page }) => {
  const errors = collectErrors(page);
  const wrong: string[] = [];
  for (const scene of await listScenes(page, SECONDS_FOR_ALL_MOMENTS)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id, 0);
      for (const t of await momentsOf(page, 1.5)) {
        await seek(page, t);
        wrong.push(...(await textFaults(page)).map((fault) => `${scene.id}, ${t} s: ${fault}`));
      }
    });
  }
  expect(wrong).toEqual([]);
  expect(errors).toEqual([]);
});

test("in each scene, a click area changes something when the person presses it", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const dead: string[] = [];
  let pressed = 0;
  for (const scene of await listScenes(page, SECONDS_FOR_ALL_MOMENTS)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id, 0);
      for (const t of await momentsOf(page, 4)) {
        await seek(page, t);
        // The first and the last area of the moment. A test of the model can check all of them.
        const last = (await areas(page).count()) - 1;
        for (const index of last < 0 ? [] : new Set([0, last])) {
          const target = areas(page).nth(index);
          const label = (await target.getAttribute("aria-label")) ?? "";
          const before = await stamp(page);
          await target.focus();
          await page.keyboard.press("Enter");
          pressed += 1;
          if (label === "" || (await stamp(page)) === before) {
            dead.push(`${scene.id}, ${t} s: "${label}"`);
          }
          // The same press again takes the mark away.
          await areas(page).nth(index).focus();
          await page.keyboard.press("Enter");
        }
      }
    });
  }
  expect(dead).toEqual([]);
  // The scaffold has a scene with click areas. Without one, this test checks nothing.
  expect(pressed).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("each question of each scene waits for an answer, and the scene goes on after it", async ({
  page,
}) => {
  const errors = collectErrors(page);
  let questions = 0;
  for (const scene of await listScenes(page, SECONDS_FOR_ALL_MOMENTS)) {
    await test.step(scene.id, async () => {
      await openScene(page, scene.id, 0);
      const ask = page.getByTestId("ask");
      const field = ask.getByRole("spinbutton");
      const seen = new Set<string>();
      for (const t of await momentsOf(page, 1)) {
        await seek(page, t);
        const question = (await ask.isVisible()) ? await ask.locator("label").innerText() : "";
        if (question === "" || seen.has(question)) {
          continue;
        }
        seen.add(question);
        questions += 1;
        for (const answers of [true, false]) {
          await seek(page, t);
          const before = await stamp(page);
          if (answers) {
            await expect(field).toHaveValue("");
            await field.fill((await field.getAttribute("max")) ?? "");
            await ask.getByRole("button", { name: "Check", exact: true }).click();
          } else {
            await ask.getByRole("button", { name: "Show me", exact: true }).click();
          }
          // The scene plays, and it has left the question.
          const pause = page.getByRole("button", { name: "Pause", exact: true });
          await expect(pause).toBeVisible();
          await pause.click();
          await expect(ask).toBeHidden();
          await settle(page);
          expect(await stamp(page)).not.toBe(before);
          // An answer is not control of the picture.
          await expect(page.getByTestId("control-state")).toHaveText(
            "The steps control the picture.",
          );
        }
      }
    });
  }
  // The scaffold has a scene with a question. Without one, this test checks nothing.
  expect(questions).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("in each scene, the controls keep their place when the words change", async ({ page }) => {
  const errors = collectErrors(page);
  for (const scene of await listScenes(page, SECONDS_FOR_ALL_MOMENTS)) {
    await test.step(scene.id, async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await openScene(page, scene.id, 0);
      const panel = page.getByRole("region", { name: "Parameters", exact: true });
      const tops = new Set<number>();
      for (const t of await momentsOf(page, 3)) {
        await seek(page, t);
        const box = await panel.boundingBox();
        tops.add(Math.round(box?.y ?? -1));
      }
      // A second click at the same place then hits the same control.
      expect([...tops]).toHaveLength(1);
    });
  }
  expect(errors).toEqual([]);
});

test("each scene fits on a tablet and on a phone", async ({ page }) => {
  const errors = collectErrors(page);
  const wrong: string[] = [];
  for (const scene of await listScenes(page, SECONDS_FOR_ALL_MOMENTS)) {
    await test.step(scene.id, async () => {
      for (const { width, height } of [
        { width: 1024, height: 768 },
        { width: 768, height: 1024 },
        // A phone of 390 x 844. The browser uses a part of the height.
        { width: 390, height: 780 },
      ]) {
        await page.setViewportSize({ width, height });
        await openScene(page, scene.id, 0);
        for (const t of await momentsOf(page, 3)) {
          await seek(page, t);
          const faults = await page.evaluate(() => {
            const found: string[] = [];
            // The time slider can be below the window, and its use scrolls the page to it.
            window.scrollTo(0, 0);
            if (document.documentElement.scrollWidth > document.documentElement.clientWidth) {
              found.push("the page is wider than the window");
            }
            const boxOf = (selector: string) =>
              document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect(0, 1e6);
            const [picture, caption] = [
              boxOf('[data-testid="stage"]'),
              boxOf('[data-testid="caption"]'),
            ];
            const playback = boxOf(".transport");
            if (playback.bottom > window.innerHeight) {
              found.push("the playback part is not in the window");
            }
            // With one column, the words scroll between the picture and the playback part.
            const oneColumn = caption.top >= picture.bottom;
            if (caption.bottom > (oneColumn ? playback.top : window.innerHeight)) {
              found.push("the caption is not in the window");
            }
            const room = window.innerHeight - (oneColumn ? picture.height + playback.height : 0);
            const ask = document.querySelector('[data-testid="ask"]');
            if (ask !== null && boxOf(".ask-row").bottom - caption.top > room) {
              found.push("the question and its field are not in the window together");
            }
            // The formula shows one time: in the picture, or below the caption.
            const formulas = [...document.querySelectorAll('[data-testid="formula"]')];
            const shown = formulas.filter((formula) => formula.getBoundingClientRect().width > 0);
            if (formulas.length > 0 && shown.length !== 1) {
              found.push(`the formula shows ${shown.length} times`);
            }
            return found;
          });
          wrong.push(...faults.map((fault) => `${scene.id}, ${width} px, ${t} s: ${fault}`));
        }
      }
    });
  }
  expect(wrong).toEqual([]);
  expect(errors).toEqual([]);
});
