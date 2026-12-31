import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "lost-update",
  title: "Lost update: a number from an old copy",
  question: "Why can a change disappear if two people change one number?",
  source: [
    {
      book: "database-system-concepts",
      chapter: "18, sections 18.8.2, 18.9.3 and 18.10.3",
      pages: [
        [874, 875],
        [881, 883],
        [888, 888],
      ],
    },
    {
      book: "three-easy-pieces",
      chapter: "26, sections 26.3 to 26.5, and sections 28.1, 28.9 and 28.10",
      pages: [
        [322, 328],
        [345, 346],
        [354, 356],
      ],
    },
  ],
  first: ["serializable-mix"],
  place: 37,
  seconds: 117,
};
