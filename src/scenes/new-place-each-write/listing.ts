import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "new-place-each-write",
  title: "Flash: a new place for each write",
  question: "What does an SSD do if a program writes one address three times?",
  source: {
    book: "three-easy-pieces",
    chapter: "44, sections 44.2, 44.3, 44.6 and 44.7, and sections 43.1 and 43.4 to 43.6",
    pages: [
      [587, 588],
      [590, 592],
      [603, 605],
      [608, 611],
    ],
  },
  first: [],
  place: 10,
  seconds: 118,
};
