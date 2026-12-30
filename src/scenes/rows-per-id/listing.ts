import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "rows-per-id",
  title: "Join: count the rows",
  question: "Why does a join give this number of rows?",
  source: {
    book: "database-system-concepts",
    chapter: "2, sections 2.6.4 and 2.6.5",
    pages: [50, 53],
  },
  first: ["join-look-up"],
  place: 22,
  seconds: 98,
};
