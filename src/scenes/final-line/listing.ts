import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "final-line",
  title: "Raft: when is a line final?",
  question: "When can a line in the list never get lost?",
  source: {
    book: "database-system-concepts",
    chapter: "23, sections 23.7.2, 23.8.1, 23.8.3 and 23.8.4",
    pages: [
      [1147, 1149],
      [1151, 1152],
      [1155, 1160],
    ],
  },
  first: ["majorities-meet"],
  place: 74,
  seconds: 118,
};
