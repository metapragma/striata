import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "send-until-answered",
  title: "Messages: send again, count once",
  question: "Is it safe to send a message again if no answer came?",
  source: [
    { book: "database-system-concepts", chapter: "23, section 23.2.3", pages: [1108, 1110] },
    {
      book: "three-easy-pieces",
      chapter: "48 and 49, sections 48.3, 48.5, 49.6 and 49.7",
      pages: [
        [648, 657],
        [667, 671],
      ],
    },
  ],
  first: [],
  place: 75,
  seconds: 116,
};
