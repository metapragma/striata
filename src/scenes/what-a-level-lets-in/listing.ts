import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "what-a-level-lets-in",
  title: "Isolation levels: what can change between two looks",
  question: "What can change between two looks at the same data?",
  source: {
    book: "database-system-concepts",
    chapter: "17, section 17.8, and section 18.9.1",
    pages: [
      [821, 823],
      [880, 881],
    ],
  },
  first: ["one-moment", "phantom-row"],
  place: 39,
  seconds: 97,
};
