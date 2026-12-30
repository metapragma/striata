import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "pay-for-the-jump",
  title: "Disk: you pay for the jump",
  question: "Why can the same twenty blocks take 6 ms or 82 ms?",
  source: [
    {
      book: "database-system-concepts",
      chapter: "12, sections 12.3 and 12.6, and section 15.2",
      pages: [
        [563, 567],
        [577, 579],
        [692, 693],
      ],
    },
    {
      book: "three-easy-pieces",
      chapter: "37, sections 37.2 to 37.4, and sections 41.1, 43.2 and 43.3",
      pages: [
        [471, 478],
        [551, 552],
        [588, 590],
      ],
    },
  ],
  first: [],
  place: 10,
  seconds: 92,
};
