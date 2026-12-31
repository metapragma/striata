import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "best-plan-per-set",
  title: "Optimizer: one best order for each set",
  question: "How do you find the best join order without trying each one?",
  source: {
    book: "database-system-concepts",
    chapter: "16, section 16.4.1",
    pages: [[767, 770]],
  },
  first: ["smaller-middle"],
  place: 30,
  seconds: 85,
};
