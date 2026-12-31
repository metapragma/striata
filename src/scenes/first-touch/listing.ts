import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "first-touch",
  title: "Page fault: a frame comes at the first touch",
  question: "Where is a page before a program touches it?",
  source: {
    book: "three-easy-pieces",
    chapter: "18, section 18.3, and sections 21.1 to 21.5, 22.10, 22.11, 23.1 and 23.2",
    pages: [
      [221, 222],
      [262, 268],
      [286, 286],
      [293, 295],
      [297, 298],
      [304, 304],
    ],
  },
  first: ["one-address-two-places"],
  place: 11,
  seconds: 107,
};
