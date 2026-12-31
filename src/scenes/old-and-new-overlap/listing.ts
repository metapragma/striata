import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "old-and-new-overlap",
  title: "Lifetimes: old and new overlap",
  question: "Why can a loop need more and more memory if each block frees its box?",
  source: {
    book: "advanced-types",
    chapter: "3, sections 3.6 and 3.7, with section 1.4",
    pages: [
      [30, 36],
      [124, 125],
      [127, 132],
    ],
  },
  first: [],
  place: 100,
  seconds: 112,
};
