import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "one-row-cannot-tell",
  title: "Never: one row cannot tell",
  question: "How do you find who never did something?",
  source: [
    {
      book: "database-system-concepts",
      chapter: "3, sections 3.5.3 and 3.8",
      pages: [
        [88, 89],
        [98, 102],
      ],
    },
    { book: "database-system-concepts", chapter: "2, section 2.6.6", pages: [53, 55] },
  ],
  first: ["join-look-up"],
  place: 28,
  seconds: 76,
};
