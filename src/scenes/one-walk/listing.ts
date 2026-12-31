import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "one-walk",
  title: "Merge join: one walk",
  question: "How do you join two sorted tables and read each row only once?",
  source: {
    book: "database-system-concepts",
    chapter: "15, sections 15.5.4 and 15.6.3",
    pages: [
      [708, 710],
      [720, 722],
    ],
  },
  first: ["join-look-up"],
  place: 82,
  seconds: 113,
};
