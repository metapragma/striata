import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "queue-without-overtaking",
  title: "Lock: many readers, one writer",
  question: "How does a writer get in if readers never stop coming?",
  source: {
    book: "three-easy-pieces",
    chapter: "31, section 31.5, and section 28.11",
    pages: [
      [356, 357],
      [412, 414],
    ],
  },
  first: [],
  place: 30,
  seconds: 96,
};
