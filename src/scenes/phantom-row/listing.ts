import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "phantom-row",
  title: "Locks: a conflict about no row",
  question: "How can two people be in conflict if they touch no common row?",
  source: {
    book: "database-system-concepts",
    chapter: "18, section 18.4.3",
    pages: [[858, 861]],
  },
  first: ["all-locks-held"],
  place: 35,
  seconds: 114,
};
