import { expect, type Page, test } from "@playwright/test";
import { areas, collectErrors, openQuestion, openScene, readSteps, shown } from "./helpers";

const SCENE = "log-first";
const caption = (page: Page) => shown(page, "caption");
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

test("a click on the note or on a disk answers the question", async ({ page }) => {
  const errors = collectErrors(page);
  await openQuestion(page, SCENE, "change");
  await expect(areas(page)).toHaveCount(2);
  await press(page, "The note must go first");
  await expect(page.getByTestId("ask")).toHaveCount(0);
  await expect(caption(page)).toHaveText("Right, the note. But look why.");

  await openQuestion(page, SCENE, "four");
  await expect(areas(page)).toHaveCount(4);
  await press(page, "Nobody can repair this disk: 80, no note");
  await expect(caption(page)).toHaveText("Right: 80, and no note.");
  expect(errors).toEqual([]);
});

test("the person makes the disk that nobody can repair, and then a good one", async ({ page }) => {
  const errors = collectErrors(page);
  await openScene(page, SCENE, 0);
  const last = (await readSteps(page)).at(-1);
  await openScene(page, SCENE, last?.end);
  await press(page, "Send the page to the disk");
  await press(page, "Cut the power");
  await expect(caption(page)).toHaveText("60 or 80? Nobody can know it.");
  // The memory is empty, so nothing more can go down.
  await expect(areas(page)).toHaveCount(1);

  await press(page, "Start again");
  await expect(caption(page)).toHaveText("Send the page or the note down.");
  await press(page, "Send the note to the disk");
  await press(page, "Send the page to the disk");
  await expect(caption(page)).toHaveText("Both are down. Cut the power.");
  await press(page, "Cut the power");
  await expect(caption(page)).toHaveText("The note brings the 60 back.");
  expect(errors).toEqual([]);
});
