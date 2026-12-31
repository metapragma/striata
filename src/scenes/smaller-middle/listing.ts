import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "smaller-middle",
  title: "Join order: a smaller middle",
  question: "Which two of three tables do you join first?",
  source: {
    book: "database-system-concepts",
    chapter: "16, section 16.2.3, and the start of section 16.3",
    pages: [
      [754, 755],
      [757, 757],
    ],
  },
  first: ["same-rows", "rows-per-id"],
  place: 10,
  seconds: 97,
};
