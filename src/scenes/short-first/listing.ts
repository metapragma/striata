import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "short-first",
  title: "Scheduling: who goes first?",
  question: "Why is the order important, if the work is the same?",
  source: {
    book: "three-easy-pieces",
    chapter: "7, sections 7.2 to 7.7",
    pages: [[95, 102]],
  },
  first: ["who-stops-it"],
  place: 10,
  seconds: 106,
};
