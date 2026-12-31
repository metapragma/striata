import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "one-writer-many-readers",
  title: "Caches: a copy for each CPU",
  question: "What happens to the other copies when one CPU writes?",
  source: {
    book: "three-easy-pieces",
    chapter: "10, sections 10.1 and 10.2, and section 29.1",
    pages: [
      [134, 137],
      [367, 372],
    ],
  },
  first: [],
  place: 40,
  seconds: 95,
};
