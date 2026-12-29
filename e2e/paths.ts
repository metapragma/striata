import path from "node:path";

/**
 * Screenshots for a person or a model to look at. The tests write them and do
 * not compare them with stored pictures.
 */
export const SCREENSHOT_DIR = path.resolve(import.meta.dirname, "..", "artifacts", "screenshots");
