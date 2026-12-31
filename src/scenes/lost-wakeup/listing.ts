import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "lost-wakeup",
  title: "Condition variable: asleep for ever",
  question: "How can somebody sleep for ever, although another person came?",
  source: {
    book: "three-easy-pieces",
    chapter: "30, section 30.1, and sections 26.6, 27.4, 28.14 and 28.15",
    pages: [
      [328, 328],
      [339, 341],
      [362, 363],
      [384, 387],
    ],
  },
  first: ["lost-update"],
  place: 10,
  seconds: 110,
};
