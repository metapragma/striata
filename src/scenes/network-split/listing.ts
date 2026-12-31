import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "network-split",
  title: "Copies: no answer, or an old one",
  question: "What can a copy say when it cannot reach the others?",
  source: {
    book: "database-system-concepts",
    chapter: "23, sections 23.4.3 and 23.6, and section 10.2.5",
    pages: [
      [481, 482],
      [1125, 1125],
      [1133, 1135],
    ],
  },
  first: ["majorities-meet"],
  place: 73,
  seconds: 101,
};
