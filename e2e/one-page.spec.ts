import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers";
import { SCENES } from "./scene-list";

/**
 * `pnpm build:page` puts the app into one file. A place for such a file can show it in a
 * frame without rights: it has no server, no other files, and no storage.
 */
test("the app as one file works in a frame that has only scripts", async ({ page }) => {
  const errors = collectErrors(page);
  const folder = await mkdtemp(path.join(tmpdir(), "one-page-"));
  try {
    const vite = ["exec", "vite", "build", "--config", "vite.page.config.ts", "--outDir", folder];
    await promisify(execFile)("pnpm", vite);
    const files = new Map([
      [
        "http://one.test/",
        '<!doctype html><title>Outer</title><iframe sandbox="allow-scripts" src="page.html" width="1200" height="850"></iframe>',
      ],
      ["http://one.test/page.html", await readFile(path.join(folder, "index.html"), "utf8")],
    ]);
    const requests: string[] = [];
    await page.route(/^http/, async (route) => {
      const url = route.request().url();
      requests.push(url);
      const body = files.get(url);
      await (body === undefined
        ? route.abort()
        : route.fulfill({ contentType: "text/html", body }));
    });
    await page.goto("http://one.test/");
    const app = page.frameLocator("iframe");

    const first = app.locator("a[data-scene-id]").first();
    await expect(first).toBeVisible();
    const title = (await first.textContent()) ?? "";
    expect(SCENES.map((scene) => scene.title)).toContain(title);
    await first.click();
    await expect(app.getByRole("heading", { level: 1 })).toHaveText(title);

    // The scene draws and plays, and its end leads to the next one.
    const stage = app.getByTestId("stage");
    await expect(stage).toHaveAttribute("data-drawn", /./);
    await app.getByRole("button", { name: "Play", exact: true }).click();
    const time = app.getByRole("region", { name: "Playback", exact: true }).getByRole("slider");
    await expect.poll(async () => Number(await time.inputValue())).toBeGreaterThan(0);
    await time.fill((await time.getAttribute("max")) ?? "");
    await app.getByRole("link", { name: "Next scene", exact: true }).click();
    await expect(app.getByRole("heading", { level: 1 })).not.toHaveText(title);
    await expect(stage).toHaveAttribute("data-drawn", /./);

    expect(requests).toEqual([...files.keys()]);
    expect(errors).toEqual([]);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
