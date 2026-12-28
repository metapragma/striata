import { expect, type Page, test } from "@playwright/test";
import { areas, collectErrors, openScene, readSteps, scrubber, seek, shown } from "./helpers";

/** Opens the scene at the first moment of a question. */
async function openQuestion(page: Page, stepId: string): Promise<void> {
  await openScene(page, "serializable-mix", 0);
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

const caption = (page: Page) => shown(page, "caption");

test("a click in the picture answers the question, and the scene goes on", async ({ page }) => {
  const errors = collectErrors(page);
  await openQuestion(page, "swap");
  const before = Number(await scrubber(page).inputValue());
  await expect(areas(page)).toHaveCount(3);
  await page.getByRole("button", { name: "Swap the steps at 9:02 and 9:03", exact: true }).click();
  await expect(page.getByTestId("ask")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await expect.poll(async () => Number(await scrubber(page).inputValue())).toBeGreaterThan(before);
  await expect(caption(page)).toHaveText("Right, the one in the middle.");
  expect(errors).toEqual([]);
});

test("a button below the picture gives the same answer, also from the keyboard", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openQuestion(page, "stuck");
  const stuck = page
    .getByTestId("ask")
    .getByRole("button", { name: "No, it is stuck", exact: true });
  await stuck.focus();
  await page.keyboard.press("Enter");
  await expect(caption(page)).toHaveText("Right, it cannot. Look why.");
  expect(errors).toEqual([]);
});

test("the scene goes on without an answer", async ({ page }) => {
  const errors = collectErrors(page);
  await openQuestion(page, "stuck");
  await page.getByRole("button", { name: "Show me", exact: true }).click();
  await expect(caption(page)).toHaveText("It cannot. Look why.");
  expect(errors).toEqual([]);
});
