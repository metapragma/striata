import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "name-not-place",
  title: "Index: store the id, not the page",
  question: "When should an index store the id, and not the page?",
  source: {
    book: "database-system-concepts",
    chapter: "14, sections 14.4.1 and 14.4.2, and sections 13.2.2 and 15.3.1",
    pages: [
      [592, 594],
      [650, 653],
      [697, 697],
    ],
  },
  first: ["btree-split", "crossing-lines"],
  place: 50,
  seconds: 90,
};
