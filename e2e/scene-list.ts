import { readdirSync } from "node:fs";
import path from "node:path";
import type { SceneListing } from "../src/scenes/types";

/** What the tests know of a scene before they open it. */
export type ListedScene = Pick<
  SceneListing,
  "id" | "title" | "question" | "source" | "first" | "seconds"
>;

const FOLDER = path.resolve(import.meta.dirname, "..", "src", "scenes");

/**
 * All scenes, from the `listing.ts` files in the scene folders. A new scene gets all
 * tests without a change here. The start page is no source for this list: it does not
 * show the scenes without a book.
 */
export const SCENES: readonly ListedScene[] = await Promise.all(
  readdirSync(FOLDER, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(async ({ name }) => {
      const file: { listing: ListedScene } = await import(path.join(FOLDER, name, "listing.ts"));
      return file.listing;
    }),
);

const only = process.env.ONLY_SCENES?.split(" ").filter((id) => id !== "");
const unknown = only?.filter((id) => !SCENES.some((scene) => scene.id === id)) ?? [];
if (unknown.length > 0) {
  throw new Error(`ONLY_SCENES names scenes that are not there: ${unknown.join(", ")}.`);
}

/** The scenes that the rules for every scene look at. `ONLY_SCENES="a b"` names them, else all: see `scripts/scope.ts`. */
export const CHECKED = SCENES.filter(({ id }) => only === undefined || only.includes(id));
