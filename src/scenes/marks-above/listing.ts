import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "marks-above",
  title: "Locks: a mark on the way in",
  question: "How does one locked row stop a lock on the whole table?",
  source: {
    book: "database-system-concepts",
    chapter: "18, section 18.3",
    pages: [[853, 857]],
  },
  first: ["all-locks-held"],
  place: 60,
  seconds: 114,
};
