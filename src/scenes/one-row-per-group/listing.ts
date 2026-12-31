import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "one-row-per-group",
  title: "Group: one row for each id",
  question: "Why can a grouped row not show every column?",
  source: {
    book: "database-system-concepts",
    chapter: "3, section 3.7.2",
    pages: [92, 94],
  },
  first: ["rows-per-id"],
  place: 24,
  seconds: 107,
};
