import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  canvasPicture,
  collectErrors,
  openScene,
  readSteps,
  type StepTimes,
  scrubber,
  settle,
} from "./helpers";

/**
 * Browser tests for the scene "product-and-join".
 *
 * Each test says what the person does and what the page must show then. The
 * times of the steps come from the page. A test does not know a place, a size
 * or a duration of the scene.
 */

/** The id of the scene. It is permanent. */
const SCENE = "product-and-join";

/** The steps of the scene, in order. */
const STEP_IDS = [
  "two-tables",
  "product",
  "two-values",
  "predict-cut",
  "not-in-result",
  "join",
  "any-condition",
] as const;
type StepId = (typeof STEP_IDS)[number];

const STEPS_CONTROL = "The steps control the picture.";
const PERSON_CONTROLS = "You control the picture.";

// ---- The example data of the scene ---------------------------------------

interface Pilot {
  readonly id: number;
  readonly name: string;
  readonly base: string;
  readonly hours: number;
}

/** A row of flies. `id` is the id of the pilot of the flight. */
interface Flight {
  readonly id: number;
  readonly code: string;
  readonly day: string;
}

const PILOTS: readonly Pilot[] = [
  { id: 10, name: "Ada", base: "Oslo", hours: 5200 },
  { id: 20, name: "Bo", base: "Lima", hours: 3100 },
  { id: 30, name: "Chen", base: "Lima", hours: 2800 },
  { id: 40, name: "Dara", base: "Oslo", hours: 4400 },
  { id: 50, name: "Eli", base: "Kyiv", hours: 6100 },
];

const FLIGHTS: readonly Flight[] = [
  { id: 10, code: "OS1", day: "Mon" },
  { id: 10, code: "OS2", day: "Fri" },
  { id: 20, code: "LM7", day: "Mon" },
  { id: 40, code: "OS1", day: "Fri" },
  { id: 50, code: "KV3", day: "Tue" },
  { id: 50, code: "KV4", day: "Fri" },
];

/** The attributes of pilot × flies. */
const ATTRIBUTES = ["pilot.id", "name", "base", "hours", "flies.id", "code", "day"];

/** The seven values of a cell: the pilot tuple, then the flies tuple. */
function cellValues(name: string, code: string, day: string): string[] {
  const pilot = PILOTS.find((candidate) => candidate.name === name);
  const flight = FLIGHTS.find((candidate) => candidate.code === code && candidate.day === day);
  if (pilot === undefined || flight === undefined) {
    throw new Error(`The example data has no cell of ${name} with ${code} on ${day}.`);
  }
  return [pilot.id, pilot.name, pilot.base, pilot.hours, flight.id, flight.code, flight.day].map(
    String,
  );
}

/** The id of the pilot with a name. */
function idOf(name: string): number {
  const pilot = PILOTS.find((candidate) => candidate.name === name);
  if (pilot === undefined) {
    throw new Error(`The example data has no pilot ${name}.`);
  }
  return pilot.id;
}

/** Counts the cells of pilot × flies that pass a condition. A plain loop over the example data. */
function countCells(passes: (pilot: Pilot, flight: Flight) => boolean): number {
  let count = 0;
  for (const pilot of PILOTS) {
    for (const flight of FLIGHTS) {
      if (passes(pilot, flight)) {
        count += 1;
      }
    }
  }
  return count;
}

/** The names of the pilots whose id is in no row of flies. A plain loop over the example data. */
function pilotsWithoutFlight(flights: readonly Flight[]): string[] {
  const names: string[] = [];
  for (const pilot of PILOTS) {
    let found = false;
    for (const flight of flights) {
      if (flight.id === pilot.id) {
        found = true;
      }
    }
    if (!found) {
      names.push(pilot.name);
    }
  }
  return names;
}

// ---- The parts of the page -------------------------------------------------

function panel(page: Page): Locator {
  return page.getByRole("region", { name: "Parameters", exact: true });
}

function controlState(page: Page): Locator {
  return page.getByTestId("control-state");
}

function giveBack(page: Page): Locator {
  return panel(page).getByRole("button", { name: "Give control back", exact: true });
}

function toggle(page: Page, label: string): Locator {
  return panel(page).getByRole("checkbox", { name: label, exact: true });
}

function choice(page: Page, group: string, option: string): Locator {
  return panel(page)
    .getByRole("group", { name: group, exact: true })
    .getByRole("radio", { name: option, exact: true });
}

/** A click area on the picture. */
function area(page: Page, label: string): Locator {
  return page.getByTestId("stage").getByRole("button", { name: label, exact: true });
}

function stepButton(page: Page, id: StepId): Locator {
  return page.locator(`[data-step-id="${id}"]`);
}

// ---- Moments ---------------------------------------------------------------

/** Opens the start of a step with a link, and reads the times of the step from the page. */
async function openStep(page: Page, id: StepId): Promise<StepTimes> {
  await page.goto(`/?${new URLSearchParams({ scene: SCENE, step: id })}`);
  await settle(page);
  const step = (await readSteps(page)).find((candidate) => candidate.id === id);
  if (step === undefined) {
    throw new Error(`The page has no step "${id}".`);
  }
  return step;
}

/** Opens the last moment of a step. Its motion is complete, and its last words show. */
async function openLastMoment(page: Page, id: StepId): Promise<StepTimes> {
  const step = await openStep(page, id);
  await openScene(page, SCENE, step.end - 0.5);
  await expect(stepButton(page, id)).toHaveAttribute("aria-current", "step");
  return step;
}

/**
 * Opens the moment of a step at which the scene asks its question. The search
 * goes from the start of the step in whole seconds.
 */
async function openQuestion(page: Page, id: StepId): Promise<StepTimes> {
  const step = await openStep(page, id);
  const ask = page.getByTestId("ask");
  for (let t = step.start; t < step.end; t += 1) {
    await openScene(page, SCENE, t);
    if (await ask.isVisible()) {
      return step;
    }
  }
  throw new Error(`Step "${id}" asks no question at a whole second after its start.`);
}

// ---- What the picture shows ------------------------------------------------

/** A text on the picture counts as shown if its strength is this or more. */
const CLEAR = 0.5;

/**
 * The texts on the picture that a person can read now, in the order of the
 * page. A text counts if it is not faded out and its middle is in the picture.
 */
async function shownTexts(page: Page): Promise<string[]> {
  return page
    .getByTestId("stage")
    .locator(".tag")
    .evaluateAll((tags, clear) => {
      const texts: string[] = [];
      for (const tag of tags) {
        const picture = tag.closest('[data-testid="stage"]')?.getBoundingClientRect();
        const box = tag.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        const inside =
          picture !== undefined &&
          box.width > 0 &&
          x >= picture.left &&
          x <= picture.right &&
          y >= picture.top &&
          y <= picture.bottom;
        if (inside && Number(getComputedStyle(tag).opacity) >= clear) {
          texts.push(tag.textContent ?? "");
        }
      }
      return texts;
    }, CLEAR);
}

/** The shown texts that match a pattern. */
async function shownMatching(page: Page, pattern: RegExp): Promise<string[]> {
  return (await shownTexts(page)).filter((text) => pattern.test(text));
}

/** The count of tuples on the picture, for example "30 tuples" or "30 → 6 tuples". */
const COUNT = / tuples$/;
/** The size of the result table on the picture. */
const RESULT_SIZE = /^the result:/;
/** The answer of the person on the picture. */
const ANSWER = /^your answer/;
/** The start of the label of a cell area while a question is open. */
const MARK = "Mark the cell: ";

/**
 * The values of the cell that the picture shows after the text "one cell: 7
 * values". The names of the attributes are left out.
 */
async function cardValues(page: Page): Promise<string[]> {
  const texts = await shownTexts(page);
  const head = texts.indexOf(`one cell: ${ATTRIBUTES.length} values`);
  if (head < 0) {
    return [];
  }
  return texts
    .slice(head + 1)
    .filter((text) => !ATTRIBUTES.includes(text))
    .slice(0, ATTRIBUTES.length);
}

/** The one formula that shows: in the picture, or on a phone below the caption. */
function shownFormula(page: Page): Locator {
  return page.getByTestId("formula").filter({ visible: true });
}

/** The formula as a person reads it, without spaces. */
async function formulaText(page: Page): Promise<string> {
  const parts = await shownFormula(page).locator(".katex-html").allTextContents();
  return parts.join("").replace(/[\s\u200b]/g, "");
}

/** The time of the scene that the page shows, in seconds. */
async function sceneTime(page: Page): Promise<number> {
  return Number(await scrubber(page).inputValue());
}

/** The scene plays: the button offers a pause, and the time goes forward. */
async function expectPlaying(page: Page): Promise<void> {
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  const first = await sceneTime(page);
  await expect.poll(() => sceneTime(page)).toBeGreaterThan(first);
}

/**
 * A picture of the 3D canvas alone. All other parts of the stage are hidden
 * while the picture is taken: the texts and the click areas.
 */
async function canvasAlone(page: Page): Promise<Buffer> {
  return page
    .getByTestId("stage")
    .locator("canvas")
    .screenshot({
      style: [
        '[data-testid="stage"] * { visibility: hidden !important; }',
        '[data-testid="stage"] canvas { visibility: visible !important; }',
      ].join(" "),
    });
}

/** The cells that are marked now: the names in the labels of the pressed areas "Mark the cell: ...". */
async function markedCells(page: Page): Promise<string[]> {
  const labels = await page
    .getByTestId("stage")
    .locator('button.hit[aria-pressed="true"]')
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label") ?? ""));
  return labels
    .filter((label) => label.startsWith(MARK))
    .map((label) => label.slice(MARK.length))
    .sort();
}

/** The area of a cell while a question is open. */
function markArea(page: Page, cell: string): Locator {
  return area(page, `${MARK}${cell}`);
}

/**
 * After an answer or after "Show me", the scene goes on: it plays, and it has
 * left the question. The scene is stopped at once, so that the check does not
 * depend on the length of the question.
 */
async function expectWentOn(page: Page): Promise<void> {
  await expectPlaying(page);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(page.getByTestId("ask")).toBeHidden();
}

// ---- The keyboard ----------------------------------------------------------

/** More presses of Tab than the page has places for the focus. */
const TAB_LIMIT = 80;

/** The label of the click area that has the focus. Null if no click area has it. */
async function focusedArea(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (element === null || !element.matches('[data-testid="stage"] button.hit')) {
      return null;
    }
    return element.getAttribute("aria-label");
  });
}

/** Presses Tab until the click area with this label has the focus. */
async function tabTo(page: Page, label: string): Promise<void> {
  for (let presses = 0; presses < TAB_LIMIT; presses += 1) {
    await page.keyboard.press("Tab");
    if ((await focusedArea(page)) === label) {
      return;
    }
  }
  throw new Error(`Tab did not reach the area "${label}".`);
}

// ---- The pointer -----------------------------------------------------------

/**
 * A click on an area of the picture, at a place where the person sees the
 * area. The middle of an area can be behind the post of a nearer cell, so the
 * search goes over the whole area.
 */
async function press(page: Page, target: Locator): Promise<void> {
  const place = await target.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const STEPS = 24;
    for (let row = 1; row < STEPS; row += 1) {
      for (let column = 1; column < STEPS; column += 1) {
        const x = box.left + (box.width * column) / STEPS;
        const y = box.bottom - (box.height * row) / STEPS;
        if (document.elementFromPoint(x, y) === element) {
          return { x, y };
        }
      }
    }
    return null;
  });
  if (place === null) {
    throw new Error("No place of the area is on top of the picture.");
  }
  await page.mouse.click(place.x, place.y);
}

/** A place in the right part of the picture that is outside the click areas. */
async function freePlace(page: Page): Promise<{ x: number; y: number }> {
  const box = await page.getByTestId("stage").boundingBox();
  if (box === null) {
    throw new Error("The page has no picture.");
  }
  for (const right of [0.9, 0.8, 0.7]) {
    for (const down of [0.5, 0.3, 0.7]) {
      const x = Math.round(box.x + box.width * right);
      const y = Math.round(box.y + box.height * down);
      const free = await page.evaluate(
        ([px, py]) => {
          const top = document.elementFromPoint(px, py);
          return (
            top !== null &&
            top.closest('[data-testid="stage"]') !== null &&
            top.closest(".hit") === null
          );
        },
        [x, y] as const,
      );
      if (free) {
        return { x, y };
      }
    }
  }
  throw new Error("The right part of the picture has no place outside the click areas.");
}

// ---- The steps and the links -----------------------------------------------

test("the scene has its seven steps in order, and a link opens the start of a step", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openScene(page, SCENE, 0);
  const steps = await readSteps(page);
  expect(steps.map((step) => step.id)).toEqual([...STEP_IDS]);
  for (const step of steps) {
    expect(step.end, `step "${step.id}" has a length`).toBeGreaterThan(step.start);
  }

  const join = await openStep(page, "join");
  await expect(scrubber(page)).toHaveValue(String(join.start));
  await expect(stepButton(page, "join")).toHaveAttribute("aria-current", "step");
  expect(errors).toEqual([]);
});

test("a link with a step wins over the place where the person stopped", async ({ page }) => {
  const errors = collectErrors(page);
  await openScene(page, SCENE, 0);
  const stopped = (await readSteps(page)).find((step) => step.id === "any-condition");
  if (stopped === undefined) {
    throw new Error('The page has no step "any-condition".');
  }
  // The person stops at the start of the last step and leaves the page.
  await stepButton(page, "any-condition").click();
  await expect(scrubber(page)).toHaveValue(String(stopped.start));

  // A link without a moment opens the scene where the person stopped.
  await openScene(page, SCENE);
  await expect(scrubber(page)).toHaveValue(String(stopped.start));
  await expect(stepButton(page, "any-condition")).toHaveAttribute("aria-current", "step");

  // A link with a step opens the start of that step.
  const join = await openStep(page, "join");
  await expect(scrubber(page)).toHaveValue(String(join.start));
  await expect(stepButton(page, "join")).toHaveAttribute("aria-current", "step");
  // The place from before does not come back a moment later.
  await settle(page);
  await expect(scrubber(page)).toHaveValue(String(join.start));
  expect(errors).toEqual([]);
});

// ---- 1. Point at a cell ----------------------------------------------------

test("a click on a cell shows its seven values, and the person gives control back", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "product");
  const state = controlState(page);
  await expect(state).toHaveText(STEPS_CONTROL);
  // The timeline points at this cell.
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Ada", "OS1", "Mon"));

  const cell = area(page, "Cell: Chen with LM7 on Mon");
  await expect(cell).toHaveAttribute("aria-pressed", "false");
  await press(page, cell);
  await expect(cell).toHaveAttribute("aria-pressed", "true");
  await expect(state).toHaveText(PERSON_CONTROLS);
  await expect
    .poll(() => cardValues(page))
    .toEqual(["30", "Chen", "Lima", "2800", "20", "LM7", "Mon"]);

  // Another pilot: the flight of the card stays.
  await area(page, "Pilot: Dara").click();
  await expect(area(page, "Pilot: Dara")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Dara", "LM7", "Mon"));
  await expect(cell).toHaveAttribute("aria-pressed", "false");
  await expect(area(page, "Cell: Dara with LM7 on Mon")).toHaveAttribute("aria-pressed", "true");
  await expect(state).toHaveText(PERSON_CONTROLS);

  // The cell of the last pilot and the last row of flies. Its place in the
  // table pilot is not its place in the table flies, and both parts of the card change.
  const other = area(page, "Cell: Eli with KV4 on Fri");
  await press(page, other);
  await expect(other).toHaveAttribute("aria-pressed", "true");
  await expect(area(page, "Cell: Dara with LM7 on Mon")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Eli", "KV4", "Fri"));

  await giveBack(page).click();
  await expect(state).toHaveText(STEPS_CONTROL);
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Ada", "OS1", "Mon"));
  await expect(area(page, "Cell: Ada with OS1 on Mon")).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

// ---- 2. The keyboard -------------------------------------------------------

test("Tab reaches each pilot and each row of flies", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "product");
  const wanted = [
    ...PILOTS.map((pilot) => `Pilot: ${pilot.name}`),
    ...FLIGHTS.map((flight) => `Flight: ${flight.code} on ${flight.day}`),
  ];

  // Tab goes over all places of the page that take the focus.
  const reached: string[] = [];
  for (let presses = 0; presses < TAB_LIMIT; presses += 1) {
    await page.keyboard.press("Tab");
    const label = await focusedArea(page);
    if (label !== null) {
      reached.push(label);
    }
  }
  expect(
    wanted.filter((label) => !reached.includes(label)),
    "the areas that Tab did not reach",
  ).toEqual([]);
  expect(errors).toEqual([]);
});

test("Enter and Space press the area that has the focus", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "product");
  const state = controlState(page);
  await expect(state).toHaveText(STEPS_CONTROL);

  // A pilot with Enter. The flight of the timeline stays.
  await tabTo(page, "Pilot: Bo");
  await expect(area(page, "Pilot: Bo")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Enter");
  await expect(area(page, "Pilot: Bo")).toHaveAttribute("aria-pressed", "true");
  await expect(state).toHaveText(PERSON_CONTROLS);
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Bo", "OS1", "Mon"));

  // A pilot with Space.
  await tabTo(page, "Pilot: Chen");
  await page.keyboard.press("Space");
  await expect(area(page, "Pilot: Chen")).toHaveAttribute("aria-pressed", "true");
  await expect(area(page, "Pilot: Bo")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Chen", "OS1", "Mon"));

  // A row of flies with Space.
  await tabTo(page, "Flight: LM7 on Mon");
  await expect(area(page, "Flight: LM7 on Mon")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Space");
  await expect(area(page, "Flight: LM7 on Mon")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Chen", "LM7", "Mon"));

  // The last row of flies with Enter.
  await tabTo(page, "Flight: KV4 on Fri");
  await page.keyboard.press("Enter");
  await expect(area(page, "Flight: KV4 on Fri")).toHaveAttribute("aria-pressed", "true");
  await expect(area(page, "Flight: LM7 on Mon")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Chen", "KV4", "Fri"));

  // The last pilot with Enter. The row of flies stays.
  await tabTo(page, "Pilot: Eli");
  await page.keyboard.press("Enter");
  await expect(area(page, "Pilot: Eli")).toHaveAttribute("aria-pressed", "true");
  await expect(area(page, "Pilot: Chen")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Eli", "KV4", "Fri"));
  expect(errors).toEqual([]);
});

// ---- 3. Change the data in step "product" ----------------------------------

test("the pilot Fay makes the product larger, and another step drops the value", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "product");
  const fay = toggle(page, "Add the pilot Fay");
  await expect(fay).not.toBeChecked();
  expect(PILOTS.length * FLIGHTS.length).toBe(30);
  await expect.poll(() => formulaText(page)).toContain("5×6=30");
  await expect.poll(() => shownMatching(page, COUNT)).toEqual(["30 tuples"]);

  await fay.check();
  await expect.poll(() => formulaText(page)).toContain("6×6=36");
  await expect.poll(() => shownMatching(page, COUNT)).toEqual(["36 tuples"]);

  // Step 3 does not offer this control.
  await stepButton(page, "two-values").click();
  await expect(stepButton(page, "two-values")).toHaveAttribute("aria-current", "step");
  await expect(fay).toBeHidden();

  await stepButton(page, "product").click();
  await expect(stepButton(page, "product")).toHaveAttribute("aria-current", "step");
  await expect(fay).not.toBeChecked();
  await expect.poll(() => formulaText(page)).toContain("5×6=30");
  await expect(controlState(page)).toHaveText(STEPS_CONTROL);
  expect(errors).toEqual([]);
});

// ---- 4. The question of step "predict-cut" ---------------------------------

test("the question of step predict-cut takes a typed answer and the scene plays on", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const step = await openQuestion(page, "predict-cut");
  const state = controlState(page);
  const ask = page.getByTestId("ask");
  await expect(ask).toBeVisible();
  // The question is the label of the number field.
  const field = ask.getByRole("spinbutton", {
    name: "How many of the 30 cells stay?",
    exact: true,
  });
  await expect(field).toBeVisible();
  await expect(ask.getByRole("button", { name: "Show me", exact: true })).toBeVisible();
  expect(await shownMatching(page, ANSWER)).toEqual([]);

  await field.fill("5");
  await ask.getByRole("button", { name: "Check", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 5"]);
  // An answer is not control of the picture.
  await expect(state).toHaveText(STEPS_CONTROL);

  // The last moment of the step.
  await scrubber(page).fill(String(step.end - 0.5));
  await settle(page);
  await expect(stepButton(page, "predict-cut")).toHaveAttribute("aria-current", "step");
  await expect(page.getByTestId("caption")).toHaveText(/^6 stay/);
  expect(await shownMatching(page, ANSWER)).toEqual(["your answer: 5"]);
  await expect(state).toHaveText(STEPS_CONTROL);
  // The question is over: a click on a cell does not mark it now.
  await expect(page.getByTestId("ask")).toBeHidden();
  await expect(area(page, "Cell: Ada with OS1 on Mon")).toBeVisible();
  await expect(markArea(page, "Ada with OS1 on Mon")).toHaveCount(0);

  // The person takes control of the picture and gives it back. The answer stays.
  const slider = panel(page).getByRole("slider").first();
  const value = Number(await slider.inputValue());
  const min = Number(await slider.getAttribute("min"));
  const max = Number(await slider.getAttribute("max"));
  await slider.focus();
  await page.keyboard.press(max - value >= value - min ? "End" : "Home");
  await expect(state).toHaveText(PERSON_CONTROLS);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 5"]);
  await giveBack(page).click();
  await expect(state).toHaveText(STEPS_CONTROL);
  await settle(page);
  expect(await shownMatching(page, ANSWER)).toEqual(["your answer: 5"]);
  expect(errors).toEqual([]);
});

test("Show me starts playback without an answer", async ({ page }) => {
  const errors = collectErrors(page);
  const step = await openQuestion(page, "predict-cut");
  const ask = page.getByTestId("ask");
  await ask.getByRole("button", { name: "Show me", exact: true }).click();
  await expectWentOn(page);
  expect(await shownMatching(page, ANSWER)).toEqual([]);
  await expect(controlState(page)).toHaveText(STEPS_CONTROL);

  // The last moment of the step: the scene gives the number, and the picture has no answer.
  await scrubber(page).fill(String(step.end - 0.5));
  await settle(page);
  await expect(page.getByTestId("caption")).toHaveText(/^6 stay/);
  expect(await shownMatching(page, ANSWER)).toEqual([]);
  await expect(controlState(page)).toHaveText(STEPS_CONTROL);
  expect(errors).toEqual([]);
});

// ---- 5. Mark cells in the question beat ------------------------------------

test("a click on a cell during the question marks it, and the marks are the answer", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openQuestion(page, "predict-cut");
  const state = controlState(page);
  // The second cell is in the last column and the last row. Its place in the
  // table pilot is not its place in the table flies.
  const first = markArea(page, "Ada with OS1 on Mon");
  const second = markArea(page, "Eli with KV4 on Fri");
  const third = markArea(page, "Dara with OS2 on Fri");
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await expect(second).toHaveAttribute("aria-pressed", "false");
  expect(await markedCells(page)).toEqual([]);

  await press(page, first);
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 1"]);
  expect(await markedCells(page)).toEqual(["Ada with OS1 on Mon"]);
  await expect(state).toHaveText(STEPS_CONTROL);

  await press(page, second);
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 2"]);
  expect(await markedCells(page)).toEqual(["Ada with OS1 on Mon", "Eli with KV4 on Fri"]);

  await press(page, third);
  await expect(third).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 3"]);
  expect(await markedCells(page)).toEqual([
    "Ada with OS1 on Mon",
    "Dara with OS2 on Fri",
    "Eli with KV4 on Fri",
  ]);

  // A second click takes the mark away. The other marks stay.
  await press(page, first);
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 2"]);
  expect(await markedCells(page)).toEqual(["Dara with OS2 on Fri", "Eli with KV4 on Fri"]);
  await press(page, third);
  await expect(third).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 1"]);
  expect(await markedCells(page)).toEqual(["Eli with KV4 on Fri"]);
  await expect(state).toHaveText(STEPS_CONTROL);
  // The question is still open.
  await expect(page.getByTestId("ask")).toBeVisible();
  expect(errors).toEqual([]);
});

// A typed number that is larger than the count of marks, one that is smaller, and 0.
// 30 and 0 are the largest and the smallest answer to "How many of the 30 cells stay?".
for (const typed of [30, 1, 0]) {
  test(`a typed answer of ${typed} wins over two marks`, async ({ page }) => {
    const errors = collectErrors(page);
    await openQuestion(page, "predict-cut");
    const ask = page.getByTestId("ask");
    await press(page, markArea(page, "Ada with OS1 on Mon"));
    await press(page, markArea(page, "Chen with LM7 on Mon"));
    await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 2"]);

    await ask.getByRole("spinbutton").fill(String(typed));
    await ask.getByRole("button", { name: "Check", exact: true }).click();
    await expect.poll(() => shownMatching(page, ANSWER)).toEqual([`your answer: ${typed}`]);
    await expect(ask).toBeHidden();
    await expect(controlState(page)).toHaveText(STEPS_CONTROL);
    expect(errors).toEqual([]);
  });
}

// ---- 6. Turn the camera ----------------------------------------------------

test("a drag on the picture of step two-values turns the camera", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "two-values");
  const state = controlState(page);
  const turn = panel(page).getByRole("slider", {
    name: "Turn of the tilted view (degrees)",
    exact: true,
  });
  const tilt = panel(page).getByRole("slider", { name: "Tilt (degrees)", exact: true });
  await expect(state).toHaveText(STEPS_CONTROL);
  const turnBefore = await turn.inputValue();
  const tiltBefore = await tilt.inputValue();
  const before = await canvasPicture(page);
  const beforeAlone = await canvasAlone(page);

  const from = await freePlace(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 60, from.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect(state).toHaveText(PERSON_CONTROLS);
  await expect(turn).not.toHaveValue(turnBefore);
  await expect(tilt).not.toHaveValue(tiltBefore);
  // The pointer leaves the picture, so that no click area shows a mark under it.
  await page.mouse.move(0, 0);
  await settle(page);
  expect((await canvasPicture(page)).equals(before), "the picture after the drag").toBe(false);
  // The 3D picture itself changes, not only the texts on it.
  expect((await canvasAlone(page)).equals(beforeAlone), "the 3D picture after the drag").toBe(
    false,
  );

  await giveBack(page).click();
  await expect(state).toHaveText(STEPS_CONTROL);
  await expect(turn).toHaveValue(turnBefore);
  await expect(tilt).toHaveValue(tiltBefore);
  await settle(page);
  expect((await canvasPicture(page)).equals(before), "the picture after control is back").toBe(
    true,
  );
  expect(
    (await canvasAlone(page)).equals(beforeAlone),
    "the 3D picture after control is back",
  ).toBe(true);
  expect(errors).toEqual([]);
});

// ---- 7. Who is not in the result -------------------------------------------

/** The names of the pilots that a text names. */
function pilotsNamedIn(text: string): string[] {
  return PILOTS.map((pilot) => pilot.name).filter((name) => new RegExp(`\\b${name}\\b`).test(text));
}

test("the caption of step not-in-result names the pilots without a row in flies", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "not-in-result");
  const caption = page.getByTestId("caption");
  const addForChen = toggle(page, "Add a flies row for Chen");
  const removeOfBo = toggle(page, "Remove the flies row of Bo");
  await expect(addForChen).not.toBeChecked();
  await expect(removeOfBo).not.toBeChecked();

  // Only Chen has no row in flies.
  expect(pilotsWithoutFlight(FLIGHTS)).toEqual(["Chen"]);
  await expect(caption).toContainText("Chen");
  expect(pilotsNamedIn((await caption.textContent()) ?? "")).toEqual(["Chen"]);

  // With a row for Chen, each pilot has a row.
  const rowForChen: Flight = { id: idOf("Chen"), code: "LM9", day: "Tue" };
  expect(pilotsWithoutFlight([...FLIGHTS, rowForChen])).toEqual([]);
  await addForChen.check();
  await expect(caption).toHaveText(/^Every pilot has a row in flies/);

  // Without the row of Bo, two pilots have no row.
  const withoutRowOfBo = FLIGHTS.filter((flight) => flight.id !== idOf("Bo"));
  expect(pilotsWithoutFlight(withoutRowOfBo)).toEqual(["Bo", "Chen"]);
  await addForChen.uncheck();
  await removeOfBo.check();
  await expect(caption).toHaveText(/^Bo and Chen have no row in flies/);

  // Both changes at the same time: only Bo has no row.
  expect(pilotsWithoutFlight([...withoutRowOfBo, rowForChen])).toEqual(["Bo"]);
  await addForChen.check();
  await expect(removeOfBo).toBeChecked();
  await expect.poll(async () => pilotsNamedIn((await caption.textContent()) ?? "")).toEqual(["Bo"]);
  expect(errors).toEqual([]);
});

// ---- 8. The join and its result table --------------------------------------

/** The names "pilot.id" and "flies.id" that the picture shows now, sorted. */
async function shownIds(page: Page): Promise<string[]> {
  return (await shownMatching(page, /^(pilot|flies)\.id$/)).sort();
}

test("the result table of step join has the size of the chosen projection", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "join");
  const caption = page.getByTestId("caption");
  // The join keeps the cells with equal ids. A projection makes equal tuples one.
  const joined = countCells((pilot, flight) => pilot.id === flight.id);
  const pilotsInJoin = PILOTS.length - pilotsWithoutFlight(FLIGHTS).length;
  expect(joined).toBe(6);
  expect(pilotsInJoin).toBe(4);

  await expect(choice(page, "The result table keeps", "all attributes")).toBeChecked();
  await expect
    .poll(() => shownMatching(page, RESULT_SIZE))
    .toEqual(["the result: 6 tuples, 7 attributes"]);
  // The result table names its two id attributes.
  await expect.poll(() => shownIds(page)).toEqual(["flies.id", "pilot.id"]);

  await choice(page, "The result table keeps", "the attributes of pilot").check();
  await expect
    .poll(() => shownMatching(page, RESULT_SIZE))
    .toEqual(["the result: 4 tuples, 4 attributes"]);
  await expect(caption).toContainText("6 tuples become 4");
  await expect.poll(() => shownIds(page)).toEqual(["pilot.id"]);

  // No two flights have the same code and day, so no two tuples are equal.
  await choice(page, "The result table keeps", "all but flies.id").check();
  await expect
    .poll(() => shownMatching(page, RESULT_SIZE))
    .toEqual(["the result: 6 tuples, 6 attributes"]);
  await expect.poll(() => shownIds(page)).toEqual(["pilot.id"]);

  // All attributes again.
  await choice(page, "The result table keeps", "all attributes").check();
  await expect
    .poll(() => shownMatching(page, RESULT_SIZE))
    .toEqual(["the result: 6 tuples, 7 attributes"]);
  await expect.poll(() => shownIds(page)).toEqual(["flies.id", "pilot.id"]);
  expect(errors).toEqual([]);
});

test("the choice between σ of × and ⋈ changes the formula of step join", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "join");

  await choice(page, "Write it as", "σ of ×").check();
  await expect.poll(() => formulaText(page)).toContain("σ");
  const selection = await formulaText(page);
  expect(selection).toContain("×");
  expect(selection).not.toContain("⋈");

  await choice(page, "Write it as", "⋈").check();
  await expect.poll(() => formulaText(page)).toContain("⋈");
  const join = await formulaText(page);
  expect(join).not.toContain("σ");
  expect(join).not.toBe(selection);
  await expect(page.locator(".katex-error")).toHaveCount(0);
  expect(errors).toEqual([]);
});

// ---- 9. Any condition ------------------------------------------------------

test("step any-condition asks how many cells base = Oslo keeps", async ({ page }) => {
  const errors = collectErrors(page);
  await openQuestion(page, "any-condition");
  const ask = page.getByTestId("ask");
  await expect(ask).toBeVisible();
  await expect(
    ask.getByRole("spinbutton", { name: "How many cells does base = “Oslo” keep?", exact: true }),
  ).toBeVisible();
  await expect(ask.getByRole("button", { name: "Check", exact: true })).toBeVisible();
  await expect(ask.getByRole("button", { name: "Show me", exact: true })).toBeVisible();
  await expect(controlState(page)).toHaveText(STEPS_CONTROL);
  expect(errors).toEqual([]);
});

test("the question of step any-condition takes marks and a typed answer", async ({ page }) => {
  const errors = collectErrors(page);
  await openQuestion(page, "any-condition");
  const state = controlState(page);
  const ask = page.getByTestId("ask");
  expect(await shownMatching(page, ANSWER)).toEqual([]);

  // During a question, a click on a cell marks it.
  const cell = markArea(page, "Dara with OS2 on Fri");
  await expect(cell).toHaveAttribute("aria-pressed", "false");
  await press(page, cell);
  await expect(cell).toHaveAttribute("aria-pressed", "true");
  expect(await markedCells(page)).toEqual(["Dara with OS2 on Fri"]);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 1"]);
  await expect(state).toHaveText(STEPS_CONTROL);
  await expect(ask).toBeVisible();

  // A typed answer wins over the mark, and the scene goes on.
  await ask.getByRole("spinbutton").fill("9");
  await ask.getByRole("button", { name: "Check", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 9"]);
  await expect(state).toHaveText(STEPS_CONTROL);
  expect(errors).toEqual([]);
});

/** Sets the parts of the condition θ in the free part of step "any-condition". */
async function setCondition(
  page: Page,
  parts: { readonly idMatch: boolean; readonly baseOslo: boolean; readonly dayFri: boolean },
): Promise<void> {
  await toggle(page, "pilot.id = flies.id").setChecked(parts.idMatch);
  await toggle(page, "base = “Oslo”").setChecked(parts.baseOslo);
  await toggle(page, "day = “Fri”").setChecked(parts.dayFri);
}

test("base = Oslo or day = Fri keeps 21 of the 30 cells", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "any-condition");
  const kept = countCells((pilot, flight) => pilot.base === "Oslo" || flight.day === "Fri");
  expect(kept).toBe(21);
  // 2 pilots have the base Oslo, and 3 rows of flies have the day Fri.
  const keptByBoth = countCells((pilot, flight) => pilot.base === "Oslo" && flight.day === "Fri");
  expect(keptByBoth).toBe(6);

  await setCondition(page, { idMatch: false, baseOslo: true, dayFri: true });
  await toggle(page, "¬ in front (not)").setChecked(false);
  // With "and", a cell must pass both parts.
  await choice(page, "Join the parts with", "∧ (and)").check();
  await expect.poll(() => shownMatching(page, COUNT)).toEqual(["30 → 6 tuples"]);

  await choice(page, "Join the parts with", "∨ (or)").check();
  await expect.poll(() => shownMatching(page, COUNT)).toEqual(["30 → 21 tuples"]);
  expect(errors).toEqual([]);
});

test("not pilot.id = flies.id keeps 24 of the 30 cells", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "any-condition");
  const kept = countCells((pilot, flight) => !(pilot.id === flight.id));
  expect(kept).toBe(24);

  await setCondition(page, { idMatch: true, baseOslo: false, dayFri: false });
  await toggle(page, "¬ in front (not)").setChecked(true);
  await expect.poll(() => shownMatching(page, COUNT)).toEqual(["30 → 24 tuples"]);
  expect(errors).toEqual([]);
});

test("the large example keeps 1,200 of 1,200,000 cells", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "any-condition");
  // 1000 · 1200 cells. Each flight names one pilot, so one cell stays for each flight.
  await toggle(page, "1000 pilots × 1200 flights").check();
  await expect.poll(() => shownMatching(page, COUNT)).toEqual(["1,200,000 → 1,200 tuples"]);
  expect(errors).toEqual([]);
});

// ---- 11. The whole step "predict-cut" without an answer --------------------

test("step predict-cut waits at its question and then plays on by itself", async ({ page }) => {
  // The step plays in real time, and software graphics can be slow.
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await openStep(page, "predict-cut");
  const ask = page.getByTestId("ask");
  await expect(ask).toBeHidden();

  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(ask).toBeVisible({ timeout: 60_000 });
  const asked = await sceneTime(page);
  // Nobody answers. The scene takes the question away by itself.
  await expect(ask).toBeHidden({ timeout: 90_000 });
  const wentOn = await sceneTime(page);
  expect(wentOn - asked, "seconds of the scene with the question open").toBeGreaterThan(2);
  await expectPlaying(page);

  await expect(page.getByTestId("caption")).toHaveText(/^6 stay/, { timeout: 90_000 });
  await expect(stepButton(page, "predict-cut")).toHaveAttribute("aria-current", "step");
  expect(await shownMatching(page, ANSWER)).toEqual([]);
  await expect(controlState(page)).toHaveText(STEPS_CONTROL);
  expect(errors).toEqual([]);
});

// ---- 9. Defects that were corrected ----------------------------------------

test("the card stays on its cell when the person changes the data", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "product");
  const cell = area(page, "Cell: Dara with OS1 on Fri");
  await press(page, cell);
  await expect(cell).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Dara", "OS1", "Fri"));

  // A row of flies above the cell goes away, and a row above it comes in.
  await toggle(page, "Remove the flies row of Bo").check();
  await expect(area(page, "Flight: LM7 on Mon")).toHaveCount(0);
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Dara", "OS1", "Fri"));
  await expect(cell).toHaveAttribute("aria-pressed", "true");
  await toggle(page, "Add a flies row for Chen").check();
  await expect(area(page, "Flight: LM9 on Tue")).toBeVisible();
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Dara", "OS1", "Fri"));
  await toggle(page, "Add the pilot Fay").check();
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Dara", "OS1", "Fri"));
  await expect(cell).toHaveAttribute("aria-pressed", "true");

  // The row that is pointed at goes away: the card goes too, and no other row takes its place.
  await toggle(page, "Remove the flies row of Bo").uncheck();
  await area(page, "Flight: LM7 on Mon").click();
  await expect.poll(() => cardValues(page)).toEqual(cellValues("Dara", "LM7", "Mon"));
  await toggle(page, "Remove the flies row of Bo").check();
  await expect.poll(() => cardValues(page)).toEqual([]);
  await expect(page.getByTestId("stage").locator('button.hit[aria-pressed="true"]')).toHaveCount(1);
  await expect(area(page, "Pilot: Dara")).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("Show me drops an answer that the person typed before", async ({ page }) => {
  const errors = collectErrors(page);
  const step = await openQuestion(page, "predict-cut");
  const ask = page.getByTestId("ask");
  const question = await sceneTime(page);
  await ask.getByRole("spinbutton").fill("12");
  await ask.getByRole("button", { name: "Check", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 12"]);

  // The person goes back to the question on the same page. The answer is still there.
  await scrubber(page).fill(String(question));
  await settle(page);
  await expect(ask).toBeVisible();
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 12"]);

  await ask.getByRole("button", { name: "Show me", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual([]);
  await scrubber(page).fill(String(step.end - 0.5));
  await settle(page);
  await expect(page.getByTestId("caption")).toHaveText(/^6 stay/);
  expect(await shownMatching(page, ANSWER)).toEqual([]);
  await expect(controlState(page)).toHaveText(STEPS_CONTROL);
  expect(errors).toEqual([]);
});

/** Goes to a time of the scene on the open page, without a new load. The answers of the person stay. */
async function seek(page: Page, t: number): Promise<void> {
  await scrubber(page).fill(String(t));
  await settle(page);
}

/** Goes to the question of a step on the open page. The search goes in whole seconds. */
async function seekQuestion(page: Page, step: StepTimes): Promise<void> {
  const ask = page.getByTestId("ask");
  for (let t = Math.ceil(step.start); t < step.end; t += 1) {
    await seek(page, t);
    if (await ask.isVisible()) {
      return;
    }
  }
  throw new Error(`Step "${step.id}" asks no question at a whole second.`);
}

test("each question shows only its own answer, and a later step shows none", async ({ page }) => {
  const errors = collectErrors(page);
  await openQuestion(page, "predict-cut");
  const steps = await readSteps(page);
  const stepOf = (id: StepId): StepTimes => {
    const step = steps.find((candidate) => candidate.id === id);
    if (step === undefined) {
      throw new Error(`The page has no step "${id}".`);
    }
    return step;
  };
  const ask = page.getByTestId("ask");
  // A large answer to the first question, so that "the larger of the two answers" is this one.
  await ask.getByRole("spinbutton").fill("25");
  await ask.getByRole("button", { name: "Check", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 25"]);

  // The next step is about another thing: the answer is not in the picture.
  await seek(page, stepOf("not-in-result").end - 0.5);
  expect(await shownMatching(page, ANSWER)).toEqual([]);

  // The second question starts without an answer.
  await seekQuestion(page, stepOf("any-condition"));
  expect(await shownMatching(page, ANSWER)).toEqual([]);
  await expect(ask.getByRole("spinbutton")).toHaveValue("");
  await ask.getByRole("spinbutton").fill("7");
  await ask.getByRole("button", { name: "Check", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 7"]);

  // The scene goes on to the next condition: the answer was for base = “Oslo”, so it leaves the picture.
  const last = stepOf("any-condition");
  const caption = page.getByTestId("caption");
  let found = false;
  for (let t = Math.ceil(await sceneTime(page)); t < last.end && !found; t += 1) {
    await seek(page, t);
    found = /^day = “Fri” keeps/.test((await caption.textContent()) ?? "");
  }
  expect(found, "a moment with the caption about day = “Fri”").toBe(true);
  expect(await shownMatching(page, ANSWER)).toEqual([]);

  // Back at the end of the first question: the answer to the second question is not shown there.
  await seek(page, stepOf("predict-cut").end - 0.5);
  await expect(caption).toHaveText(/^6 stay/);
  expect(await shownMatching(page, ANSWER)).toEqual([]);
  expect(errors).toEqual([]);
});

/** What the page shows now: the time and the values of the person. */
async function stamp(page: Page): Promise<string> {
  return (await page.getByTestId("narration").getAttribute("data-stamp")) ?? "";
}

test("each click area changes something when the person presses it", async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  await openScene(page, SCENE, 0);
  const duration = Number(await scrubber(page).getAttribute("max"));
  const areas = page.getByTestId("stage").locator("button.hit");
  const dead: string[] = [];
  let pressed = 0;
  // Moments over the whole scene. The first and the last area of each moment are pressed with the keyboard.
  for (let t = 0.5; t < duration; t += 5) {
    await seek(page, t);
    const count = await areas.count();
    for (const index of count > 1 ? [0, count - 1] : count === 1 ? [0] : []) {
      const target = areas.nth(index);
      const label = (await target.getAttribute("aria-label")) ?? "";
      const before = await stamp(page);
      await target.focus();
      await page.keyboard.press("Enter");
      pressed += 1;
      if ((await stamp(page)) === before) {
        dead.push(`${label} at ${t} s`);
      }
      // The same press again takes the mark or the pick away.
      await areas.nth(index).focus();
      await page.keyboard.press("Enter");
    }
  }
  expect(dead).toEqual([]);
  // The check has pressed areas in many moments.
  expect(pressed).toBeGreaterThan(40);
  expect(errors).toEqual([]);
});

test("the question of step predict-cut has no areas for a pilot or a row of flies", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openQuestion(page, "predict-cut");
  // The question offers the marks, not the pointer.
  await expect(markArea(page, "Ada with OS1 on Mon")).toBeVisible();
  await expect(area(page, "Pilot: Bo")).toHaveCount(0);
  await expect(area(page, "Flight: KV3 on Tue")).toHaveCount(0);
  // Tab reaches no click area: the areas of the cells are for the pointer.
  for (let presses = 0; presses < TAB_LIMIT; presses += 1) {
    await page.keyboard.press("Tab");
    expect(await focusedArea(page)).toBeNull();
  }
  expect(errors).toEqual([]);
});

test("each of some drags in a row turns the camera by its full distance", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "two-values");
  const turn = panel(page).getByRole("slider", {
    name: "Turn of the tilted view (degrees)",
    exact: true,
  });
  const box = await page.getByTestId("stage").boundingBox();
  if (box === null) {
    throw new Error("The page has no picture.");
  }
  const drag = async (x: number, y: number, distance: number): Promise<number> => {
    const before = Number(await turn.inputValue());
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * x + distance, box.y + box.height * y, { steps: 10 });
    await page.mouse.up();
    await settle(page);
    return Number(await turn.inputValue()) - before;
  };
  // The first drag goes from the free ground at the left over the text. It must not select the text.
  await drag(0.12, 0.35, 90);
  expect(await page.evaluate(() => getSelection()?.isCollapsed ?? true)).toBe(true);
  // The next drags stay on the empty ground at the right, and between the two ends of the turn.
  const there = await drag(0.75, 0.85, -60);
  const back = await drag(0.75, 0.85, 60);
  expect(Math.abs(there)).toBeGreaterThan(10);
  expect(there + back).toBe(0);
  expect(errors).toEqual([]);
});

test("a button that goes up outside the picture ends the drag", async ({ page }) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "two-values");
  const state = controlState(page);
  const turn = panel(page).getByRole("slider", {
    name: "Turn of the tilted view (degrees)",
    exact: true,
  });
  const tilt = panel(page).getByRole("slider", { name: "Tilt (degrees)", exact: true });
  const turnBefore = await turn.inputValue();
  const tiltBefore = await tilt.inputValue();
  const box = await page.getByTestId("stage").boundingBox();
  if (box === null) {
    throw new Error("The page has no picture.");
  }
  // The button goes down just inside the lower edge. The pointer leaves the picture in small moves.
  const x = Math.round(box.x + box.width * 0.9);
  const y = Math.round(box.y + box.height - 3);
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let down = 3; down <= 15; down += 3) {
    await page.mouse.move(x, y + down);
  }
  await page.mouse.up();
  await expect(state).toHaveText(STEPS_CONTROL);

  // The pointer comes back over the picture with no button down: the camera does not turn.
  await page.mouse.move(x, y - 60, { steps: 6 });
  await page.mouse.move(x - 200, y - 240, { steps: 12 });
  await expect(turn).toHaveValue(turnBefore);
  await expect(tilt).toHaveValue(tiltBefore);
  await expect(state).toHaveText(STEPS_CONTROL);

  // A new drag still works.
  const from = await freePlace(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 60, from.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect(state).toHaveText(PERSON_CONTROLS);
  await expect(turn).not.toHaveValue(turnBefore);
  expect(errors).toEqual([]);
});

// ---- The answer buttons -------------------------------------------------------

test("Show me drops the marks that the person set before", async ({ page }) => {
  const errors = collectErrors(page);
  const step = await openQuestion(page, "predict-cut");
  const ask = page.getByTestId("ask");
  const question = await sceneTime(page);
  await press(page, markArea(page, "Ada with OS1 on Mon"));
  await press(page, markArea(page, "Chen with LM7 on Mon"));
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 2"]);

  // "Show me" is no answer. The marks were a part of an answer, so they go.
  await ask.getByRole("button", { name: "Show me", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual([]);
  await expect(controlState(page)).toHaveText(STEPS_CONTROL);
  await seek(page, step.end - 0.5);
  await expect(page.getByTestId("caption")).toHaveText(/^6 stay/);
  expect(await shownMatching(page, ANSWER)).toEqual([]);

  // Back at the question, no cell has a mark.
  await seek(page, question);
  await expect(ask).toBeVisible();
  expect(await markedCells(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("Check with an empty field drops the number from before, and the marks are the answer", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openQuestion(page, "predict-cut");
  const ask = page.getByTestId("ask");
  const field = ask.getByRole("spinbutton");
  const question = await sceneTime(page);
  await field.fill("12");
  await ask.getByRole("button", { name: "Check", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 12"]);

  // The person goes back, removes the number and marks one cell.
  await seek(page, question);
  await expect(field).toHaveValue("12");
  await field.fill("");
  await press(page, markArea(page, "Ada with OS1 on Mon"));
  await ask.getByRole("button", { name: "Check", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual(["your answer: 1"]);

  // The person goes back again, removes the mark too, and checks with nothing.
  await seek(page, question);
  await expect(field).toHaveValue("");
  await press(page, markArea(page, "Ada with OS1 on Mon"));
  expect(await markedCells(page)).toEqual([]);
  await ask.getByRole("button", { name: "Check", exact: true }).click();
  await expectWentOn(page);
  await expect.poll(() => shownMatching(page, ANSWER)).toEqual([]);
  expect(errors).toEqual([]);
});

// ---- The values of a link -----------------------------------------------------

test("a link with values of the person keeps them when the page opens where the person stopped", async ({
  page,
}) => {
  const errors = collectErrors(page);
  // The person stops in the free part at the end of the scene and leaves the page.
  const step = await openStep(page, "any-condition");
  const stopped = Math.floor(step.end) - 1;
  await seek(page, stopped);
  const test1 = panel(page).getByRole("slider", { name: "Test of the condition", exact: true });
  await expect(test1).toBeVisible();

  // A link without a moment, with a value for a control of that part.
  await page.goto(`/?${new URLSearchParams({ scene: SCENE, "set.sift": "0.4" })}`);
  await settle(page);
  await expect(scrubber(page)).toHaveValue(String(stopped));
  await expect(test1).toHaveValue("0.4");
  await expect(controlState(page)).toHaveText(PERSON_CONTROLS);
  // The link with the moment gives the same page.
  const withoutMoment = await stamp(page);
  await page.goto(
    `/?${new URLSearchParams({ scene: SCENE, t: String(stopped), "set.sift": "0.4" })}`,
  );
  await settle(page);
  expect(await stamp(page)).toBe(withoutMoment);
  expect(errors).toEqual([]);
});

// ---- The camera and the posts -------------------------------------------------

test("a drag that starts while the camera of the step moves starts from the picture of that moment", async ({
  page,
}) => {
  const errors = collectErrors(page);
  // The camera of this step goes from the view from above to the tilted view.
  await openStep(page, "two-values");
  const tilt = panel(page).getByRole("slider", { name: "Tilt (degrees)", exact: true });
  const above = Number(await tilt.inputValue());
  const from = await freePlace(page);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // The person holds the button and does not move. The camera of the step tilts.
  await expect.poll(async () => Number(await tilt.inputValue())).toBeLessThan(above - 15);
  // A move to the side starts the drag. It changes the turn only.
  await page.mouse.move(from.x + 3, from.y);
  await page.mouse.move(from.x + 8, from.y);
  await page.mouse.up();
  await expect(controlState(page)).toHaveText(PERSON_CONTROLS);
  // The tilt is the tilt of the moment of the move, not the tilt of the moment of the press.
  expect(Number(await tilt.inputValue())).toBeLessThan(above - 10);
  expect(errors).toEqual([]);
});

/** The highest place of the 3D canvas that is not background, in page pixels. */
async function highestDrawnPlace(page: Page): Promise<{ x: number; y: number }> {
  const canvas = page.getByTestId("stage").locator("canvas");
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error("The page has no picture.");
  }
  const picture = (await canvasAlone(page)).toString("base64");
  const found = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const surface = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = surface.getContext("2d");
    if (context === null) {
      return null;
    }
    context.drawImage(bitmap, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    // The frame of the picture has round corners, so the search stays inside it.
    const EDGE = 8;
    const background = (EDGE * width + EDGE) * 4;
    const differs = (index: number): boolean =>
      Math.abs((data[index] ?? 0) - (data[background] ?? 0)) +
        Math.abs((data[index + 1] ?? 0) - (data[background + 1] ?? 0)) +
        Math.abs((data[index + 2] ?? 0) - (data[background + 2] ?? 0)) >
      60;
    for (let y = EDGE; y < height - EDGE; y += 1) {
      for (let x = EDGE; x < width - EDGE; x += 1) {
        if (differs((y * width + x) * 4)) {
          return { x: x / width, y: y / height };
        }
      }
    }
    return null;
  }, picture);
  if (found === null) {
    throw new Error("The canvas shows only background.");
  }
  return { x: box.x + found.x * box.width, y: box.y + found.y * box.height };
}

test("a click on the top of the highest post selects the cell of that post", async ({ page }) => {
  const errors = collectErrors(page);
  // The posts are up and the view is tilted. The highest place of the picture
  // is the top of a post in the last row of flies: no cell is behind it.
  await openLastMoment(page, "two-values");
  const last = FLIGHTS.at(-1);
  if (last === undefined) {
    throw new Error("The example has no row of flies.");
  }
  const inLastRow = new RegExp(`^Cell: \\w+ with ${last.code} on ${last.day}$`);
  const pressed = page
    .getByTestId("stage")
    .locator('button.hit[aria-pressed="true"][aria-label^="Cell: "]');
  // The cell that the step points at is not in the last row.
  await expect(pressed).toHaveCount(1);
  await expect(pressed).not.toHaveAttribute("aria-label", inLastRow);
  const top = await highestDrawnPlace(page);
  // A few pixels below the top edge of the post.
  await page.mouse.click(top.x + 1, top.y + 5);
  await expect(pressed).toHaveCount(1);
  await expect(pressed).toHaveAttribute("aria-label", inLastRow);
  await expect(controlState(page)).toHaveText(PERSON_CONTROLS);
  expect(errors).toEqual([]);
});

// ---- The focus ------------------------------------------------------------------

/** The part of the canvas that has a bright color: not grey, not black, and not a post that is like dark glass. */
async function brightPart(page: Page): Promise<number> {
  const picture = (await canvasAlone(page)).toString("base64");
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const surface = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = surface.getContext("2d");
    if (context === null) {
      return Number.NaN;
    }
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let bright = 0;
    for (let index = 0; index < data.length; index += 4) {
      const color = [data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0];
      if (Math.max(...color) > 140 && Math.max(...color) - Math.min(...color) > 60) {
        bright += 1;
      }
    }
    return bright / (data.length / 4);
  }, picture);
}

test("only the posts of the cell that is pointed at are bright, until the person lets it go", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openLastMoment(page, "two-values");
  const pressed = page
    .getByTestId("stage")
    .locator('button.hit[aria-pressed="true"][aria-label^="Cell: "]');
  await expect(pressed).toHaveCount(1);
  const oneCell = await brightPart(page);
  expect(oneCell).toBeGreaterThan(0);
  // A click on the cell lets it go.
  await press(page, pressed);
  await expect(pressed).toHaveCount(0);
  await settle(page);
  // One of 30 cells was bright, and now all are. Some posts hide a part of others.
  expect(await brightPart(page)).toBeGreaterThan(oneCell * 8);
  expect(errors).toEqual([]);
});

// ---- The text in the picture ------------------------------------------------------

test("the formula is in the picture, and on a phone it is below the caption", async ({ page }) => {
  await openStep(page, "product");
  const inPicture = page.getByTestId("stage").getByTestId("formula");
  await expect(shownFormula(page)).toHaveCount(1);
  await expect(inPicture).toBeVisible();
  const wide = await formulaText(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await settle(page);
  await expect(shownFormula(page)).toHaveCount(1);
  await expect(inPicture).toBeHidden();
  expect(await formulaText(page)).toBe(wide);
  // The letters are as large as the letters of the caption, or larger.
  const sizeOf = (place: Locator): Promise<number> =>
    place.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  const letters = await sizeOf(shownFormula(page).locator(".katex"));
  expect(letters).toBeGreaterThanOrEqual(await sizeOf(page.getByTestId("caption")));
});

test("the caption is in the window of a tablet, at the longest caption", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  const step = await openLastMoment(page, "product");
  expect(step.end).toBeGreaterThan(0);
  const caption = await page.getByTestId("caption").boundingBox();
  if (caption === null) {
    throw new Error("The page has no caption.");
  }
  expect(caption.y + caption.height).toBeLessThanOrEqual(768);
});

/** The texts of the picture that lie on another text, or that the edge of the picture cuts. */
async function textFaults(page: Page): Promise<string[]> {
  return page.getByTestId("stage").evaluate((stage) => {
    const picture = stage.getBoundingClientRect();
    // One hundredth of the height of the picture.
    const unit = picture.height / 100;
    const texts = [...stage.querySelectorAll(".tag")]
      .filter((tag) => Number(getComputedStyle(tag).opacity) > 0.15)
      .map((tag) => ({ text: tag.textContent, box: tag.getBoundingClientRect() }));
    const formula = [...stage.querySelectorAll(".katex-html .katex-base")].map((base) => ({
      text: "the formula",
      box: base.getBoundingClientRect(),
    }));
    const all = [...texts, ...formula];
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
        if (!twoParts && width > 0.2 * unit && height > 0.9 * unit) {
          problems.push(`"${a.text}" lies on "${b.text}"`);
        }
      }
    }
    return problems;
  });
}

test("no text of the picture lies on another text or is cut, at 5 moments of each step", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openScene(page, SCENE, 0);
  const wrong: string[] = [];
  for (const step of await readSteps(page)) {
    for (const part of [0.02, 0.25, 0.5, 0.75, 0.98]) {
      const t = step.start + (step.end - step.start) * part;
      await seek(page, t);
      const found = await textFaults(page);
      wrong.push(...found.map((problem) => `${t.toFixed(1)} s: ${problem}`));
    }
  }
  expect(wrong).toEqual([]);
  expect(errors).toEqual([]);
});

test("in the free part, no text lies on another text or is cut", async ({ page }) => {
  const errors = collectErrors(page);
  await openScene(page, SCENE, 0);
  const t = ((await readSteps(page)).at(-1)?.end ?? 0) - 0.5;
  const tilted = { posts: "1", pitch: "42", yaw: "-22" };
  const larger = { extraPilot: "1", extraFlight: "1" };
  const states: Record<string, string>[] = [
    // From above: the longest formula, the large example, and one more row in each relation.
    { baseOslo: "1", dayFri: "1", negate: "1" },
    { large: "1" },
    { ...larger, pickP: "5", pickF: "6" },
    // Tilted: a pointed cell with two ids, with a word and a constant, and with two comparisons.
    { ...tilted, baseOslo: "0", pickP: "3", pickF: "3" },
    { ...tilted, idMatch: "0", baseOslo: "1", pickP: "3", pickF: "0" },
    { ...tilted, idMatch: "0", baseOslo: "0", dayFri: "1", pickP: "3", pickF: "4" },
    { ...tilted, ...larger, yaw: "-35", baseOslo: "1", pickP: "5", pickF: "6" },
  ];
  const wrong: string[] = [];
  for (const state of states) {
    const set = Object.entries(state).map(([name, value]) => [`set.${name}`, value]);
    const query = new URLSearchParams([["scene", SCENE], ["t", String(t)], ...set]);
    await page.goto(`/?${query}`);
    await settle(page);
    wrong.push(...(await textFaults(page)).map((fault) => `${JSON.stringify(state)}: ${fault}`));
  }
  expect(wrong).toEqual([]);
  expect(errors).toEqual([]);
});

// ---- The layout ---------------------------------------------------------------

test("the controls keep their place when the words change their length", async ({ page }) => {
  const errors = collectErrors(page);
  await openScene(page, SCENE, 0);
  const tops = new Map<number, number>();
  for (const step of await readSteps(page)) {
    // The start, the middle and the end of each step: the caption and the formula change.
    for (const t of [step.start, (step.start + step.end) / 2, step.end - 0.5]) {
      await seek(page, t);
      const box = await panel(page).boundingBox();
      if (box === null) {
        throw new Error("The page has no controls.");
      }
      tops.set(Math.round(box.y), t);
    }
  }
  // A second click at the same place then hits the same control.
  expect([...tops.keys()]).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("the picture keeps its size when the page gets a scrollbar", async ({
  playwright,
  baseURL,
}) => {
  // The usual test browser hides scrollbars. This one shows them, if the system has them.
  const executablePath = process.env.PW_CHROMIUM_PATH;
  const browser = await playwright.chromium.launch({
    ignoreDefaultArgs: ["--hide-scrollbars"],
    ...(executablePath === undefined ? {} : { executablePath }),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      ...(baseURL === undefined ? {} : { baseURL }),
    });
    await openScene(page, SCENE, 0);
    const stage = page.getByTestId("stage");
    const short = await stage.boundingBox();
    // The free part at the end has a long list of controls: the page is longer than the window.
    const end = (await readSteps(page)).at(-1)?.end ?? 0;
    await seek(page, end - 1);
    const long = await stage.boundingBox();
    const scrolls = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight,
    );
    expect(scrolls, "the page with the long list is longer than the window").toBe(true);
    expect(long?.width).toBe(short?.width);
    expect(long?.x).toBe(short?.x);
  } finally {
    await browser.close();
  }
});

// ---- The controls that a moment offers ------------------------------------------

test("the cells of step any-condition take a mark only when the question is asked", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const step = await openStep(page, "any-condition");
  const ask = page.getByTestId("ask");
  const markAreas = page.getByTestId("stage").getByRole("button", { name: /^Mark the cell: / });
  // The first moment says that all cells are back. It asks nothing.
  await expect(ask).toBeHidden();
  await expect(markAreas).toHaveCount(0);

  await seekQuestion(page, step);
  await expect(ask).toBeVisible();
  await expect(markAreas).toHaveCount(PILOTS.length * FLIGHTS.length);
  expect(errors).toEqual([]);
});

test("step join offers its two choices only when they change the picture", async ({ page }) => {
  const errors = collectErrors(page);
  const step = await openStep(page, "join");
  const forms = panel(page).getByRole("group", { name: "Write it as", exact: true });
  const kept = panel(page).getByRole("group", { name: "The result table keeps", exact: true });
  // The step starts with the definition of the join. No choice can change it.
  await expect(page.getByTestId("caption")).toContainText("The formula defines it");
  await expect(forms).toHaveCount(0);
  await expect(kept).toHaveCount(0);
  // A cell still answers a click.
  await expect(area(page, "Cell: Ada with OS1 on Mon")).toHaveCount(1);

  // At the end the result table is there, and both choices change something.
  await seek(page, step.end - 0.5);
  await expect(forms).toHaveCount(1);
  await expect(kept).toHaveCount(1);
  expect(errors).toEqual([]);
});
