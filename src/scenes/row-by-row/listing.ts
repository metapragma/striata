import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "row-by-row",
  title: "Pipeline: one row goes all the way",
  question: "When does the first answer come, and why does a sort change this?",
  source: {
    book: "database-system-concepts",
    chapter: "15, sections 15.7.1 and 15.7.2",
    pages: [[724, 730]],
  },
  first: ["join-look-up"],
  place: 90,
  seconds: 96,
};
