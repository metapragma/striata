import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "idle-is-lost",
  title: "Load: almost full means long waiting",
  question: "Why do requests wait if the disk still has free time?",
  source: {
    book: "database-system-concepts",
    chapter: "25, section 25.1.2",
    pages: [1212, 1213],
  },
  first: [],
  place: 10,
  seconds: 111,
};
