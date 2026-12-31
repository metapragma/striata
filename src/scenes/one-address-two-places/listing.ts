import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "one-address-two-places",
  title: "Address space: one address, two places",
  question: "How can two programs use one address for two places?",
  source: {
    book: "three-easy-pieces",
    chapter:
      "13, section 13.3, and sections 15.3, 15.5, 16.4, 16.6, 18.1, 18.3, 19.5 and the start of chapter 26",
    pages: [
      [152, 154],
      [175, 181],
      [192, 194],
      [216, 222],
      [239, 240],
      [317, 318],
    ],
  },
  first: [],
  place: 10,
  seconds: 92,
};
