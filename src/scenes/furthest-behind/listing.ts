import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "furthest-behind",
  title: "Scheduling: furthest behind goes next",
  question: "How can each job get its own share of the CPU?",
  source: {
    book: "three-easy-pieces",
    chapter: "9, sections 9.6 and 9.7",
    pages: [[124, 129]],
  },
  first: ["short-first"],
  place: 10,
  seconds: 103,
};
