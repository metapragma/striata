import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "spin-or-sleep",
  title: "Lock: spin, or go to sleep",
  question: "When should a waiting thread spin, and when should it sleep?",
  source: {
    book: "three-easy-pieces",
    chapter: "28, sections 28.8, 28.12 to 28.14 and 28.16",
    pages: [
      [353, 354],
      [357, 364],
    ],
  },
  first: ["who-stops-it"],
  place: 10,
  seconds: 115,
};
