/**
 * Writes pictures of a scene for eyes: some frames on each sheet, for a computer and
 * for a phone, and all sentences of the scene with their times.
 *
 *   pnpm look <scene id> [--every <seconds>] [--from <seconds>] [--to <seconds>]
 *
 * The files are in artifacts/look/<scene id>/. A short time between the frames, such as
 * `--from 12 --to 14 --every 0.1`, shows a motion that looks wrong.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const FORMS = [
  { name: "wide", width: 1280, height: 900, columns: 3, rows: 3 },
  { name: "phone", width: 390, height: 780, columns: 6, rows: 2 },
];

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    every: { type: "string", default: "2" },
    from: { type: "string", default: "0" },
    to: { type: "string", default: "Infinity" },
  },
});
const [id] = positionals;
const [every, from, to] = [values.every, values.from, values.to].map(Number);
if (id === undefined || !(every > 0) || !(from >= 0) || !(to >= from)) {
  process.stderr.write("Use: pnpm look <scene id> [--every 2] [--from 0] [--to 90]\n");
  process.exit(1);
}

const folder = path.resolve(import.meta.dirname, "..", "artifacts", "look", id);
await rm(folder, { recursive: true, force: true });
await mkdir(folder, { recursive: true });

const server = await createServer({ server: { port: 0, host: "127.0.0.1" }, logLevel: "error" });
const executablePath = process.env.PW_CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : {});

function fileOf(name) {
  const file = path.join(folder, name);
  process.stdout.write(`${path.relative(process.cwd(), file)}\n`);
  return file;
}

async function openScene({ width, height }) {
  const page = await browser.newPage({ viewport: { width, height } });
  const { port } = server.httpServer.address();
  await page.goto(`http://127.0.0.1:${port}/?scene=${encodeURIComponent(id)}&t=0`);
  const message = page.getByRole("alert");
  const slider = page.getByRole("region", { name: "Playback", exact: true }).getByRole("slider");
  await slider.or(message).first().waitFor();
  if (await message.isVisible()) {
    throw new Error(await message.innerText());
  }
  return { page, slider, end: Number(await slider.getAttribute("max")) };
}

/** Waits until the picture on the page is the picture of the moment that the page shows. */
async function settle(page) {
  await page.waitForFunction(() => {
    const words = document.querySelector('[data-testid="narration"]');
    const stage = document.querySelector('[data-testid="stage"]');
    return stage?.getAttribute("data-drawn") === words?.getAttribute("data-stamp");
  });
  await page.evaluate(() => document.fonts.ready);
}

async function writeFrames(form) {
  const { page, slider, end } = await openScene(form);
  const last = Math.min(to, end);
  const frames = [];
  for (let i = 0; from + i * every < last + every; i += 1) {
    const t = Number(Math.min(from + i * every, last).toFixed(3));
    await slider.fill(`${t}`);
    await slider.blur();
    await settle(page);
    const picture = await page.screenshot({ type: "jpeg", quality: 85 });
    frames.push({ t, picture: picture.toString("base64") });
  }
  await page.close();
  const size = form.columns * form.rows;
  for (let i = 0; i < frames.length; i += size) {
    const number = String(i / size + 1).padStart(2, "0");
    await writeSheet(`${form.name}-${number}.png`, frames.slice(i, i + size), form);
  }
}

/** Puts some frames on one picture, each with its time. */
async function writeSheet(name, frames, { width, height, columns }) {
  const cells = frames.map(
    ({ t, picture }) =>
      `<figure><figcaption>${t} s</figcaption><img src="data:image/jpeg;base64,${picture}"></figure>`,
  );
  const page = await browser.newPage({
    viewport: { width: columns * Math.min(width, 640), height },
  });
  await page.setContent(`<style>
    body { margin: 0; display: grid; grid-template-columns: repeat(${columns}, 1fr); gap: 4px }
    figure { margin: 0 } figcaption { font: 14px sans-serif } img { display: block; width: 100% }
  </style>${cells.join("")}`);
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
  await page.screenshot({ path: fileOf(name), fullPage: true });
  await page.close();
}

/** Every sentence is in this list, also one that shows for less time than there is between two frames. */
async function writeWords() {
  const { page, slider, end } = await openScene({ width: 1280, height: 900 });
  const lines = [];
  let last = "";
  for (let t = 0; t < end + 0.5; t += 0.5) {
    // The end of a step is the first moment of the next one, so read a little after it.
    await slider.fill(`${Math.min(t + 0.01, end)}`);
    const [step, caption, question] = await page.evaluate(
      (all) => all.map((one) => document.querySelector(one)?.textContent ?? ""),
      [
        ".step-name > :last-child",
        '[data-testid="caption"]',
        '[data-testid="ask"] :is(label, legend)',
      ],
    );
    const line = `${step} | ${caption}${question === "" ? "" : ` [it waits for an answer to: ${question}]`}`;
    if (line !== last) {
      lines.push(`${Math.min(t, end)} s: ${line}`);
      last = line;
    }
  }
  await page.close();
  await writeFile(fileOf("words.txt"), `${lines.join("\n")}\n`);
}

try {
  await server.listen();
  await Promise.all([...FORMS.map(writeFrames), writeWords()]);
} finally {
  await browser.close();
  await server.close();
}
