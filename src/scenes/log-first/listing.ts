import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "log-first",
  title: "Recovery: which goes first?",
  question: "The log or the data: which must reach the disk first, and why?",
  source: {
    book: "database-system-concepts",
    chapter: "19, sections 19.3, 19.3.1, 19.5.1 and 19.5.2",
    pages: [
      [912, 913],
      [926, 928],
    ],
  },
  first: [],
  place: 60,
  seconds: 116,
};
