import { expect, type Page, test } from "@playwright/test";
import { areas, collectErrors, openQuestion, openScene, readSteps, shown } from "./helpers";

const SCENE = "one-line-decides";
const caption = (page: Page) => shown(page, "caption");
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

test("a click on a disk or on a crash place answers the question", async ({ page }) => {
  const errors = collectErrors(page);
  await openQuestion(page, SCENE, "disks");
  await expect(areas(page)).toHaveCount(2);
  // The disk with the new prices is the wrong one: its last line is missing.
  await areas(page).first().click();
  await expect(page.getByTestId("ask")).toHaveCount(0);
  await expect(caption(page)).toHaveText("There, the last line is missing.");

  await openQuestion(page, SCENE, "early");
  await expect(areas(page)).toHaveCount(4);
  await press(page, "Crash after 2 lines");
  await expect(caption(page)).toHaveText("Right: one new price, one old.");
  expect(errors).toEqual([]);
});

test("a page that moves does not change the result, and a last line that is too early does", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openScene(page, SCENE, 0);
  const last = (await readSteps(page)).at(-1);
  await openScene(page, SCENE, last?.end);
  await press(page, "The shop page is on the disk from here on: 1 line");
  await expect(caption(page)).toHaveText("The page moved. The result stays.");
  await press(page, "Let the last line go down before the line of the web");
  await expect(caption(page)).toHaveText("Too early: this gives 80 and 60.");
  await press(page, "Let the last line go down before the line of the web");
  await press(page, "The shop page is on the disk from here on: 1 line");
  await expect(caption(page)).toHaveText("Try to change the result.");
  expect(errors).toEqual([]);
});
