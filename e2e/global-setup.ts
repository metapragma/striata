import { mkdir, rm } from "node:fs/promises";
import { SCREENSHOT_DIR } from "./paths";

/** Removes the screenshots of the run before, so that the folder shows only this run. */
export default async function globalSetup(): Promise<void> {
  await rm(SCREENSHOT_DIR, { recursive: true, force: true });
  await mkdir(SCREENSHOT_DIR, { recursive: true });
}
