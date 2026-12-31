import { expect, type Page, test } from "@playwright/test";
import { collectErrors, openScene, readSteps, scrubber, seek, settle } from "./helpers";
import { SCENES } from "./scene-list";

const IN_BOOKS = SCENES.filter(({ source }) => source !== null);

const ALL = { name: "All scenes", exact: true } as const;
const NEXT = { name: "Next scene", exact: true } as const;

const titleOf = (page: Page) => page.getByRole("heading", { level: 1 });

/** The links to scenes in the list of the start page, in their order. */
const cards = (page: Page) => page.locator(".shelf a[data-scene-id]");

async function idsOnStartPage(page: Page): Promise<string[]> {
  await expect(cards(page).first()).toBeVisible();
  return cards(page).evaluateAll((links) =>
    links.map((a) => a.getAttribute("data-scene-id") ?? ""),
  );
}

/** The scene that is open now, after its picture is drawn. */
async function openSceneId(page: Page): Promise<string> {
  await settle(page);
  return (await page.getByRole("main").getAttribute("data-scene-id")) ?? "";
}

/** Moves the open scene to its last moment. */
async function goToEnd(page: Page): Promise<void> {
  await seek(page, Number(await scrubber(page).getAttribute("max")));
}

/** A link in the app must not load the page again. The mark goes away if the page does it. */
async function markPage(page: Page): Promise<() => Promise<void>> {
  await page.evaluate(() => document.documentElement.setAttribute("data-same-page", ""));
  return () => expect(page.locator("html[data-same-page]")).toHaveCount(1);
}

test("the start page shows each scene of a book with its question", async ({ page }) => {
  const errors = collectErrors(page);
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/");
    await expect(page).toHaveTitle("striata");
    // A scene that serves two books is there two times.
    const shown = [...new Set(await idsOnStartPage(page))];
    expect(shown.toSorted()).toEqual(IN_BOOKS.map(({ id }) => id).toSorted());
    for (const { title, question } of IN_BOOKS) {
      const card = page.locator(".scene-card").filter({ hasText: title }).first();
      await expect(card).toContainText(question);
      await expect(card).toContainText(/\d+ (min|s)/);
    }
    const tooWide = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(tooWide, `${width} px`).toBe(false);
  }
  expect(errors).toEqual([]);
});

test("the end of each scene leads to the next one, and the last one to the start page", async ({
  page,
}) => {
  test.setTimeout(10_000 * SCENES.length);
  const errors = collectErrors(page);
  await page.goto("/");
  const order = await idsOnStartPage(page);
  const samePage = await markPage(page);
  const [first = ""] = order;
  await page.locator(`a[data-scene-id="${first}"]`).first().click();

  const seen: string[] = [];
  for (;;) {
    const id = await openSceneId(page);
    seen.push(id);
    const { title = "" } = SCENES.find((scene) => scene.id === id) ?? {};
    await expect(titleOf(page)).toHaveText(title);
    await expect(page).toHaveTitle(`${title} · striata`);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(scrubber(page)).toHaveValue("0");
    await goToEnd(page);
    const transport = page.getByRole("region", { name: "Playback", exact: true });
    const next = transport.getByRole("link", NEXT);
    if ((await next.count()) === 0) {
      await transport.getByRole("link", ALL).click();
      break;
    }
    const card = page.getByRole("region", NEXT).locator("a[data-scene-id]");
    const nextId = (await card.getAttribute("data-scene-id")) ?? "";
    expect(seen).not.toContain(nextId);
    await next.click();
    await expect(page.locator(`main[data-scene-id="${nextId}"]`)).toBeVisible();
  }
  // The person stays in one book, and sees its scenes in the order of the start page.
  expect(seen).toEqual(order.filter((id) => seen.includes(id)).slice(0, seen.length));
  expect(seen.length).toBeGreaterThan(1);
  // The person goes on at the scene that they came from.
  const last = page.locator(`.shelf a[data-scene-id="${seen.at(-1)}"]`).first();
  await expect(last).toBeFocused();
  await expect(last).toBeInViewport();
  await samePage();
  expect(errors).toEqual([]);
});

test("the start page knows what the person has seen, and offers the scene to go on with", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const goOn = page.getByRole("region", { name: "Go on", exact: true });
  const card = (id: string) => page.locator(".shelf .scene-card").filter({ has: idLink(id) });
  const idLink = (id: string) => page.locator(`a[data-scene-id="${id}"]`);
  await page.goto("/");
  const [first = "", second = "", third = ""] = await idsOnStartPage(page);
  await expect(goOn).toHaveCount(0);

  // A scene that is not finished shows what is left of it.
  await openScene(page, first, 0);
  await seek(page, 7);
  await page.getByRole("link", ALL).first().click();
  const seconds = SCENES.find(({ id }) => id === first)?.seconds ?? 0;
  await expect(card(first)).toContainText(`${seconds - 7} s left`);
  await expect(goOn.locator(idLink(first))).toBeVisible();
  await expect(cards(page).first()).toBeFocused();

  // After a finished scene, the next one follows. It stays a seen scene, also if it starts again.
  await goOn.locator(idLink(first)).click();
  await settle(page);
  await goToEnd(page);
  await seek(page, 3);
  await page.getByRole("link", ALL).first().click();
  await expect(card(first)).toContainText("seen");
  await expect(goOn.locator(idLink(second))).toBeVisible();
  await expect(card(second)).not.toContainText(/seen|left/);

  // The browser keeps this. A scene that the person saw is not offered again, also after a
  // second look at a part of it.
  await goOn.locator(idLink(second)).click();
  await settle(page);
  await goToEnd(page);
  await page.goto("about:blank");
  await page.goto("/");
  await expect(card(second)).toContainText("seen");
  await expect(goOn.locator(idLink(third))).toBeVisible();
  await card(second).locator("a").click();
  await settle(page);
  await seek(page, 3);
  await page.getByRole("link", ALL).first().click();
  await expect(card(second)).toContainText("seen");
  await expect(goOn.locator(idLink(third))).toBeVisible();
  expect(errors).toEqual([]);
});

test("a button of the start page goes to a book, also with the keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(cards(page).first()).toBeVisible();
  const buttons = page.getByRole("navigation", { name: "Books" }).getByRole("button");
  const shelves = page.locator(".shelf");
  await expect(buttons).toHaveCount(await shelves.count());
  const name = (await buttons.nth(1).textContent()) ?? "";
  const title = shelves.nth(1).getByRole("heading", { level: 2, name, exact: true });
  await expect(title).not.toBeInViewport();
  await buttons.nth(1).press("Enter");
  await expect(title).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(shelves.nth(1).locator("a").first()).toBeFocused();
});

test("a film that stands shows the first motion of a step, and then it stands again", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const time = async () => Number(await scrubber(page).inputValue());
  await openScene(page, "join-look-up", 0);
  const [, , third, fourth] = await readSteps(page);
  if (third === undefined || fourth === undefined) {
    throw new Error("The scene has too few steps.");
  }
  await seek(page, third.start - 1);
  await button("Next step").click();
  await expect(button("Pause")).toBeVisible();
  await expect.poll(time).toBe(third.still);
  await expect(button("Play")).toBeVisible();

  // From one step to the next one and back, a person comes to the same picture.
  await button("Next step").click();
  await expect.poll(time).toBeGreaterThan(fourth.start);
  await button("Pause").click();
  await seek(page, fourth.still);
  await button("Previous step").click();
  await expect(button("Play")).toBeVisible();
  expect(await time()).toBe(third.still);

  // A film that plays goes on.
  await button("Play").click();
  await button("Next step").click();
  await expect.poll(time, { timeout: 30_000 }).toBeGreaterThan(fourth.still + 0.2);
  await expect(button("Pause")).toBeVisible();
  await button("Pause").click();

  // Without motion, a person comes to the same picture at once.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seek(page, third.start - 1);
  await button("Next step").click();
  expect(await time()).toBe(third.still);
  await expect(button("Play")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the keyboard goes from the last step to the next scene and back", async ({ page }) => {
  const errors = collectErrors(page);
  await openScene(page, "join-look-up", 0);
  const last = (await readSteps(page)).at(-1);
  await seek(page, last?.start ?? 0);
  await page.getByRole("button", { name: "Next step", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", NEXT)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(titleOf(page)).not.toHaveText("Join: look it up");
  await settle(page);
  // The first key in the new scene is at its start, and not at its end.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("main").locator("a, button").first()).toBeFocused();
  await page.goBack();
  await expect(titleOf(page)).toHaveText("Join: look it up");
  expect(errors).toEqual([]);
});

test("a scene opens where the person stopped, and a finished scene starts again", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openScene(page, "join-look-up", 0);
  const open = async (): Promise<string> => {
    await page.goto("/#join-look-up");
    await settle(page);
    return scrubber(page).inputValue();
  };
  await seek(page, 7);
  await page.goto("about:blank");
  await expect.poll(open).toBe("7");
  await goToEnd(page);
  await page.goto("about:blank");
  expect(await open()).toBe("0");
  // The saved moment comes a little after the scene. It must not move a finished scene.
  await page.waitForLoadState("networkidle");
  await expect(scrubber(page)).toHaveValue("0");
  expect(errors).toEqual([]);
});

test("an address without a scene has a message and a way back", async ({ page }) => {
  await page.goto("/#no-such-scene");
  await expect(page.getByRole("alert")).toContainText("no-such-scene");
  await expect(page).toHaveTitle("striata");
  await page.getByRole("link", ALL).click();
  await expect(cards(page).first()).toBeVisible();
});
