import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "same-rows",
  title: "Queries: filter first or last?",
  question: "When can a filter go before the join?",
  source: [
    { book: "database-system-concepts", chapter: "16, section 16.2", pages: [747, 753] },
    { book: "database-system-concepts", chapter: "2, section 2.6.9", pages: [58, 58] },
  ],
  first: ["rows-per-id"],
  place: 26,
  seconds: 116,
};
