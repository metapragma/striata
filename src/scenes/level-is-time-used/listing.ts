import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "level-is-time-used",
  title: "Scheduling: the level is the time used",
  question: "How can short jobs go first if nobody knows which ones are short?",
  source: {
    book: "three-easy-pieces",
    chapter: "8, sections 8.1 to 8.4",
    pages: [[108, 114]],
  },
  first: ["short-first"],
  place: 10,
  seconds: 102,
};
