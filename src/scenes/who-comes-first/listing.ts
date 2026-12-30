import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "who-comes-first",
  title: "Serializability: who comes first",
  question: "How do you see if a mix is as good as taking turns?",
  source: {
    book: "database-system-concepts",
    chapter: "17, section 17.6",
    pages: [813, 818],
  },
  first: ["serializable-mix"],
  place: 32,
  seconds: 117,
};
