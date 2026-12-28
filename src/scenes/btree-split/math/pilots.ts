/** The rows of the scene. The first five are the pilots of the scene "Join: look it up". The data is our own. */
import { insert, type Moment, type Page } from "./tree";

export const NAMES: Readonly<Record<number, string>> = {
  10: "Ada",
  20: "Bo",
  30: "Chen",
  40: "Dara",
  50: "Eli",
  60: "Finn",
  70: "Gus",
  35: "Hana",
  80: "Ivo",
  25: "Jun",
  5: "Kim",
  45: "Lea",
  15: "Max",
  55: "Nia",
};

/** The first page. */
export const START: Page = { kind: "rows", key: "first", rows: [10, 20, 30, 40] };

/** The rows that come after that, in this order. The last one fills the page of signs, too. */
export const COMING = [50, 60, 70, 35, 80, 25, 5, 45, 15, 55] as const;

export type Coming = (typeof COMING)[number];

/** The moments of each insertion, by the id of the row. */
export const STORY: ReadonlyMap<number, readonly Moment[]> = (() => {
  const story = new Map<number, readonly Moment[]>();
  let tree: Page = START;
  for (const id of COMING) {
    const moments = insert(tree, id);
    story.set(id, moments);
    tree = moments.at(-1)?.tree ?? tree;
  }
  return story;
})();

/** The tree after the last insertion. */
export const FINAL: Page = [...STORY.values()].at(-1)?.at(-1)?.tree ?? START;
