import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "empty-row-between",
  title: "Outer join: the empty row comes in between",
  question: "Why does it matter if a condition stands in “on” or in “where”?",
  source: {
    book: "database-system-concepts",
    chapter: "4, sections 4.1.2 and 4.1.3, and section 16.2.1",
    pages: [
      [130, 136],
      [751, 751],
    ],
  },
  first: ["join-look-up", "null-unknown"],
  place: 20,
  seconds: 74,
};
