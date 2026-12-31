import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "crossing-lines",
  title: "Index: when it is slower",
  question: "When is an index slower than reading the whole table?",
  source: {
    book: "database-system-concepts",
    chapter: "14, sections 14.2 and 14.3.2, and sections 15.2, 15.3.1 and 15.3.2",
    pages: [
      [625, 633],
      [640, 640],
      [692, 693],
      [695, 699],
    ],
  },
  first: ["btree-split", "pay-for-the-jump"],
  place: 40,
  seconds: 118,
};
