import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "own-rows-for-each",
  title: "Window: each row has its own rows",
  question: "How can each row show a total and still be there?",
  source: {
    book: "database-system-concepts",
    chapter: "5, section 5.5",
    pages: [219, 226],
  },
  first: ["one-row-per-group"],
  place: 25,
  seconds: 80,
};
