import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "cut-and-join",
  title: "Normalization: cut and join",
  question: "Where can you cut a table and still join it back?",
  source: {
    book: "database-system-concepts",
    chapter: "7, sections 7.1 and 7.2",
    pages: [305, 313],
  },
  first: ["join-look-up", "write-it-once"],
  place: 50,
  seconds: 94,
};
