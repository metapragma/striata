import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "two-column-index",
  title: "Index: first one column, then the other",
  question: "Which questions does an index on two columns answer fast?",
  source: {
    book: "database-system-concepts",
    chapter: "14, sections 14.2.5 and 14.6.2",
    pages: [
      [633, 634],
      [662, 663],
    ],
  },
  first: ["btree-split", "pay-for-the-jump"],
  place: 30,
  seconds: 97,
};
