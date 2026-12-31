import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "one-use-then-free",
  title: "Linear types: the only use is the last use",
  question: "How can a program know that a use is the last one?",
  source: {
    book: "advanced-types",
    chapter: "1, section 1.2, with the start of the chapter",
    pages: [
      [3, 4],
      [6, 16],
    ],
  },
  first: ["cross-stop-fork"],
  place: 70,
  seconds: 94,
};
