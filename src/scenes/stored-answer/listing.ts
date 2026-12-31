import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "stored-answer",
  title: "Stored result: the write pays for the read",
  question: "When does a stored copy save work?",
  source: {
    book: "database-system-concepts",
    chapter: "16, section 16.5.1",
    pages: [778, 780],
  },
  first: ["one-row-per-group"],
  place: 27,
  seconds: 69,
};
