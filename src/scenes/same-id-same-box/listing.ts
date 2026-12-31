import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "same-id-same-box",
  title: "Hash join: same id, same box",
  question: "How do you join two tables that do not fit in memory?",
  source: {
    book: "database-system-concepts",
    chapter: "15, section 15.5.5, and chapters 10 and 22",
    pages: [
      [483, 489],
      [712, 716],
      [1043, 1050],
    ],
  },
  first: ["join-look-up"],
  place: 80,
  seconds: 120,
};
