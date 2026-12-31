import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "hundred-ways",
  title: "B-tree: a hundred ways at each step",
  question: "How does a database find one key in a million so fast?",
  source: {
    book: "database-system-concepts",
    chapter: "14, sections 14.3.1 and 14.3.2, and sections 15.2 and 15.3.1",
    pages: [
      [634, 640],
      [692, 695],
    ],
  },
  first: ["btree-split", "pay-for-the-jump"],
  place: 20,
  seconds: 99,
};
