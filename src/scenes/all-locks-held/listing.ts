import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "all-locks-held",
  title: "Locks: take all, then let go",
  question: "Why can the result be wrong if each step has its lock?",
  source: {
    book: "database-system-concepts",
    chapter: "18, sections 18.1.1 and 18.1.3",
    pages: [
      [836, 837],
      [841, 843],
    ],
  },
  first: ["serializable-mix", "who-comes-first"],
  place: 33,
  seconds: 104,
};
