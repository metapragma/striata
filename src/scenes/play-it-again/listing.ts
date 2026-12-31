import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "play-it-again",
  title: "Recovery: what is repeated?",
  question: "After a crash, which changes in the log does the repair write again?",
  source: {
    book: "database-system-concepts",
    chapter: "19, section 19.4",
    pages: [[922, 925]],
  },
  first: ["log-first", "one-line-decides"],
  place: 64,
  seconds: 112,
};
