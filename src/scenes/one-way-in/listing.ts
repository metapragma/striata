import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "one-way-in",
  title: "Document: only one way in",
  question: "If each order holds its own lines, which questions are fast?",
  source: {
    book: "database-system-concepts",
    chapter: "8, sections 8.1.1.2, 8.1.1.3 and 8.1.2, and sections 10.2.3 and 13.3.3",
    pages: [
      [366, 370],
      [477, 480],
      [598, 601],
    ],
  },
  first: ["join-look-up", "write-it-once"],
  place: 58,
  seconds: 100,
};
