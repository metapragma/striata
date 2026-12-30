import { expect, type Page, test } from "@playwright/test";
import { collectErrors, openScene, readSteps, scrubber, seek, settle } from "./helpers";
import { SCENES } from "./scene-list";

const IN_BOOKS = SCENES.filter(({ source }) => source !== null);

const ALL = { name: "All scenes", exact: true } as const;
const NEXT = { name: "Next scene", exact: true } as const;

const titleOf = (page: Page) => page.getByRole("heading", { level: 1 });

/** The links to scenes on the start page, in their order. */
const cards = (page: Page) => page.locator("a[data-scene-id]");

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
  await expect(page.locator(`a[data-scene-id="${seen.at(-1)}"]`).first()).toBeFocused();
  await samePage();
  expect(errors).toEqual([]);
});

/** A computer, a tablet, a phone, a small phone, and a phone on its side. */
const WINDOWS = [
  { width: 1280, height: 900 },
  { width: 1024, height: 768 },
  { width: 800, height: 600 },
  { width: 768, height: 1024 },
  { width: 390, height: 780 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
];

test("the start of a scene names the scenes to see first, and the end has a link in the window", async ({
  page,
}) => {
  test.setTimeout(20_000 * SCENES.length);
  const errors = collectErrors(page);
  let named = 0;
  for (const scene of IN_BOOKS) {
    const before = SCENES.filter(({ id }) => scene.first.includes(id));
    for (const size of WINDOWS) {
      await test.step(`${scene.id}, ${size.width} px`, async () => {
        await page.setViewportSize(size);
        await openScene(page, scene.id, 0);
        const [first] = before;
        if (first !== undefined) {
          named += 1;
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
        await goToEnd(page);
        const transport = page.getByRole("region", { name: "Playback", exact: true });
        const forward = transport.getByRole("link").first();
        await expect(forward).toBeInViewport({ ratio: 1 });
        await expect(forward).toHaveText(/^(Next scene|All scenes)$/);
      });
    }
  }
  // The normalization scenes need the join. Without such a scene, this test checks less.
  expect(named).toBeGreaterThan(0);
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
