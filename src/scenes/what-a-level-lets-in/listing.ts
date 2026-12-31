import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "what-a-level-lets-in",
  title: "Isolation levels: what can change between two looks",
  question: "What can change between two looks at the same data?",
  source: {
    book: "database-system-concepts",
    chapter: "17 and 18, sections 17.8, 17.9.3, 18.4.3, 18.8.3 and 18.9.1",
    pages: [
      [821, 822],
      [826, 826],
      [859, 859],
      [879, 881],
    ],
  },
  first: ["one-moment", "phantom-row"],
  place: 39,
  seconds: 97,
};
