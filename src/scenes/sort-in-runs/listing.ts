import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "sort-in-runs",
  title: "Sort: more than memory holds",
  question: "How can a small memory sort a table that does not fit in it?",
  source: {
    book: "database-system-concepts",
    chapter: "15, section 15.4.1",
    pages: [701, 703],
  },
  first: ["pay-for-the-jump"],
  place: 70,
  seconds: 106,
};
