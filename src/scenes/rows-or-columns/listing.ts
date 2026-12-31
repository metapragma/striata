import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "rows-or-columns",
  title: "Storage: cut the table across or down",
  question: "Which cut of a table is good for a sum, and which for one row?",
  source: [
    { book: "database-system-concepts", chapter: "13, section 13.6", pages: [611, 615] },
    { book: "three-easy-pieces", chapter: "55, sections 55.2 to 55.4", pages: [729, 738] },
  ],
  first: [],
  place: 20,
  seconds: 105,
};
