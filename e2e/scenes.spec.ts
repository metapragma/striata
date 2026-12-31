import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import {
  areas,
  collectErrors,
  openScene,
  readSteps,
  scrubber,
  seek,
  settle,
  shown,
  stagePicture,
  stamp,
  textFaults,
  weakTexts,
} from "./helpers";
import { SCREENSHOT_DIR } from "./paths";
import { CHECKED, SCENES } from "./scene-list";

/** The time for a test that looks at many moments of a scene. */
const MANY_MOMENTS = 120_000;

/**
 * The two scenes of the scaffold. Each rule below has something to check in one of them,
 * so a rule cannot pass only because it finds nothing to check in every scene.
 */
const SPACE = "placeholder-rotation";
const FLAT = "placeholder-squares";

/** True: a person can control the picture of the open scene, and not only answer its questions. */
async function hasControls(page: Page): Promise<boolean> {
  return Number(await page.getByRole("main").getAttribute("data-controls")) > 0;
}

/** A phone of 390 x 844. The browser uses a part of the height. */
const PHONE = { width: 390, height: 780 };

/** Moments of the open scene, with the same time between them. The first one is just after the start. */
async function momentsOf(page: Page, every: number): Promise<number[]> {
  const duration = Number(await scrubber(page).getAttribute("max"));
  return Array.from({ length: Math.ceil(duration / every) }, (_, i) => (i + 0.1) * every);
}

/** Large text has this contrast by the rule of WCAG 2. The quiet words of a picture must have it too. */
const LEAST_CONTRAST = 3;

/** Computers, a tablet in both directions, and a phone in both directions. */
const WINDOWS = [
  { width: 1440, height: 900 },
  { width: 1280, height: 900 },
  // Laptops with 768 and with 720 lines. The browser uses a part of the height.
  { width: 1366, height: 625 },
  { width: 1280, height: 577 },
  // A small window on a computer. The row with the steps and the time has little room.
  { width: 800, height: 600 },
  { width: 1180, height: 745 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 844, height: 390 },
  PHONE,
  { width: 375, height: 553 },
];

/** A computer, a tablet, a phone, a small phone, and a phone on its side: for the links to other scenes. */
const FOR_LINKS = [
  { width: 1280, height: 900 },
  { width: 1024, height: 768 },
  { width: 800, height: 600 },
  { width: 768, height: 1024 },
  PHONE,
  { width: 320, height: 568 },
  { width: 844, height: 390 },
];

test("an unknown scene id gives a message, not a blank page", async ({ page }) => {
  await page.goto("/?scene=no-such-scene");
  await expect(page.getByRole("alert")).toContainText("no-such-scene");
});

/**
 * The rules for every scene. The tests of one scene follow each other, so that the parts
 * of a divided run have about the same length.
 */
for (const scene of CHECKED) {
  test.describe(scene.id, () => {
    test("opens without errors and draws a frame", async ({ page }) => {
      const errors = collectErrors(page);
      // This waits until the stage reports a drawn frame.
      await openScene(page, scene.id);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(scene.title);
      expect(errors).toEqual([]);
    });

    test("the picture depends only on the moment", async ({ page }) => {
      const errors = collectErrors(page);
      await openScene(page, scene.id, 0);
      const steps = await readSteps(page);
      const end = steps.at(-1)?.end ?? 0;
      const atStart = await stagePicture(page);

      await openScene(page, scene.id, end);
      const atEnd = await stagePicture(page);
      // A scene that ends with its first picture is possible, but it is not usual. If a
      // scene does that on purpose, compare with the end of a middle step here.
      expect(atEnd.equals(atStart), "the start and the end must not look the same").toBe(false);

      await openScene(page, scene.id, 0);
      const atStartAgain = await stagePicture(page);
      expect(atStartAgain.equals(atStart), "the same moment must give the same picture").toBe(true);
      expect(errors).toEqual([]);
    });

    test("a drag on the picture turns a free camera", async ({ page }) => {
      const errors = collectErrors(page);
      await openScene(page, scene.id, 0);
      const stage = page.getByTestId("stage");
      if ((await stage.getAttribute("data-camera")) !== "free") {
        // The scene sets its camera itself. A finger on its picture scrolls the page.
        const hands = await stage
          .locator(":is(canvas, :has(canvas))")
          .evaluateAll((all) => all.map((part) => getComputedStyle(part).touchAction));
        expect(hands.filter((touch) => touch !== "auto")).toEqual([]);
        expect(errors).toEqual([]);
        expect(scene.id).not.toBe(SPACE);
        return;
      }
      const box = await stage.boundingBox();
      if (box === null) {
        throw new Error("The page has no picture.");
      }
      const before = await stagePicture(page);
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 140, y + 30, { steps: 10 });
      await page.mouse.up();
      // No layer of the page lies between the pointer and the camera.
      await expect
        .poll(async () => (await stagePicture(page)).equals(before), {
          message: "the picture after the drag",
        })
        .toBe(false);
      expect(errors).toEqual([]);
    });

    test("each step has words and a formula that KaTeX can read", async ({ page }) => {
      const errors = collectErrors(page);
      await openScene(page, scene.id);
      const steps = await readSteps(page);
      expect(steps.length).toBeGreaterThan(0);

      for (const [index, step] of steps.entries()) {
        // Just before the end of the step: its motion is complete, and its words still show.
        await openScene(page, scene.id, step.end - 0.001);
        // The words are beside the picture or in it, and not in both places.
        await expect(shown(page, "caption")).toHaveCount(1);
        await expect(shown(page, "caption")).not.toBeEmpty();
        const formula = page.getByTestId("formula").filter({ has: page.locator(".katex") });
        if ((await formula.count()) > 0) {
          await expect(formula.filter({ visible: true })).toHaveCount(1);
        }
        await expect(page.locator(".katex-error")).toHaveCount(0);
        await expect(page.locator(`[data-step-id="${step.id}"]`)).toHaveAttribute(
          "aria-current",
          "step",
        );
        const name = `${String(index + 1).padStart(2, "0")}-${step.id}.png`;
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, scene.id, name), fullPage: true });
      }
      expect(errors).toEqual([]);
    });

    test("plays, stops, and goes to a step", async ({ page }) => {
      test.setTimeout(MANY_MOMENTS);
      const errors = collectErrors(page);
      // The film runs through the first motion of a step before it stands.
      const run = { timeout: 30_000 };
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
        await expect(time).toHaveValue(String(last.still), run);
        await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
        await settle(page);
        expect(await time.inputValue()).toBe(String(last.still));
      }

      // "Next step" leaves the step also from its first moment, at which its caption only starts to come.
      const [first, , third] = await readSteps(page);
      if (first !== undefined) {
        await seek(page, first.end);
        await page.getByRole("button", { name: "Next step", exact: true }).click();
        const duration = (await time.getAttribute("max")) ?? "";
        await expect(time).toHaveValue(third === undefined ? duration : String(third.still), run);
      }
      expect(errors).toEqual([]);
    });

    test("the person can take control and give it back", async ({ page }) => {
      const errors = collectErrors(page);
      await openScene(page, scene.id, 0);
      const sliders = page
        .getByRole("region", { name: "Parameters", exact: true })
        .getByRole("slider");
      if ((await sliders.count()) === 0) {
        // At its start, this scene has no slider for a parameter.
        expect(errors).toEqual([]);
        expect(scene.id).not.toBe(SPACE);
        return;
      }
      const state = page.getByTestId("control-state");
      await expect(state).toHaveText("The steps control the picture.");
      const before = await stagePicture(page);

      // Move the first slider to the end that is farther from its value now.
      const slider = sliders.first();
      const value = Number(await slider.inputValue());
      const min = Number(await slider.getAttribute("min"));
      const max = Number(await slider.getAttribute("max"));
      await slider.focus();
      await page.keyboard.press(max - value >= value - min ? "End" : "Home");
      await expect(state).toHaveText("You control the picture.");
      await settle(page);
      expect((await stagePicture(page)).equals(before)).toBe(false);

      await page.getByRole("button", { name: "Give control back", exact: true }).click();
      await expect(state).toHaveText("The steps control the picture.");
      await settle(page);
      expect((await stagePicture(page)).equals(before)).toBe(true);
      expect(errors).toEqual([]);
    });

    test("a link with a step opens the scene at the first still picture of the step", async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await openScene(page, scene.id, 0);
      for (const { id, still } of await readSteps(page)) {
        await page.goto(`/?${new URLSearchParams({ scene: scene.id, step: id })}`);
        await settle(page);
        await expect(scrubber(page)).toHaveValue(String(still));
        await expect(page.locator(`[data-step-id="${id}"]`)).toHaveAttribute(
          "aria-current",
          "step",
        );
      }
      expect(errors).toEqual([]);
    });

    test("the start names the scene to see first, and the end has a link in the window", async ({
      page,
    }) => {
      test.setTimeout(MANY_MOMENTS);
      const errors = collectErrors(page);
      const first = SCENES.find(({ id }) => scene.first.includes(id));
      for (const size of FOR_LINKS) {
        await test.step(`${size.width} px`, async () => {
          await page.setViewportSize(size);
          await openScene(page, scene.id, 0);
          if (first !== undefined) {
            // The link is beside the title or above the words. One of the places is in the window.
            const links = page.getByRole("link", { name: first.title, exact: true });
            await expect
              .poll(() =>
                links.evaluateAll((all) =>
                  all
                    .map((link) => link.getBoundingClientRect())
                    .some(({ width, top, bottom }) => {
                      return width > 0 && top >= 0 && bottom <= window.innerHeight;
                    }),
                ),
              )
              .toBe(true);
          }
          await seek(page, Number(await scrubber(page).getAttribute("max")));
          const transport = page.getByRole("region", { name: "Playback", exact: true });
          const forward = transport.getByRole("link").first();
          await expect(forward).toBeInViewport({ ratio: 1 });
          await expect(forward).toHaveText(/^(Next scene|All scenes)$/);
          // The title of the next scene has room for some words, or it is not there.
          const title = transport.locator(".transport-after > span").filter({ visible: true });
          const rooms = await title.evaluateAll((all) =>
            all.map((words) => words.parentElement?.clientWidth ?? 0),
          );
          expect(rooms.filter((room) => room < 144)).toEqual([]);
        });
      }
      expect(errors).toEqual([]);
    });

    test("no text of the picture lies on another text or is cut", async ({ page }) => {
      test.setTimeout(MANY_MOMENTS);
      const errors = collectErrors(page);
      const wrong: string[] = [];
      // A scene can have a second form of its picture for a phone.
      for (const size of [{ width: 1280, height: 900 }, PHONE]) {
        await page.setViewportSize(size);
        await openScene(page, scene.id, 0);
        for (const t of await momentsOf(page, 1.5)) {
          await seek(page, t);
          const faults = await textFaults(page);
          wrong.push(...faults.map((fault) => `${scene.id}, ${size.width} px, ${t} s: ${fault}`));
        }
      }
      expect(wrong).toEqual([]);
      expect(errors).toEqual([]);
    });

    test("the text of the picture is clear against its ground", async ({ page }) => {
      const errors = collectErrors(page);
      const weak: string[] = [];
      let texts = 0;
      await openScene(page, scene.id, 0);
      for (const { id, end } of await readSteps(page)) {
        // At the end of a step nothing moves, and no text is on its way in or out.
        await seek(page, end - 0.001);
        texts += await page.getByTestId("stage").locator(".tag").count();
        const found = await weakTexts(page, LEAST_CONTRAST);
        weak.push(...found.map((text) => `${scene.id}, ${id}: ${text}`));
      }
      expect(weak).toEqual([]);
      if (scene.id === FLAT) {
        expect(texts).toBeGreaterThan(0);
      }
      expect(errors).toEqual([]);
    });

    test("a click area changes something when the person presses it", async ({ page }) => {
      test.setTimeout(MANY_MOMENTS);
      const errors = collectErrors(page);
      const dead: string[] = [];
      let pressed = 0;
      const giveBack = page.getByRole("button", { name: "Give control back", exact: true });
      await openScene(page, scene.id, 0);
      for (const t of await momentsOf(page, 4)) {
        await seek(page, t);
        // The first and the last area of the moment. A test of the model can check all of them.
        const last = (await areas(page).count()) - 1;
        for (const index of last < 0 ? [] : new Set([0, last])) {
          // A press can take the other areas away, such as a power cut. So the steps get
          // the control back before the next press.
          if ((await giveBack.count()) > 0 && (await giveBack.isEnabled())) {
            await giveBack.click();
          }
          await seek(page, t);
          const asks = await page.getByTestId("ask").isVisible();
          const target = areas(page).nth(index);
          const label = (await target.getAttribute("aria-label")) ?? "";
          const before = await stamp(page);
          await target.focus();
          await page.keyboard.press("Enter");
          pressed += 1;
          if (label === "" || (await stamp(page)) === before) {
            dead.push(`${scene.id}, ${t} s: "${label}"`);
          }
          // This press was the answer to a question, and the scene plays on.
          if (asks && !(await page.getByTestId("ask").isVisible())) {
            await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeFocused();
            continue;
          }
          // The same press again takes the mark away, and the steps have the control again.
          await expect(target).toBeFocused();
          if ((await target.getAttribute("aria-pressed")) !== "true") {
            continue;
          }
          await page.keyboard.press("Enter");
          if ((await stamp(page)) !== before) {
            dead.push(`${scene.id}, ${t} s: "${label}" does not go back`);
          }
        }
      }
      expect(dead).toEqual([]);
      if (scene.id === FLAT) {
        expect(pressed).toBeGreaterThan(0);
      }
      expect(errors).toEqual([]);
    });

    test("each question waits for an answer, and the scene goes on after it", async ({ page }) => {
      test.setTimeout(MANY_MOMENTS);
      const errors = collectErrors(page);
      let questions = 0;
      await openScene(page, scene.id, 0);
      const ask = page.getByTestId("ask");
      const field = ask.getByRole("spinbutton");
      // The question can have a button for each answer.
      const options = ask.locator("button[aria-pressed]");
      const seen = new Set<string>();
      for (const t of await momentsOf(page, 1)) {
        await seek(page, t);
        const words = ask.locator("label, legend");
        const question = (await ask.isVisible()) ? await words.innerText() : "";
        if (question === "" || seen.has(question)) {
          continue;
        }
        seen.add(question);
        questions += 1;
        for (const answers of [true, false]) {
          await seek(page, t);
          const before = await stamp(page);
          const state = page.getByTestId("control-state");
          if (answers && (await options.count()) > 0) {
            await expect(ask.locator("button[aria-pressed=true]")).toHaveCount(0);
            await options.last().click();
          } else if (answers) {
            await expect(field).toHaveValue("");
            await field.fill((await field.getAttribute("max")) ?? "");
            await ask.getByRole("button", { name: "Check", exact: true }).click();
          } else {
            await ask.getByRole("button", { name: "Show me", exact: true }).click();
          }
          // The scene plays, and it has left the question.
          const pause = page.getByRole("button", { name: "Pause", exact: true });
          await expect(ask).toBeHidden();
          // The next key of the person works on the playback part.
          await expect(pause).toBeFocused();
          await pause.click();
          await settle(page);
          expect(await stamp(page)).not.toBe(before);
          // An answer is not control of the picture.
          if (await hasControls(page)) {
            await expect(state).toHaveText("The steps control the picture.");
          } else {
            await expect(state).toHaveCount(0);
          }
        }
      }
      if (scene.id === FLAT) {
        expect(questions).toBeGreaterThan(0);
      }
      expect(errors).toEqual([]);
    });

    test("the controls keep their place when the words change", async ({ page }) => {
      test.setTimeout(MANY_MOMENTS);
      const errors = collectErrors(page);
      for (const size of [{ width: 1280, height: 900 }, { width: 768, height: 1024 }, PHONE]) {
        await page.setViewportSize(size);
        await openScene(page, scene.id, 0);
        const oneColumn = size.width < 960;
        const controls = await hasControls(page);
        const parts = {
          Parameters: page.getByRole("region", { name: "Parameters", exact: true }),
          Playback: page.getByRole("region", { name: "Playback", exact: true }),
        };
        const places = { Parameters: new Set<number>(), Playback: new Set<number>() };
        for (const t of await momentsOf(page, 3)) {
          await seek(page, t);
          await page.evaluate(() => window.scrollTo(0, 0));
          for (const name of ["Parameters", "Playback"] as const) {
            // A scene that only asks questions has no controls between them.
            if (name === "Parameters" && !controls && (await parts[name].count()) === 0) {
              continue;
            }
            // On a tablet, the words have no room of their own. On a phone, a question moves the controls on purpose.
            const free =
              name === "Parameters" &&
              oneColumn &&
              (size !== PHONE || (await page.getByTestId("ask").isVisible()));
            if (!free) {
              await expect(parts[name]).toBeVisible();
              const box = await parts[name].boundingBox();
              places[name].add(Math.round(box?.y ?? -1));
            }
          }
        }
        // A second click at the same place then hits the same control.
        for (const [name, tops] of Object.entries(places)) {
          expect([...tops].length, `${name}, ${size.width} px: ${[...tops]}`).toBeLessThan(2);
        }
      }
      expect(errors).toEqual([]);
    });

    test("on a phone, the controls are directly below the words", async ({ page }) => {
      await page.setViewportSize(PHONE);
      await openScene(page, scene.id, 0);
      // At the end, a person can change something, and no question is open.
      await openScene(page, scene.id, (await readSteps(page)).at(-1)?.end ?? 0);
      const space = await page.evaluate(() => {
        const boxOf = (selector: string) =>
          [...document.querySelectorAll(selector)]
            .map((element) => element.getBoundingClientRect())
            .find((box) => box.width > 0);
        const isInPicture = document.querySelector('.player[data-caption="picture"]') !== null;
        const [words, controls] = [boxOf('[data-testid="caption"]'), boxOf(".controls")];
        const formula = document.querySelector('[data-testid="formula"]');
        // A caption beside the picture can have three lines, and a formula has a place of its own.
        return isInPicture && formula === null && words !== undefined && controls !== undefined
          ? controls.top - words.bottom
          : 0;
      });
      expect(space).toBeLessThan(24);
    });

    test("fits in the windows of computers, tablets and phones", async ({ page }) => {
      test.setTimeout(MANY_MOMENTS);
      const errors = collectErrors(page);
      const wrong: string[] = [];
      for (const { width, height } of WINDOWS) {
        await page.setViewportSize({ width, height });
        await openScene(page, scene.id, 0);
        for (const t of await momentsOf(page, 3)) {
          await seek(page, t);
          const faults = await page.evaluate(() => {
            const found: string[] = [];
            // The use of the time slider can scroll the page to it.
            window.scrollTo(0, 0);
            if (document.documentElement.scrollWidth > document.documentElement.clientWidth) {
              found.push("the page is wider than the window");
            }
            /** The boxes of the elements that show. Words can be on the page two times, and the style shows one of them. */
            const shownOf = (selector: string): readonly DOMRect[] =>
              [...document.querySelectorAll(selector)]
                .map((element) => element.getBoundingClientRect())
                .filter((box) => box.width > 0);
            const [picture, playback] = ['[data-testid="stage"]', ".transport"].map(
              (selector) => shownOf(selector)[0] ?? new DOMRect(0, 1e6),
            ) as [DOMRect, DOMRect];
            if (picture.top < 0 || picture.bottom > window.innerHeight) {
              found.push("the picture is not in the window");
            }
            if (playback.bottom > window.innerHeight) {
              found.push("the playback part is not in the window");
            }
            // With one column, the words are between the picture and the playback part.
            const captions = shownOf('[data-testid="caption"]');
            const oneColumn = (captions[0]?.top ?? 0) >= picture.bottom;
            const [top, bottom] = oneColumn
              ? [picture.bottom, playback.top]
              : [0, window.innerHeight];
            const isIn = (box: DOMRect): boolean => box.top >= top - 1 && box.bottom <= bottom + 1;
            if (captions.length !== 1) {
              found.push(`the caption shows ${captions.length} times`);
            }
            if (!captions.every(isIn)) {
              found.push("the caption is not in the window");
            }
            // On a phone, the field for the answer comes with the caption, and the formula below it needs a scroll.
            if (!shownOf('[data-testid="ask"] :is(input, button[aria-pressed])').every(isIn)) {
              found.push("the field or a button for the answer is not in the window");
            }
            // The formula of the moment shows one time: in the picture, or with the other words.
            const formulas = document.querySelectorAll('[data-testid="formula"]:has(.katex)');
            const shownFormulas = shownOf('[data-testid="formula"]:has(.katex)');
            if (formulas.length > 0 && shownFormulas.length !== 1) {
              found.push(`the formula shows ${shownFormulas.length} times`);
            }
            const narrow = [...formulas].some((box) => box.scrollWidth > box.clientWidth);
            if (narrow) {
              found.push("the formula is wider than its place");
            }
            const sliders = shownOf('[aria-label="Parameters"] input[type="range"]');
            if (!oneColumn && ![...shownFormulas, ...sliders].every(isIn)) {
              found.push("the formula or a slider is not in the window beside the picture");
            }
            return found;
          });
          wrong.push(
            ...faults.map((fault) => `${scene.id}, ${width} x ${height} px, ${t} s: ${fault}`),
          );
        }
      }
      expect(wrong).toEqual([]);
      expect(errors).toEqual([]);
    });

    test("in a very low window of a phone, a person can scroll to all words", async ({ page }) => {
      const errors = collectErrors(page);
      for (const size of [
        { width: 390, height: 480 },
        { width: 320, height: 480 },
      ]) {
        await page.setViewportSize(size);
        await openScene(page, scene.id, 0);
        for (const { end } of await readSteps(page)) {
          await seek(page, end - 0.001);
          const caption = shown(page, "caption");
          await caption.evaluate((element) => element.scrollIntoView({ block: "center" }));
          // Nothing lies on the first and on the last line of the caption.
          const covered = await caption.evaluate((element) => {
            const { left, top, bottom } = element.getBoundingClientRect();
            return [top + 4, bottom - 4]
              .map((y) => document.elementFromPoint(left + 4, y))
              .filter((found) => found === null || !element.contains(found))
              .map((found) => found?.className ?? "outside of the window");
          });
          expect(covered, `${scene.id}, ${size.width} px, ${end} s`).toEqual([]);
        }
      }
      expect(errors).toEqual([]);
    });

    test("at rest, the scene shows all of its caption", async ({ page }) => {
      const errors = collectErrors(page);
      await openScene(page, scene.id, 0);
      for (const { end } of await readSteps(page)) {
        // The end of a step is the first moment of the next one. While a scene plays, its new words only start to come there.
        await openScene(page, scene.id, end);
        const weakest = await shown(page, "caption").evaluate((caption) =>
          Math.min(
            ...[caption, ...caption.querySelectorAll("*")].map((part) =>
              Number(getComputedStyle(part).opacity),
            ),
          ),
        );
        expect(weakest, `${scene.id}, ${end} s`).toBe(1);
      }
      expect(errors).toEqual([]);
    });

    test("while the scene plays, its captions change softly, and the first one does not blink", async ({
      page,
    }) => {
      const errors = collectErrors(page);
      /** The words of the caption that change now, and their strength. */
      const changing = (): Promise<{ words: string; strength: number }> =>
        shown(page, "caption").evaluate((caption) => {
          const last = caption.lastElementChild ?? caption;
          return {
            words: last.textContent ?? "",
            strength: Number(getComputedStyle(last).opacity),
          };
        });
      await page.clock.install();
      await page.clock.resume();
      await openScene(page, scene.id, 0);
      const [first, second] = await readSteps(page);
      if (first === undefined || second === undefined) {
        expect(errors).toEqual([]);
        return;
      }
      const play = page.getByRole("button", { name: "Play", exact: true });
      /** From here on, the time of the page moves only with `runFor`. */
      const stopClock = async (): Promise<void> => {
        await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
      };

      await seek(page, first.end - 0.6);
      await stopClock();
      await play.click();
      let before = await changing();
      const strengths = [before.strength];
      for (let i = 0; i < 30; i += 1) {
        await page.clock.runFor(50);
        const now = await changing();
        const name = `${scene.id}: "${before.words}", then "${now.words}"`;
        if (now.words !== before.words && now.strength < 1 && before.strength < 1) {
          expect(Math.max(now.strength, before.strength), name).toBeLessThan(0.2);
        }
        strengths.push(now.strength);
        before = now;
      }
      expect(Math.min(...strengths), scene.id).toBeLessThan(0.1);
      // A change takes about a second, so many of these moments see a part of it.
      const between = strengths.filter((strength) => strength > 0.05 && strength < 0.95);
      expect(between.length, scene.id).toBeGreaterThan(8);

      // A caption that a person reads at rest stays when the scene plays on.
      await page.getByRole("button", { name: "Pause", exact: true }).click();
      await page.clock.resume();
      await seek(page, second.start);
      await stopClock();
      await play.click();
      await page.clock.runFor(50);
      expect((await changing()).strength, `${scene.id}, after "Play"`).toBe(1);
      expect(errors).toEqual([]);
    });

    test("on a phone, the page does not scroll by itself", async ({ page }) => {
      const errors = collectErrors(page);
      const scrolled = (): Promise<number> => page.evaluate(() => Math.round(window.scrollY));
      await page.setViewportSize(PHONE);
      await openScene(page, scene.id, 0);
      const last = (await readSteps(page)).at(-1);
      const play = page.getByRole("button", { name: "Play", exact: true });

      // The Tab key goes to the playback part, which is always in the window.
      for (const name of ["Previous step", "Play", "Next step"]) {
        await page.getByRole("button", { name, exact: true }).focus();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
      }
      await expect(page.getByRole("button", { name: "Next step", exact: true })).toBeFocused();
      expect(await scrolled(), "after the Tab key").toBe(0);

      // The last step can bring new controls while the scene plays.
      if (last === undefined || last.start < 1) {
        expect(errors).toEqual([]);
        return;
      }
      await seek(page, last.start - 0.6);
      await page.evaluate(() => window.scrollTo(0, 10));
      const before = await scrolled();
      // A click of Playwright can scroll the page to the button first. A finger does not do that.
      const button = await play.boundingBox();
      if (button === null) {
        throw new Error('The page has no button "Play".');
      }
      await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
      await expect
        .poll(async () => Number(await scrubber(page).inputValue()))
        .toBeGreaterThan(last.start + 0.2);
      expect(await scrolled(), "during play").toBe(before);
      expect(errors).toEqual([]);
    });

    test("with forced colors, the picture keeps its own colors", async ({ page }) => {
      await openScene(page, scene.id, 0);
      const { end = 0 } = (await readSteps(page)).at(-1) ?? {};
      /** The picture without its edge, because the page around it has the colors of the system. */
      const inner = async (forcedColors: "none" | "active"): Promise<Buffer> => {
        await page.emulateMedia({ forcedColors });
        await openScene(page, scene.id, end);
        const box = await page.getByTestId("stage").boundingBox();
        if (box === null) {
          throw new Error("The page has no picture.");
        }
        const [x, y] = [Math.ceil(box.x) + 2, Math.ceil(box.y) + 2];
        const [width, height] = [Math.floor(box.width) - 6, Math.floor(box.height) - 6];
        return page.screenshot({ clip: { x, y, width, height } });
      };
      const own = await inner("none");
      expect((await inner("active")).equals(own)).toBe(true);
    });

    test("without WebGL, the scene keeps its words and its playback part", async ({ page }) => {
      await page.addInitScript(() => {
        const { getContext } = HTMLCanvasElement.prototype;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string) {
          return kind.startsWith("webgl") ? null : getContext.call(this, kind);
        } as typeof getContext;
      });
      let messages = 0;
      await page.goto(`/?${new URLSearchParams({ scene: scene.id })}`);
      const stage = page.getByTestId("stage");
      await expect(shown(page, "caption")).not.toBeEmpty();
      // A scene without a canvas does not need WebGL, so its picture is complete.
      const message = page.getByRole("alert");
      const texts = stage.locator(".tag");
      await expect(message.or(texts).first()).toBeVisible();
      await expect(stage.locator("canvas")).toHaveCount(0);
      await page.getByRole("button", { name: "Play", exact: true }).click();
      await expect.poll(async () => Number(await scrubber(page).inputValue())).toBeGreaterThan(0);
      messages += await message.count();
      if (scene.id === SPACE) {
        expect(messages).toBeGreaterThan(0);
      }
    });
  });
}
