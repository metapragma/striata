import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "two-lists",
  title: "Normalization: two lists",
  question: "Why do two lists of one pilot need two tables?",
  source: {
    book: "database-system-concepts",
    chapter: "7, section 7.6",
    pages: [336, 341],
  },
  first: ["cut-and-join", "rows-per-id"],
  place: 56,
  seconds: 98,
};
