import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "tests-cut-the-plane",
  title: "Bounds check: each test cuts away a part",
  question: "How can a compiler know that a read is safe?",
  source: {
    book: "advanced-types",
    chapter: "4, section 4.6, with sections 2.8 and 5.3",
    pages: [
      [78, 80],
      [170, 172],
      [189, 192],
    ],
  },
  first: [],
  place: 10,
  seconds: 90,
};
