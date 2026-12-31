import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "write-skew",
  title: "Write skew: one rule about two rows",
  question: "How can two good changes break a rule together?",
  source: {
    book: "database-system-concepts",
    chapter: "18, section 18.8.3",
    pages: [[875, 877]],
  },
  first: ["one-moment", "lost-update"],
  place: 38,
  seconds: 111,
};
