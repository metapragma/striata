import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "one-line-decides",
  title: "Recovery: when is it safe?",
  question: "From which moment does a change survive a crash?",
  source: [
    {
      book: "database-system-concepts",
      chapter: "19, sections 19.3.4, 19.3.5, 19.5.1 and 19.5.2",
      pages: [
        [917, 918],
        [926, 927],
      ],
    },
    { book: "three-easy-pieces", chapter: "42, section 42.3", pages: [571, 581] },
  ],
  first: ["log-first"],
  place: 62,
  seconds: 112,
};
