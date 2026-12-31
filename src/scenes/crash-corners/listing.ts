import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "crash-corners",
  title: "Crash: every stop between the writes",
  question: "Is there a safe order for three writes?",
  source: [
    {
      book: "three-easy-pieces",
      chapter: "42, sections 42.1, 42.2 and 42.4",
      pages: [
        [565, 571],
        [581, 581],
      ],
    },
    {
      book: "three-easy-pieces",
      chapter: "39 and 40, sections 39.7 and 40.7",
      pages: [
        [515, 515],
        [546, 548],
      ],
    },
  ],
  first: ["name-is-a-line"],
  place: 20,
  seconds: 97,
};
