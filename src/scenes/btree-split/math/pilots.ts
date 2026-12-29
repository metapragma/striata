/** The rows of the scene. The first five are the pilots of the scene "Join: look it up". The data is our own. */
import { insert, type Moment, type Page, pagesOfRows, signsOf } from "./tree";

export interface Pilot {
  readonly id: number;
  readonly name: string;
}

const NAMES: Readonly<Record<number, string>> = {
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

export function pilotWith(id: number): Pilot {
  const name = NAMES[id];
  if (name === undefined) {
    throw new Error(`Row ${id} has no name.`);
  }
  return { id, name };
}

/** The first page. */
export const START: Page = { kind: "rows", key: "first", rows: [10, 20, 30, 40] };

/** The rows that come after that, in this order. Row 15 fills the page of signs. */
const COMING = [50, 60, 70, 35, 80, 25, 5, 45, 15, 55] as const;

/** One row comes: the tree before it, and all moments until no page is too full. */
export interface Arrival {
  readonly id: number;
  readonly before: Page;
  readonly moments: readonly Moment[];
}

/** The tree after an arrival. */
export const after = ({ before, moments }: Arrival): Page => moments.at(-1)?.tree ?? before;

const arrival = (id: number, before: Page): Arrival => ({
  id,
  before,
  moments: insert(before, id),
});

/** The first row that comes needs the first cut. */
export const FIRST = arrival(COMING[0], START);

export const STORY: readonly Arrival[] = (() => {
  const story = [FIRST];
  for (const id of COMING.slice(1)) {
    story.push(arrival(id, after(story.at(-1) ?? FIRST)));
  }
  return story;
})();

/** The last row that comes needs a cut of a page of rows and a cut of the page of signs. */
export const LAST = STORY.at(-1) ?? FIRST;

/** The tree at the end of the story. */
export const FINAL = after(LAST);

const cut = LAST.moments.findIndex(({ change }) => change === "cut signs");
/** The sign that goes up when the page of signs is cut. */
export const MIDDLE = LAST.moments[cut]?.number ?? Number.NaN;
/** The signs just before this cut: one more than the page has room for. */
export const CROWD = signsOf(LAST.moments[cut - 1]?.tree ?? START);

/** All pilots, in the order of their rows. */
export const PILOTS: readonly Pilot[] = pagesOfRows(FINAL).flatMap(({ rows }) =>
  rows.map(pilotWith),
);
