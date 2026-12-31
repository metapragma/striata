import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "one-cell-two-types",
  title: "Lists: one empty list, two uses",
  question: "When is it wrong to copy a type for each use?",
  source: {
    book: "advanced-types",
    chapter: "10, section 10.5",
    pages: [[436, 437]],
  },
  first: ["copy-or-share", "one-pointer-may-change"],
  place: 26,
  seconds: 100,
};
