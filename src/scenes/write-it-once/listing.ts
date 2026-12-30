import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "write-it-once",
  title: "Normalization: write it once",
  question: "What goes wrong if one fact stands in two places?",
  source: {
    book: "database-system-concepts",
    chapter: "7, section 7.1",
    pages: [303, 305],
  },
  first: ["join-look-up"],
  place: 40,
  seconds: 74,
};
