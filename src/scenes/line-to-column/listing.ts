import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "line-to-column",
  title: "E-R model: a line becomes a column",
  question: "When is a column enough, and when do the lines need their own table?",
  source: {
    book: "database-system-concepts",
    chapter: "6, sections 6.4, 6.7.4 and 6.7.6",
    pages: [
      [252, 256],
      [268, 271],
    ],
  },
  first: ["join-look-up"],
  place: 10,
  seconds: 99,
};
