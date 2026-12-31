import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "phantom-row",
  title: "Locks: a conflict about no row",
  question: "How can two people be in conflict if they touch no common row?",
  source: {
    book: "database-system-concepts",
    chapter: "18, sections 18.4.3 and 18.10.2",
    pages: [
      [858, 861],
      [887, 887],
    ],
  },
  first: ["all-locks-held"],
  place: 35,
  seconds: 114,
};
