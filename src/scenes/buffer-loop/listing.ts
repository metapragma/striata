import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "buffer-loop",
  title: "Buffer: one place too few",
  question: "Why can a memory that is almost large enough not help at all?",
  source: [
    { book: "database-system-concepts", chapter: "13, section 13.5.2", pages: [607, 609] },
    {
      book: "three-easy-pieces",
      chapter: "22, sections 22.2, 22.3, 22.5 and 22.6",
      pages: [274, 283],
    },
  ],
  first: ["pay-for-the-jump"],
  place: 10,
  seconds: 116,
};
