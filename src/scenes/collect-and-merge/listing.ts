import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "collect-and-merge",
  title: "LSM tree: collect, then merge",
  question: "How can a database add many rows without a jump for each one?",
  source: {
    book: "database-system-concepts",
    chapter: "24, section 24.2, and section 14.8.1",
    pages: [
      [666, 668],
      [1176, 1181],
    ],
  },
  first: ["pay-for-the-jump", "hundred-ways", "sort-in-runs"],
  place: 10,
  seconds: 112,
};
