import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "empty-part-no-table",
  title: "Page table: an empty part needs no table",
  question: "How can a table leave out the pages that nobody uses?",
  source: {
    book: "three-easy-pieces",
    chapter: "20, section 20.3, and sections 18.2 and 23.2",
    pages: [
      [220, 221],
      [251, 258],
      [300, 301],
    ],
  },
  first: ["one-address-two-places", "few-pages-in-reach"],
  place: 13,
  seconds: 95,
};
