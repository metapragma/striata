import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "few-pages-in-reach",
  title: "TLB: only a few pages in reach",
  question: "Why can the same sum need 8 look-ups or 56?",
  source: {
    book: "three-easy-pieces",
    chapter:
      "19, sections 19.1 to 19.3, 19.6, 19.8 and the homework, and sections 18.4, 20.1 and 23.2",
    pages: [
      [223, 224],
      [231, 238],
      [241, 243],
      [245, 248],
      [301, 302],
    ],
  },
  first: ["one-address-two-places"],
  place: 12,
  seconds: 110,
};
