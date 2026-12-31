import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "waiting-ring",
  title: "Deadlock: a ring of waiting",
  question: "Why can people wait for each other without an end?",
  source: [
    {
      book: "database-system-concepts",
      chapter: "18, section 18.2",
      pages: [[849, 853]],
    },
    {
      book: "three-easy-pieces",
      chapter: "31, section 31.6, and chapter 32, section 32.3",
      pages: [
        [414, 417],
        [426, 431],
      ],
    },
  ],
  first: ["all-locks-held"],
  place: 34,
  seconds: 115,
};
